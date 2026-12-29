import { mayReview } from "@/lib/reviewer-scope";
import { readProject } from "@/lib/project";
import { adminDepartmentError } from "@/lib/department-data";
import { eventWriteError } from "@/lib/events";
import { normalizeStudentId, studentIdError } from "@/lib/author-identity";
import { validateThemes } from "@/lib/theme-server";
import { validateLocation } from "@/lib/exhibit-locations";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireReviewer } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  removeArtworkStorageFiles,
  loadReviewHistory,
} from "@/lib/admin-artworks";
import {
  ARTWORK_ADMIN_SELECT,
  mapJoinedArtworkRow,
  type JoinedArtworkRow,
} from "@/lib/artwork-mapper";
import { fetchYouTubeVideoInfo } from "@/lib/youtube";
import {
  clearArtworkImages, readImagePlan, materializeImagePlan, coverFromImages,
  fetchImagesForArtworks,
  saveArtworkImageRows,
  type StoredCollectionImage,
} from "@/lib/artwork-images";
import type {
  ArtworkMediaType,
  ArtworkStatus,
} from "@/types/database";

const VALID_STATUSES = new Set<ArtworkStatus>([
  "DRAFT",
  "PENDING",
  "PUBLISHED",
  "REJECTED",
  "ARCHIVED",
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  let actor;
  try {
    actor = await requireReviewer({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Không có quyền duyệt hoặc chỉnh sửa tác phẩm." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã tác phẩm." }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: existing, error: findErr } = await admin
      .from("artworks")
      .select("id, status, project, event_id, department_id, student_id, exhibit_location_note, theme_ids, theme_suggestion, title, cover_image_url, cover_thumb_url, cover_storage_path, media_type, youtube_url, youtube_video_id, youtube_duration_sec")
      .eq("id", id)
      .single();

    if (findErr || !existing || !mayReview(actor,existing.department_id)) {
      return NextResponse.json(
        { error: "Không tìm thấy tác phẩm." },
        { status: 404 }
      );
    }

    function requiresReopening(status: ArtworkStatus) {
      return existing?.status === "REJECTED" && status !== "REJECTED" && status !== "PENDING";
    }
    const rejectedConflict = () => NextResponse.json(
      { error: "Tác phẩm đã bị từ chối. Hãy chuyển về Chờ duyệt trước khi duyệt lại." },
      { status: 409 }
    );
    const contentType = request.headers.get("content-type") || "";
    const nowIso = new Date().toISOString();
    const updatePayload: Record<string, unknown> = {
      updated_at: nowIso,
    };
    function applyRejectionReason(value: unknown) {
      if (updatePayload.status !== "REJECTED" || existing?.status === "REJECTED") return;
      if (typeof value !== "string" || !value.trim()) {
        throw new Error("Vui lòng nhập lý do từ chối.");
      }
      updatePayload.rejection_reason = value.trim();
    }
    let oldStorageToDelete: string | null = null;
    let clearCollection = false;
    let replacementCollection: StoredCollectionImage[] | null = null;

    if (contentType.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;

      if (typeof body.status === "string") {
        const s = body.status.toUpperCase() as ArtworkStatus;
        if (requiresReopening(s)) return rejectedConflict();
        if (s === "PUBLISHED" && existing.theme_suggestion) {
          throw new Error("Vui lòng xử lý đề xuất chủ đề trước khi duyệt.");
        }
        if (VALID_STATUSES.has(s)) {
          updatePayload.status = s;
          if (s === "PUBLISHED") {
            updatePayload.rejection_reason = null;
          }
        }
      }

      applyRejectionReason(body.rejection_reason);

      const approving = existing.status === "PENDING" && updatePayload.status === "PUBLISHED";
      if (body.exhibit_location_note !== undefined || approving) {
        updatePayload.exhibit_location_note = await validateLocation(
          body.exhibit_location_note === undefined ? existing.exhibit_location_note : body.exhibit_location_note,
          approving, existing.exhibit_location_note
        );
      }

      if (body.exhibit_code !== undefined) {
        updatePayload.exhibit_code =
          String(body.exhibit_code ?? "").trim() || null;
      }

      if (body.event_id !== undefined) {
        const eventId = String(body.event_id ?? "").trim() || null;
        if (eventId !== existing.event_id) {
          const format = existing.project ? "PROJECT" : existing.media_type === "VIDEO" ? "VIDEO"
            : ((await fetchImagesForArtworks([id])).get(id)?.length ?? 0) > 1 ? "COLLECTION" : "IMAGE";
          const issue = await adminDepartmentError(eventId, existing.department_id ?? "", format);
          if (issue) return NextResponse.json({error: issue}, {status:400});
          updatePayload.event_id = eventId;
        }
      }

      if (typeof body.title === "string" && body.title.trim()) {
        updatePayload.title = body.title.trim();
      }
      if (typeof body.author_name === "string" && body.author_name.trim()) {
        updatePayload.author_name = body.author_name.trim();
      }
    } else {
      if (existing.theme_suggestion && actor.role !== "ADMIN") {
        return NextResponse.json({error:"Chỉ quản trị viên được xử lý đề xuất chủ đề."},{status:403});
      }
      const formData = await request.formData();

      const title = String(formData.get("title") ?? "").trim();
      const authorName = String(formData.get("author_name") ?? "").trim();
      if (!title || !authorName) {
        return NextResponse.json(
          { error: "Tên tác phẩm và tên sinh viên không được để trống." },
          { status: 400 }
        );
      }

      updatePayload.title = title;
      updatePayload.author_name = authorName;
      if (formData.has("class_name")) {
        updatePayload.class_name = String(formData.get("class_name")).trim() || null;
      }
      if (formData.has("student_id")) {
        const studentId = normalizeStudentId(formData.get("student_id"));
        const idError = studentIdError(studentId, Boolean(normalizeStudentId(existing.student_id)));
        if (idError) return NextResponse.json({error:idError},{status:400});
        updatePayload.student_id = studentId || null;
      }
      updatePayload.concept_description =
        String(formData.get("concept_description") ?? "").trim() || null;
      updatePayload.exhibit_code =
        String(formData.get("exhibit_code") ?? "").trim() || null;
      updatePayload.event_id =
        String(formData.get("event_id") ?? "").trim() || null;

      const rawStatus = String(
        formData.get("status") ?? existing.status
      ).toUpperCase() as ArtworkStatus;
      const finalStatus: ArtworkStatus = VALID_STATUSES.has(rawStatus)
        ? rawStatus
        : existing.status;
      if (requiresReopening(finalStatus)) return rejectedConflict();
      updatePayload.status = finalStatus;
      updatePayload.exhibit_location_note = await validateLocation(
        formData.get("exhibit_location_note") ?? existing.exhibit_location_note,
        existing.status === "PENDING" && finalStatus === "PUBLISHED",
        existing.exhibit_location_note
      );
      applyRejectionReason(formData.get("rejection_reason"));
      if (finalStatus !== "REJECTED") updatePayload.rejection_reason = null;

      const rawMode = String(
        formData.get("exhibit_mode") ?? "EXHIBITED"
      ).toUpperCase();
      updatePayload.exhibit_mode =
        rawMode === "VIRTUAL" ? "VIRTUAL" : "EXHIBITED";

      Object.assign(updatePayload, await validateThemes(formData, false, existing.theme_ids));

      const rawMediaType = String(
        formData.get("media_type") ?? existing.media_type ?? "IMAGE"
      ).toUpperCase();
      const mediaType: ArtworkMediaType =
        rawMediaType === "VIDEO" ? "VIDEO" : "IMAGE";
      updatePayload.project = readProject(formData);
      updatePayload.media_type = mediaType;
      const departmentId = String(formData.get("department_id") ?? existing.department_id ?? "");
      if (!mayReview(actor,departmentId)) return NextResponse.json({error:"Bạn không phụ trách khoa này."},{status:403});
      const eventId = updatePayload.event_id as string | null;
      if (departmentId || existing.department_id || eventId !== existing.event_id) {
        const issue = await adminDepartmentError(eventId, departmentId, rawMediaType);
        if (issue) return NextResponse.json({ error: issue }, { status: 400 });
        updatePayload.department_id = departmentId || null;
      }

      if (mediaType === "VIDEO") {
        clearCollection = true;
        const ytRaw = String(formData.get("youtube_url") ?? "").trim();
        if (!ytRaw) throw new Error("Vui lòng nhập liên kết YouTube.");
        if (ytRaw !== existing.youtube_url) {
          const ytInfo = await fetchYouTubeVideoInfo(ytRaw);
          updatePayload.youtube_url = ytInfo.canonicalUrl;
          updatePayload.youtube_video_id = ytInfo.videoId;
          updatePayload.youtube_duration_sec = ytInfo.durationSec;
          updatePayload.cover_image_url = ytInfo.thumbnailUrl;
          updatePayload.cover_thumb_url = ytInfo.thumbSmallUrl;
          if (existing.cover_storage_path) {
            oldStorageToDelete = existing.cover_storage_path;
            updatePayload.cover_storage_path = null;
          }
        }
      } else {
        updatePayload.youtube_url = null;
        updatePayload.youtube_video_id = null;
        updatePayload.youtube_duration_sec = null;

        const plan = readImagePlan(formData);
        const fallbackUrl = String(formData.get("image_url") ?? "").trim();
        if (plan) {
          const previous = (await fetchImagesForArtworks([id])).get(id) ?? [];
          replacementCollection = await materializeImagePlan(formData, plan, previous,
            existing.media_type === "VIDEO" ? null : {
              image_url: existing.cover_image_url,
              thumb_url: existing.cover_thumb_url || existing.cover_image_url,
              storage_path: existing.cover_storage_path,
            }, title);
          Object.assign(updatePayload, coverFromImages(replacementCollection));
          if (!previous.length && !replacementCollection.some(img => img.storage_path === existing.cover_storage_path))
            oldStorageToDelete = existing.cover_storage_path;
        } else if (fallbackUrl && fallbackUrl !== existing.cover_image_url) {
          updatePayload.cover_image_url = fallbackUrl;
          updatePayload.cover_thumb_url = fallbackUrl;
          updatePayload.cover_storage_path = null;
          clearCollection = true;
          oldStorageToDelete = existing.cover_storage_path;
        } else if (existing.media_type === "VIDEO") {
          throw new Error("Vui lòng chọn ảnh.");
        }
      }
    }

    if (
      (existing.status === "PENDING" && updatePayload.status === "PUBLISHED") ||
      (existing.status !== "REJECTED" && updatePayload.status === "REJECTED")
    ) {
      updatePayload.reviewed_by = actor.id;
      updatePayload.reviewed_at = nowIso;
    }

    if (existing.status === "REJECTED" && updatePayload.status === "PENDING") {
      updatePayload.rejection_reason = null;
      updatePayload.reviewed_at = null;
      updatePayload.reviewed_by = null;
    }

    const { data, error } = await admin
      .from("artworks")
      .update(updatePayload)
      .setHeader("x-artwork-review-role", actor.role)
      .setHeader("x-teacher-id",actor.id)
      .eq("id", id)
      .eq("status", existing.status)
      .select(ARTWORK_ADMIN_SELECT)
      .maybeSingle();

    if (!error && !data) {
      return NextResponse.json(
        { error: "Trạng thái tác phẩm đã thay đổi. Vui lòng làm mới danh sách." },
        { status: 409 }
      );
    }

    if (error?.code==="42501") {
      return NextResponse.json({error:"Quyền xét duyệt đã thay đổi. Hãy tải lại trang."},{status:403});
    }
    if (error || !data) {
      return NextResponse.json(
        { error: eventWriteError(error?.message) || "Cập nhật tác phẩm thất bại." },
        { status: 500 }
      );
    }

    const artwork = mapJoinedArtworkRow(data as unknown as JoinedArtworkRow);
    artwork.reviews = await loadReviewHistory(id);
    if (clearCollection) {
      await clearArtworkImages(id);
      artwork.images = [];
    } else if (replacementCollection) {
      try {
        artwork.images = await saveArtworkImageRows(id, replacementCollection);
      } catch (err) {
        await admin.from("artworks").update({
          cover_image_url: existing.cover_image_url,
          cover_thumb_url: existing.cover_thumb_url,
          cover_storage_path: existing.cover_storage_path,
          media_type: existing.media_type,
          youtube_url: existing.youtube_url,
          youtube_video_id: existing.youtube_video_id,
          youtube_duration_sec: existing.youtube_duration_sec,
        }).eq("id", id);
        throw err;
      }
    } else {
      artwork.images = (await fetchImagesForArtworks([id])).get(id) ?? [];
    }

    if (oldStorageToDelete) {
      await removeArtworkStorageFiles(oldStorageToDelete);
    }

    revalidatePath("/");
    revalidatePath("/ranking");
    revalidatePath("/admin");
    revalidatePath("/my-artworks");

    return NextResponse.json({ artwork });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi cập nhật tác phẩm." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới được xóa tác phẩm." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã tác phẩm." }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: existing } = await admin
      .from("artworks")
      .select("id, cover_storage_path")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { error: "Tác phẩm không tồn tại hoặc đã bị xóa." },
        { status: 404 }
      );
    }

    // The foreign key removes child rows. Only release files once deletion succeeds.
    const { data: files, error: fileError } = await admin.from("artwork_images")
      .select("storage_path").eq("artwork_id", id);
    if (fileError) throw new Error("Không thể kiểm tra ảnh trước khi xóa.");
    const { error } = await admin.from("artworks").delete().eq("id", id)
      .select("id").single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const paths = new Set([existing.cover_storage_path, ...files.map(file => file.storage_path)]);
    await Promise.all([...paths].map(removeArtworkStorageFiles));
    revalidatePath("/");
    revalidatePath("/ranking");
    revalidatePath("/admin");
    revalidatePath("/my-artworks");

    return NextResponse.json({ deletedId: id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi xóa tác phẩm." },
      { status: 500 }
    );
  }
}
