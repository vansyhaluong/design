import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireReviewer } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  removeArtworkStorageFiles,
  resolveOrCreateCourseId,
  uploadArtworkImageToStorage,
} from "@/lib/admin-artworks";
import {
  ARTWORK_ADMIN_SELECT,
  mapJoinedArtworkRow,
  type JoinedArtworkRow,
} from "@/lib/artwork-mapper";
import { fetchYouTubeVideoInfo } from "@/lib/youtube";
import {
  clearArtworkImages,
  fetchImagesForArtworks,
  saveArtworkImageRows,
  type StoredCollectionImage,
} from "@/lib/artwork-images";
import type {
  ArtworkExhibitMode,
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
      .select("id, title, cover_storage_path, media_type, youtube_url")
      .eq("id", id)
      .single();

    if (findErr || !existing) {
      return NextResponse.json(
        { error: "Không tìm thấy tác phẩm." },
        { status: 404 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    const nowIso = new Date().toISOString();
    const updatePayload: Record<string, unknown> = {
      updated_at: nowIso,
    };
    let oldStorageToDelete: string | null = null;
    let clearCollection = false;
    let replacementCollection: StoredCollectionImage[] | null = null;

    if (contentType.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;

      if (typeof body.status === "string") {
        const s = body.status.toUpperCase() as ArtworkStatus;
        if (VALID_STATUSES.has(s)) {
          updatePayload.status = s;
          if (s === "PUBLISHED" || s === "REJECTED") {
            updatePayload.reviewed_by = actor.id;
            updatePayload.reviewed_at = nowIso;
          }
          if (s === "PUBLISHED") {
            updatePayload.rejection_reason = null;
          }
        }
      }

      if (body.rejection_reason !== undefined) {
        updatePayload.rejection_reason =
          String(body.rejection_reason ?? "").trim() || null;
      }

      if (body.exhibit_location_note !== undefined) {
        updatePayload.exhibit_location_note =
          String(body.exhibit_location_note ?? "").trim() || null;
      }

      if (body.exhibit_code !== undefined) {
        updatePayload.exhibit_code =
          String(body.exhibit_code ?? "").trim() || null;
      }

      if (body.event_id !== undefined) {
        updatePayload.event_id = String(body.event_id ?? "").trim() || null;
      }

      if (typeof body.title === "string" && body.title.trim()) {
        updatePayload.title = body.title.trim();
      }
      if (typeof body.author_name === "string" && body.author_name.trim()) {
        updatePayload.author_name = body.author_name.trim();
      }
    } else {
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
      updatePayload.class_name =
        String(formData.get("class_name") ?? "").trim() || null;
      updatePayload.student_id =
        String(formData.get("student_id") ?? "").trim() || null;
      updatePayload.concept_description =
        String(formData.get("concept_description") ?? "").trim() || null;
      updatePayload.exhibit_location_note =
        String(formData.get("exhibit_location_note") ?? "").trim() || null;
      updatePayload.exhibit_code =
        String(formData.get("exhibit_code") ?? "").trim() || null;
      updatePayload.event_id =
        String(formData.get("event_id") ?? "").trim() || null;

      const rawStatus = String(
        formData.get("status") ?? "PUBLISHED"
      ).toUpperCase() as ArtworkStatus;
      const finalStatus: ArtworkStatus = VALID_STATUSES.has(rawStatus)
        ? rawStatus
        : "PUBLISHED";
      updatePayload.status = finalStatus;
      if (finalStatus === "PUBLISHED" || finalStatus === "REJECTED") {
        updatePayload.reviewed_by = actor.id;
        updatePayload.reviewed_at = nowIso;
      }
      if (finalStatus === "REJECTED") {
        updatePayload.rejection_reason =
          String(formData.get("rejection_reason") ?? "").trim() || null;
      } else {
        updatePayload.rejection_reason = null;
      }

      const rawMode = String(
        formData.get("exhibit_mode") ?? "EXHIBITED"
      ).toUpperCase();
      updatePayload.exhibit_mode =
        rawMode === "VIRTUAL" ? "VIRTUAL" : "EXHIBITED";

      const courseIdRaw =
        String(formData.get("course_id") ?? "").trim() || null;
      const courseNameRaw =
        String(formData.get("course_name") ?? "").trim() || null;
      updatePayload.course_id = await resolveOrCreateCourseId(
        courseIdRaw,
        courseNameRaw
      );

      const rawMediaType = String(
        formData.get("media_type") ?? existing.media_type ?? "IMAGE"
      ).toUpperCase();
      const mediaType: ArtworkMediaType =
        rawMediaType === "VIDEO" ? "VIDEO" : "IMAGE";
      updatePayload.media_type = mediaType;

      if (mediaType === "VIDEO") {
        clearCollection = true;
        const ytRaw = String(formData.get("youtube_url") ?? "").trim();
        if (ytRaw && ytRaw !== existing.youtube_url) {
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

        const imageEntry = formData.get("image");
        const fallbackUrl = String(formData.get("image_url") ?? "").trim();

        if (imageEntry instanceof File && imageEntry.size > 0) {
          const uploaded = await uploadArtworkImageToStorage(imageEntry, title);
          updatePayload.cover_image_url = uploaded.coverImageUrl;
          updatePayload.cover_thumb_url = uploaded.coverThumbUrl;
          updatePayload.cover_storage_path = uploaded.coverStoragePath;
          oldStorageToDelete = existing.cover_storage_path;
          replacementCollection = [
            {
              image_url: uploaded.coverImageUrl,
              thumb_url: uploaded.coverThumbUrl,
              storage_path: uploaded.coverStoragePath,
            },
          ];
        } else if (fallbackUrl) {
          updatePayload.cover_image_url = fallbackUrl;
          updatePayload.cover_thumb_url = fallbackUrl;
        }
      }
    }

    const { data, error } = await admin
      .from("artworks")
      .update(updatePayload)
      .eq("id", id)
      .select(ARTWORK_ADMIN_SELECT)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Cập nhật tác phẩm thất bại." },
        { status: 500 }
      );
    }

    const artwork = mapJoinedArtworkRow(data as unknown as JoinedArtworkRow);
    if (clearCollection) {
      await clearArtworkImages(id);
      artwork.images = [];
    } else if (replacementCollection) {
      artwork.images = await saveArtworkImageRows(id, replacementCollection);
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

    const { error } = await admin.from("artworks").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await removeArtworkStorageFiles(existing.cover_storage_path);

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
