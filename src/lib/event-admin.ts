import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { enrichEventWithPhase, EVENT_SELECT, validateSchedule } from "@/lib/events";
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
    if ("homepage_artworks" in body) {
      if (!current || typeof body.homepage_artworks !== "boolean" || "banner_enabled" in body)
        return fail("Trạng thái hiển thị không hợp lệ.");
      const now = Date.now();
      if (!current.is_published || now < Date.parse(current.starts_at))
        return fail("Sự kiện phải được công khai và bắt đầu trưng bày.");
      // Enabling while active restores automatic expiry. Only an ended event can opt back in.
      changes = { homepage_artworks: body.homepage_artworks ? (now >= Date.parse(current.ends_at) ? true : null) : false };
    } else if ("banner_enabled" in body) {
      if (!current || typeof body.banner_enabled !== "boolean") return fail("Trạng thái không hợp lệ.");
      if (body.banner_enabled && (!current.is_published || !current.image_url || Date.parse(current.ends_at) <= Date.now())) {
        return fail("Chỉ có thể bật banner cho sự kiện có ảnh và chưa kết thúc.");
      }
      changes = { banner_enabled: body.banner_enabled };
    } else {
      let scope: unknown = body.department_ids;
      if (multipart && typeof scope === "string") {
        try { scope = JSON.parse(scope); } catch { return fail("Danh sách khoa không hợp lệ."); }
      }
      if (scope !== undefined && scope !== null && (!Array.isArray(scope) || !scope.length ||
          !scope.every(id => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)))) {
        return fail("Chọn ít nhất một khoa hoặc chọn tất cả khoa.");
      }
      const name = String(body.name ?? "").trim();
      const start = Date.parse(String(body.starts_at ?? ""));
      const end = Date.parse(String(body.ends_at ?? ""));
      if (!name) return fail("Vui lòng nhập tên sự kiện.");
      if (!(end > start)) return fail("Thời gian kết thúc phải sau thời gian bắt đầu.");

      const schedule = {
        starts_at: new Date(start).toISOString(), ends_at: new Date(end).toISOString(),
        submission_starts_at: String(body.submission_starts_at ?? current?.submission_starts_at ?? body.starts_at),
        submission_ends_at: String(body.submission_ends_at ?? current?.submission_ends_at ?? body.ends_at),
        voting_starts_at: String(body.voting_starts_at ?? current?.voting_starts_at ?? body.starts_at),
        voting_ends_at: String(body.voting_ends_at ?? current?.voting_ends_at ?? body.ends_at),
      };
      const invalid = validateSchedule(schedule);
      if (invalid) return fail(invalid);
      const is_published = current?.is_published || body.is_published === "true" || body.is_published === true;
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
        ...(scope !== undefined ? { department_ids: scope } : {}),
        name, description: String(body.description ?? "").trim() || null,
        ...schedule, is_published,
        image_url: image,
        ...(current?.homepage_artworks === true && end > Date.now() ? { homepage_artworks: null } : {}),
        banner_enabled: Boolean(image && current?.banner_enabled &&
          Date.parse(current.ends_at) > Date.now() && end > Date.now()),
      };
    }

    const query = current
      ? admin.from("events").update({ ...changes, updated_at: new Date().toISOString() })
          .eq("id", current.id).eq("updated_at", current.updated_at)
      : admin.from("events").insert({ ...changes, code: crypto.randomUUID(), created_by: actor.id });
    const { data, error } = await query.select(EVENT_SELECT).maybeSingle();
    if (error?.message === "INVALID_DEPARTMENTS") return fail("Vui lòng chọn các khoa đang hoạt động.", 409);
    if (error?.message === "VOTES_OUTSIDE_WINDOW") return fail("Lịch mới bỏ sót phiếu đã ghi nhận. Hãy giữ khoảng thời gian chứa các phiếu đó.", 409);
    if (error?.message === "REPORT_FINALIZED") return fail("Hãy mở chốt số liệu trong tab Báo cáo trước khi sửa thông tin sự kiện", 409);
    if (error?.message === "AWARD_LOCKED") return fail("Không thể thay đổi thời gian sau khi công bố giải", 409);
    if (error) return fail("Không thể lưu sự kiện.", 500);
    if (!data) return fail("Sự kiện vừa thay đổi. Hãy tải lại trang rồi thử lại.", 409);
    uploaded = undefined;
    revalidateTag("gallery-events", { expire: 0 });
    if (current?.image_url !== data.image_url) await removeEventImage(current?.image_url);
    for (const path of ["/", "/ranking", "/admin", "/my-artworks"]) revalidatePath(path);
    return NextResponse.json({ event: enrichEventWithPhase(data) }, { status: current ? 200 : 201 });
  } catch {
    return fail("Lỗi khi lưu sự kiện.", 500);
  } finally {
    if (uploaded) await removeArtworkStorageFiles(uploaded);
  }
}
