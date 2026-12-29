import { assignmentIds } from "@/lib/reviewer-scope";
import { NextResponse } from "next/server";
import { isAdminEmail, requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

export async function GET() {
  try {
    await requireAdmin({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới được quản lý phân quyền." },
      { status: 403 }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .select("id, email, full_name, avatar_url, role, teacher_department_ids, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const profiles = ((data ?? []) as Profile[]).map((p) => ({
      ...p,
      role: isAdminEmail(p.email) ? ("ADMIN" as UserRole) : p.role,
    }));

    return NextResponse.json({ users: profiles });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi tải danh sách tài khoản." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  let actor;
  try {
    actor = await requireAdmin({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới được thay đổi phân quyền." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { userId?: string; role?: string; departmentIds?: unknown };
    const userId = String(body.userId ?? "").trim();
    const nextRole = String(body.role ?? "").toUpperCase();

    if (!userId) {
      return NextResponse.json({ error: "Thiếu ID tài khoản." }, { status: 400 });
    }
    if (nextRole !== "VOTER" && nextRole !== "TEACHER") {
      return NextResponse.json(
        { error: "Chỉ có thể chuyển đổi giữa quyền Người dùng (VOTER) và Giáo viên (TEACHER)." },
        { status: 400 }
      );
    }
    if (userId === actor.id) {
      return NextResponse.json(
        { error: "Không thể tự thay đổi quyền Quản trị viên của chính mình." },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: target, error: findErr } = await admin
      .from("profiles")
      .select("id, email, role")
      .eq("id", userId)
      .maybeSingle();

    if (findErr || !target) {
      return NextResponse.json(
        { error: "Không tìm thấy tài khoản người dùng." },
        { status: 404 }
      );
    }

    if (isAdminEmail(target.email) || target.role === "ADMIN") {
      return NextResponse.json(
        { error: "Không thể hạ quyền tài khoản Quản trị viên hệ thống." },
        { status: 400 }
      );
    }

    const ids = nextRole === "TEACHER" ? assignmentIds(body.departmentIds) : [];
    if (!ids) return NextResponse.json({error:"Chọn ít nhất một khoa phụ trách."},{status:400});
    if (ids.length) {
      const {data: departments,error} = await admin.from("departments").select("id").in("id",ids).eq("active",true);
      if (error || departments?.length !== ids.length)
        return NextResponse.json({error:"Khoa không tồn tại hoặc đã ngừng hoạt động."},{status:400});
    }
    const { data, error } = await admin
      .from("profiles")
      .update({ role: nextRole, teacher_department_ids:ids })
      .eq("role",target.role)
      .eq("id", userId)
      .select("id, email, full_name, avatar_url, role, teacher_department_ids, created_at")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Cập nhật quyền thất bại." },
        { status: 500 }
      );
    }

    return NextResponse.json({ user: data as Profile });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi cập nhật phân quyền." },
      { status: 500 }
    );
  }
}
