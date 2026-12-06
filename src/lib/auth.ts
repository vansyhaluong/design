import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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

/**
 * Lấy thông tin người dùng hiện tại từ phiên Supabase trên Server kèm phân quyền role.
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

  const role: UserRole = isAdminEmail(user.email) ? "ADMIN" : "VOTER";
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
    role,
  };
}

/**
 * Chặn truy cập nếu chưa đăng nhập hoặc không phải ADMIN.
 * Mặc định điều hướng về `/` (phù hợp cho Server Component / Page).
 * Truyền `{ throwError: true }` khi dùng trong API Route hoặc Server Action.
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
