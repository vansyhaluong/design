import { readProject } from "@/lib/project";
import { listDepartments } from "@/lib/department-data";
import { submissionError } from "@/lib/departments";
import { eventWriteError } from "@/lib/events";
import { normalizeStudentId, studentIdError } from "@/lib/author-identity";
import { validateThemes } from "@/lib/theme-server";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  removeArtworkStorageFiles,
} from "@/lib/admin-artworks";
import {
  clearArtworkImages,
  coverFromImages,
  fetchImagesForArtworks,
  materializeImagePlan,
  readImagePlan,
  saveArtworkImageRows,
} from "@/lib/artwork-images";
import {
  AUTHOR_ARTWORK_SELECT,
  mapJoinedArtworkRow,
  type JoinedArtworkRow,
} from "@/lib/artwork-mapper";
import { getEventPhase } from "@/lib/events";
import { fetchYouTubeVideoInfo } from "@/lib/youtube";
import type { ArtworkMediaType } from "@/types/database";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  let user;
  try {
    user = await requireUser({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập để chỉnh sửa tác phẩm." },
      { status: 401 }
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
      .select(
        "id, submitted_by, status, cover_image_url, cover_thumb_url, cover_storage_path, media_type, youtube_url, youtube_video_id, youtube_duration_sec, event_id"
      )
      .eq("id", id)
      .maybeSingle();

    if (findErr || !existing) {
      return NextResponse.json(
        { error: "Không tìm thấy tác phẩm." },
        { status: 404 }
      );
    }

    if (existing.submitted_by !== user.id) {
      return NextResponse.json(
        { error: "Bạn không có quyền chỉnh sửa tác phẩm này." },
        { status: 403 }
      );
    }

    if (existing.status !== "PENDING" && existing.status !== "REJECTED") {
      return NextResponse.json(
        { error: "Tác phẩm đã được duyệt không thể tự chỉnh sửa." },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const eventId =
      String(formData.get("event_id") ?? existing.event_id ?? "").trim();
    if (existing.event_id && eventId !== existing.event_id) {
      const {data: original} = await admin.from("events")
        .select("submission_starts_at,submission_ends_at").eq("id", existing.event_id).eq("is_published",true).maybeSingle();
      if (!original || getEventPhase(original.submission_starts_at, original.submission_ends_at) !== "ACTIVE") {
        return NextResponse.json({ error: "Sự kiện cũ đã đóng nhận bài. Vui lòng tạo bài nộp mới." }, { status: 409 });
      }
    }
    const title = String(formData.get("title") ?? "").trim();
    const authorName = String(formData.get("author_name") ?? "").trim();
    const studentId = normalizeStudentId(formData.get("student_id"));
    const idError = studentIdError(studentId);
    if (idError) return NextResponse.json({error:idError},{status:400});
    const className = String(formData.get("class_name") ?? "").trim() || null;
    const selection = await validateThemes(formData, true);
    const conceptDescription =
      String(formData.get("concept_description") ?? "").trim() || null;
    const rawMediaType = String(
      formData.get("media_type") ?? existing.media_type ?? "IMAGE"
    ).toUpperCase();
    const mediaType: ArtworkMediaType =
      rawMediaType === "VIDEO" ? "VIDEO" : "IMAGE";

    if (!eventId || !title || !authorName) {
      return NextResponse.json(
        { error: "Vui lòng điền đầy đủ Sự kiện, Tên tác phẩm và Tên sinh viên." },
        { status: 400 }
      );
    }

    const { data: eventRow } = await admin
      .from("events")
      .select("id, name, department_ids, submission_starts_at, submission_ends_at").eq("is_published", true)
      .eq("id", eventId)
      .maybeSingle();

    if (!eventRow) {
      return NextResponse.json(
        { error: "Sự kiện không tồn tại." },
        { status: 404 }
      );
    }

    if (getEventPhase(eventRow.submission_starts_at, eventRow.submission_ends_at) !== "ACTIVE") {
      return NextResponse.json(
        {
          error: `Sự kiện "${eventRow.name}" hiện không còn trong thời gian nhận tác phẩm.`,
        },
        { status: 400 }
      );
    }

    const departmentId = String(formData.get("department_id") ?? "");
    const issue = submissionError(await listDepartments(), eventRow.department_ids, departmentId, rawMediaType);
    if (issue) return NextResponse.json({ error: issue }, { status: 400 });

    const updatePayload: Record<string, unknown> = {
      project: readProject(formData),
      title,
      author_name: authorName,
      student_id: studentId,
      ...(formData.has("class_name") ? { class_name: className } : {}),
      event_id: eventId,
      department_id: departmentId || null,
      concept_description: conceptDescription,
      media_type: mediaType,
      status: "PENDING",
      rejection_reason: null,
      updated_at: new Date().toISOString(),
    };

    Object.assign(updatePayload, selection);

    let oldStorageToDelete: string | null = null;
    let nextCollection: Awaited<ReturnType<typeof materializeImagePlan>> | null =
      null;

    if (mediaType === "VIDEO") {
      const ytRaw = String(formData.get("youtube_url") ?? "").trim();
      if (!ytRaw) {
        return NextResponse.json(
          { error: "Vui lòng nhập đường dẫn video YouTube." },
          { status: 400 }
        );
      }
      if (ytRaw !== existing.youtube_url || existing.media_type !== "VIDEO") {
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
      if (!plan) {
        if (departmentId && ((await fetchImagesForArtworks([id])).get(id)?.length ?? 0) > 1) {
          return NextResponse.json({error:"Vui lòng xác nhận lại danh sách ảnh của bộ sưu tập."}, {status:400});
        }
        if (existing.media_type === "VIDEO") {
          return NextResponse.json(
            {
              error:
                "Vui lòng tải lên ít nhất một ảnh khi chuyển tác phẩm từ Video sang Ảnh.",
            },
            { status: 400 }
          );
        }
      } else {
        const existingImages =
          (await fetchImagesForArtworks([id])).get(id) ?? [];
        nextCollection = await materializeImagePlan(
          formData,
          plan,
          existingImages,
          existing.media_type === "VIDEO" ? null : {
            image_url: existing.cover_image_url,
            thumb_url: existing.cover_thumb_url || existing.cover_image_url,
            storage_path: existing.cover_storage_path,
          },
          title
        );
        const cover = coverFromImages(nextCollection);
        updatePayload.cover_image_url = cover.cover_image_url;
        updatePayload.cover_thumb_url = cover.cover_thumb_url;
        updatePayload.cover_storage_path = cover.cover_storage_path;
      }
    }

    const { data, error } = await admin
      .from("artworks")
      .update(updatePayload)
      .setHeader("x-author-submission", user.id)
      .eq("submitted_by", user.id)
      .in("status", ["PENDING","REJECTED"])
      .eq("id", id)
      .select(AUTHOR_ARTWORK_SELECT)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: eventWriteError(error?.message) || "Cập nhật bài nộp thất bại." },
        { status: 500 }
      );
    }

    const artwork = mapJoinedArtworkRow(data as unknown as JoinedArtworkRow);

    if (mediaType === "VIDEO") {
      await clearArtworkImages(id);
      artwork.images = [];
    } else if (nextCollection) {
      try {
        artwork.images = await saveArtworkImageRows(id, nextCollection);
        const keptPaths = new Set(
          nextCollection
            .map((image) => image.storage_path)
            .filter((path): path is string => typeof path === "string")
        );
        if (
          existing.cover_storage_path &&
          !keptPaths.has(existing.cover_storage_path)
        ) {
          await removeArtworkStorageFiles(existing.cover_storage_path);
        }
      } catch (saveError) {
        await admin
          .from("artworks")
          .update({
            media_type: existing.media_type,
            youtube_url: existing.youtube_url,
            youtube_video_id: existing.youtube_video_id,
            youtube_duration_sec: existing.youtube_duration_sec,
            cover_image_url: existing.cover_image_url,
            cover_thumb_url: existing.cover_thumb_url,
            cover_storage_path: existing.cover_storage_path,
          })
          .eq("id", id);
        throw saveError;
      }
    } else {
      artwork.images = (await fetchImagesForArtworks([id])).get(id) ?? [];
    }

    if (oldStorageToDelete) {
      await removeArtworkStorageFiles(oldStorageToDelete);
    }

    revalidatePath("/admin");
    revalidatePath("/my-artworks");

    return NextResponse.json({ artwork });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Lỗi cập nhật tác phẩm.",
      },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  let user;
  try {
    user = await requireUser({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập." },
      { status: 401 }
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
      .select("id, submitted_by, status, cover_storage_path")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy tác phẩm." },
        { status: 404 }
      );
    }
    if (existing.submitted_by !== user.id) {
      return NextResponse.json(
        { error: "Bạn không có quyền xóa tác phẩm này." },
        { status: 403 }
      );
    }
    if (existing.status !== "PENDING" && existing.status !== "REJECTED") {
      return NextResponse.json(
        { error: "Không thể rút lại tác phẩm đã được duyệt hiển thị." },
        { status: 400 }
      );
    }

    // The foreign key removes child rows. Only release files once deletion succeeds.
    const { data: files, error: fileError } = await admin.from("artwork_images")
      .select("storage_path").eq("artwork_id", id);
    if (fileError) throw new Error("Không thể kiểm tra ảnh trước khi xóa.");
    const { error } = await admin.from("artworks").delete().eq("id", id)
      .eq("submitted_by", user.id).in("status", ["PENDING", "REJECTED"])
      .select("id").single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const paths = new Set([existing.cover_storage_path, ...files.map(file => file.storage_path)]);
    await Promise.all([...paths].map(removeArtworkStorageFiles));
    revalidatePath("/admin");
    revalidatePath("/my-artworks");

    return NextResponse.json({ deletedId: id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi xóa tác phẩm." },
      { status: 500 }
    );
  }
}
