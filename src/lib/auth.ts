import { redirect } from "next/navigation";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import type { AuthUser, UserRole } from "@/types/database";

/**
 * Kiểm tra email có nằm trong danh sách ADMIN_EMAIL (phân tách bằng dấu phẩy) hay không.
 */
export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;

  const rawAdminEmails = process.env.ADMIN_EMAIL;
  if (!rawAdminEmails) return false;

  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return false;

  const adminEmails = rawAdminEmails
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  return adminEmails.includes(normalizedEmail);
}

export function canReviewArtworks(role: UserRole): boolean {
  return role === "ADMIN" || role === "TEACHER";
}

async function resolveProfileRole(
  userId: string,
  email: string
): Promise<Pick<AuthUser, 'role' | 'teacher_department_ids'>> {
  if (isAdminEmail(email)) return {role:"ADMIN"};

  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("profiles")
      .select("role,teacher_department_ids")
      .eq("id", userId)
      .maybeSingle();

    const dbRole = data?.role;
    if (dbRole === "ADMIN" || dbRole === "TEACHER") {
      return {role:dbRole, teacher_department_ids:dbRole==="TEACHER" ? data?.teacher_department_ids ?? [] : undefined};
    }
  } catch {
    // Fallback safely to VOTER
  }

  return {role:"VOTER"};
}

/**
 * Lấy thông tin người dùng hiện tại từ phiên Supabase trên Server kèm phân quyền 3 cấp (VOTER / TEACHER / ADMIN).
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return null;
  }

  const role = await resolveProfileRole(user.id, user.email);
  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  const identityData = user.identities?.[0]?.identity_data as
    | Record<string, unknown>
    | undefined;

  const fullName =
    (typeof metadata?.full_name === "string" && metadata.full_name) ||
    (typeof metadata?.name === "string" && metadata.name) ||
    (typeof identityData?.full_name === "string" && identityData.full_name) ||
    (typeof identityData?.name === "string" && identityData.name) ||
    null;

  const avatarUrl =
    (typeof metadata?.avatar_url === "string" && metadata.avatar_url) ||
    (typeof metadata?.picture === "string" && metadata.picture) ||
    (typeof identityData?.avatar_url === "string" && identityData.avatar_url) ||
    (typeof identityData?.picture === "string" && identityData.picture) ||
    null;

  return {
    id: user.id,
    email: user.email,
    full_name: fullName,
    avatar_url: avatarUrl,
    ...role,
  };
}

/**
 * Yêu cầu đã đăng nhập (bất kỳ role nào: VOTER, TEACHER, ADMIN).
 */
export async function requireUser(options?: {
  throwError?: boolean;
  nextPath?: string;
}): Promise<AuthUser> {
  const user = await getCurrentUser();

  if (!user) {
    if (options?.throwError) {
      throw new Error("Unauthorized: Login required");
    }
    const next = options?.nextPath
      ? `?next=${encodeURIComponent(options.nextPath)}`
      : "";
    redirect(`/login${next}`);
  }

  return user;
}

/**
 * Cho phép ADMIN hoặc TEACHER (duyệt tác phẩm & gán vị trí).
 */
export async function requireReviewer(options?: {
  throwError?: boolean;
}): Promise<AuthUser> {
  const user = await getCurrentUser();

  if (!user || !canReviewArtworks(user.role)) {
    if (options?.throwError) {
      throw new Error("Forbidden: Reviewer access required");
    }
    redirect("/");
  }

  return user;
}

/**
 * Chỉ cho phép ADMIN (quản lý Sự kiện, phân quyền Giáo viên, xóa/seed).
 */
export async function requireAdmin(options?: {
  throwError?: boolean;
}): Promise<AuthUser> {
  const user = await getCurrentUser();

  if (!user || user.role !== "ADMIN") {
    if (options?.throwError) {
      throw new Error("Forbidden: Admin access required");
    }
    redirect("/");
  }

  return user;
}
