import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { parseDepartment } from "@/lib/departments";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

async function save(request: Request) {
  const actor = await requireAdmin({ throwError: true }).catch(() => null);
  if (!actor) return fail("Chỉ quản trị viên được quản lý khoa.", 403);
  const body = await request.json().catch(() => null);
  const fields = parseDepartment(body);
  if (!fields) return fail("Nhập tên khoa và chọn ít nhất một hình thức nộp.");
  const table = createSupabaseAdminClient().from("departments");
  if (request.method === "PATCH" && typeof body.id !== "string") return fail("Thiếu mã khoa.");
  const query = request.method === "PATCH" ? table.update(fields).eq("id", body.id) : table.insert(fields);
  const {data, error} = await query.select("id,name,active,forms").maybeSingle();
  if (error?.code === "23505") return fail("Tên khoa này đã tồn tại.", 409);
  if (error) return fail("Không lưu được khoa. Vui lòng thử lại.", 500);
  if (!data) return fail("Khoa không còn tồn tại.", 404);
  revalidateTag("gallery-departments", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/my-artworks");
  return Response.json({ department: data });
}

export { save as POST, save as PATCH };
