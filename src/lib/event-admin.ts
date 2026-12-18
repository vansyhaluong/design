import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { enrichEventWithPhase, EVENT_SELECT } from "@/lib/events";
import { removeArtworkStorageFiles, uploadArtworkImageToStorage } from "@/lib/admin-artworks";

export async function removeEventImage(url?: string | null) {
  // Only delete files minted by the event uploader, never a shared artwork.
  const path = url?.match(/\/(uploads\/\d+-event-[a-f0-9-]{36}\/cover\.webp)$/)?.[1];
  if (path) await removeArtworkStorageFiles(path);
}

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function saveEvent(request: Request, id?: string) {
  const actor = await requireAdmin({ throwError: true }).catch(() => null);
  if (!actor) return fail("Chỉ quản trị viên được quản lý sự kiện.", 403);

  const admin = createSupabaseAdminClient();
  let uploaded: string | undefined;
  try {
    const multipart = request.headers.get("content-type")?.includes("multipart/form-data");
    const body: Record<string, unknown> = multipart
      ? Object.fromEntries(await request.formData())
      : await request.json();
    const { data: current, error: readError } = id
      ? await admin.from("events").select(EVENT_SELECT).eq("id", id).maybeSingle()
      : { data: null, error: null };
    if (readError) return fail("Không thể tải sự kiện.", 500);
    if (id && !current) return fail("Sự kiện không còn tồn tại.", 404);

    let changes;
    if ("banner_enabled" in body) {
      if (!current || typeof body.banner_enabled !== "boolean") return fail("Trạng thái không hợp lệ.");
      if (body.banner_enabled && (!current.image_url || Date.parse(current.ends_at) <= Date.now())) {
        return fail("Chỉ có thể bật banner cho sự kiện có ảnh và chưa kết thúc.");
      }
      changes = { banner_enabled: body.banner_enabled };
    } else {
      const code = String(body.code ?? "").trim().toUpperCase().replace(/\s+/g, "-");
      const name = String(body.name ?? "").trim();
      const start = Date.parse(String(body.starts_at ?? ""));
      const end = Date.parse(String(body.ends_at ?? ""));
      if (!code || !name) return fail("Vui lòng nhập mã và tên sự kiện.");
      if (!(end > start)) return fail("Thời gian kết thúc phải sau thời gian bắt đầu.");

      let image = body.remove_image === "true" ? null : current?.image_url ?? null;
      if (body.image instanceof File) {
        try {
          const result = await uploadArtworkImageToStorage(body.image, "event-" + crypto.randomUUID());
          uploaded = result.coverStoragePath;
          image = result.coverImageUrl;
        } catch {
          return fail("Không tải được ảnh. Hãy chọn ảnh JPG, PNG, WebP hoặc AVIF tối đa 15 MB.");
        }
      }
      changes = {
        code, name, description: String(body.description ?? "").trim() || null,
        starts_at: new Date(start).toISOString(), ends_at: new Date(end).toISOString(),
        image_url: image,
        banner_enabled: Boolean(image && current?.banner_enabled &&
          Date.parse(current.ends_at) > Date.now() && end > Date.now()),
      };
    }

    const query = current
      ? admin.from("events").update({ ...changes, updated_at: new Date().toISOString() })
          .eq("id", current.id).eq("updated_at", current.updated_at)
      : admin.from("events").insert({ ...changes, created_by: actor.id });
    const { data, error } = await query.select(EVENT_SELECT).maybeSingle();
    if (error?.code === "23505") return fail("Mã sự kiện đã được sử dụng.");
    if (error) return fail("Không thể lưu sự kiện.", 500);
    if (!data) return fail("Sự kiện vừa thay đổi. Hãy tải lại trang rồi thử lại.", 409);
    uploaded = undefined;
    if (current?.image_url !== data.image_url) await removeEventImage(current?.image_url);
    for (const path of ["/", "/ranking", "/admin", "/my-artworks"]) revalidatePath(path);
    return NextResponse.json({ event: enrichEventWithPhase(data) }, { status: current ? 200 : 201 });
  } catch {
    return fail("Lỗi khi lưu sự kiện.", 500);
  } finally {
    if (uploaded) await removeArtworkStorageFiles(uploaded);
  }
}
