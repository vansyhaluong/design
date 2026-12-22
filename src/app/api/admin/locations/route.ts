import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

async function changeLocation(request: Request) {
  const actor = await requireAdmin({ throwError: true }).catch(() => null);
  if (!actor) return NextResponse.json({ error: "Chỉ quản trị viên được quản lý nơi trưng bày." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const id = body?.id;
  const name = typeof body?.name === "string" ? body.name.normalize("NFC").trim().replace(/\s+/g, " ") : "";
  if (request.method !== "POST" && (typeof id !== "string" || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id))) {
    return NextResponse.json({ error: "Nơi trưng bày không hợp lệ." }, { status: 400 });
  }
  const toggle = request.method === "PATCH" && typeof body.active === "boolean";
  if (request.method !== "DELETE" && !toggle && (!name || name.length > 120)) {
    return NextResponse.json({ error: "Tên nơi trưng bày cần từ 1 đến 120 ký tự." }, { status: 400 });
  }
  const table = createSupabaseAdminClient().from("exhibit_locations");
  const query = request.method === "POST" ? table.insert({ name })
    : request.method === "DELETE" ? table.delete().eq("id", id)
    : table.update(toggle ? { active: body.active } : { name }).eq("id", id);
  const { data, error } = await query.select("id,name,active").maybeSingle();
  if (error?.code === "23505") {
    return NextResponse.json({ error: "Tên nơi trưng bày này đã tồn tại." }, { status: 409 });
  }
  if (error?.code === "23503") {
    return NextResponse.json({ error: "Đã có tác phẩm tại đây. Bạn có thể tạm ẩn nơi này." }, { status: 409 });
  }
  if (error || !data) {
    return NextResponse.json({ error: "Không thể cập nhật nơi trưng bày. Hãy làm mới và thử lại." }, { status: error ? 500 : 404 });
  }
  revalidatePath("/admin");
  if (request.method === "PATCH" && !toggle) {
    revalidatePath("/");
    revalidatePath("/my-artworks");
    revalidatePath("/artwork/[slug]", "page");
    revalidatePath("/ranking");
  }
  return NextResponse.json({ location: data });
}

export { changeLocation as POST, changeLocation as PATCH, changeLocation as DELETE };
