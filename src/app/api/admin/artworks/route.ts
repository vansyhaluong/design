import { reviewerEvent, mayReview } from "@/lib/reviewer-scope";
import { readProject } from "@/lib/project";
import { listDepartments, adminDepartmentError } from "@/lib/department-data";
import { eventWriteError } from "@/lib/events";
import { normalizeStudentId, studentIdError } from "@/lib/author-identity";
import { listThemes, validateThemes } from "@/lib/theme-server";
import { listExhibitLocations, validateLocation } from "@/lib/exhibit-locations";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireReviewer } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  buildUniqueSlug,
  loadReviewHistory,
  removeArtworkStorageFiles,
} from "@/lib/admin-artworks";
import {
  ARTWORK_ADMIN_SELECT,
  REVIEW_QUEUE_SELECT,
  mapJoinedArtworkRow,
  type JoinedArtworkRow,
} from "@/lib/artwork-mapper";
import { fetchYouTubeVideoInfo } from "@/lib/youtube";
import {
  attachArtworkImages, fetchImagesForArtworks, readImagePlan, materializeImagePlan,
  coverFromImages, saveArtworkImageRows, type StoredCollectionImage,
} from "@/lib/artwork-images";
import { enrichEventWithPhase, EVENT_SELECT } from "@/lib/events";
import type {
  ArtworkExhibitMode,
  ArtworkMediaType,
  ArtworkStatus,
  ExhibitionEvent,
} from "@/types/database";

export async function GET() {
  let actor;
  try {
    actor = await requireReviewer({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Không có quyền truy cập khu vực quản trị." },
      { status: 403 }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const queue = admin.from("artworks").select(REVIEW_QUEUE_SELECT);
    if (actor.role === "TEACHER") queue.in("department_id",actor.teacher_department_ids ?? []);
    const [artworksRes, themes, eventsRes, locations, departments] = await Promise.all([
      queue.order("created_at", { ascending: false }),
      listThemes(true),
      admin
        .from("events")
        .select(EVENT_SELECT)
        .order("starts_at", { ascending: false }),
      listExhibitLocations(),
      listDepartments(),
    ]);

    if (artworksRes.error) {
      return NextResponse.json(
        { error: artworksRes.error.message },
        { status: 500 }
      );
    }

    const artworks = (
      (artworksRes.data ?? []) as unknown as JoinedArtworkRow[]
    ).map(mapJoinedArtworkRow);

    const events = ((eventsRes.data ?? []) as ExhibitionEvent[]).filter(event => reviewerEvent(actor,event)).map(
      enrichEventWithPhase
    );

    return NextResponse.json({
      artworks: attachArtworkImages(artworks, await fetchImagesForArtworks(artworks.map(a => a.id))),
      themes,
      events,
      locations,
      departments: departments.filter(d=>mayReview(actor,d.id)),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Lỗi tải dữ liệu tác phẩm.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  let actor;
  try {
    actor = await requireReviewer({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Không có quyền thêm tác phẩm." },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();

    const title = String(formData.get("title") ?? "").trim();
    const authorName = String(formData.get("author_name") ?? "").trim();
    const className = String(formData.get("class_name") ?? "").trim() || null;
    const studentId = normalizeStudentId(formData.get("student_id"));
    const idError = studentIdError(studentId);
    if (idError) return NextResponse.json({error:idError},{status:400});
    const selection = await validateThemes(formData, false);
    const eventId = String(formData.get("event_id") ?? "").trim() || null;
    const conceptDescription =
      String(formData.get("concept_description") ?? "").trim() || null;
    const exhibitLocation = await validateLocation(formData.get("exhibit_location_note"), false);
    const exhibitCode =
      String(formData.get("exhibit_code") ?? "").trim() || null;
    const rawMediaType = String(formData.get("media_type") ?? "IMAGE").toUpperCase();
    const mediaType: ArtworkMediaType =
      rawMediaType === "VIDEO" ? "VIDEO" : "IMAGE";
    const rawStatus = String(formData.get("status") ?? "PUBLISHED").toUpperCase();
    const status: ArtworkStatus =
      rawStatus === "DRAFT" ||
      rawStatus === "PENDING" ||
      rawStatus === "REJECTED" ||
      rawStatus === "ARCHIVED"
        ? rawStatus
        : "PUBLISHED";
    const reason = formData.get("rejection_reason");
    const rejectionReason = status === "REJECTED" && typeof reason === "string" ? reason.trim() : null;
    if (status === "REJECTED" && !rejectionReason) {
      return NextResponse.json({ error: "Vui lòng nhập lý do từ chối." }, { status: 400 });
    }
    const reviewed = status === "PUBLISHED" || status === "REJECTED";
    const rawMode = String(
      formData.get("exhibit_mode") ?? "EXHIBITED"
    ).toUpperCase();
    const exhibitMode: ArtworkExhibitMode =
      rawMode === "VIRTUAL" ? "VIRTUAL" : "EXHIBITED";

    if (!title) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên tác phẩm." },
        { status: 400 }
      );
    }
    if (!authorName) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên sinh viên thực hiện." },
        { status: 400 }
      );
    }

    const project = readProject(formData);
    const departmentId = String(formData.get("department_id") ?? "");
    if (!mayReview(actor,departmentId)) return NextResponse.json({error:"Bạn không phụ trách khoa này."},{status:403});
    const issue = await adminDepartmentError(eventId, departmentId, rawMediaType);
    if (issue) return NextResponse.json({ error: issue }, { status: 400 });

    let collection: StoredCollectionImage[] | null = null;
    let coverImageUrl = "";
    let coverThumbUrl = "";
    let coverStoragePath: string | null = null;
    let youtubeUrl: string | null = null;
    let youtubeVideoId: string | null = null;
    let youtubeDurationSec: number | null = null;

    if (mediaType === "VIDEO") {
      const ytRaw = String(formData.get("youtube_url") ?? "").trim();
      const ytInfo = await fetchYouTubeVideoInfo(ytRaw);
      youtubeUrl = ytInfo.canonicalUrl;
      youtubeVideoId = ytInfo.videoId;
      youtubeDurationSec = ytInfo.durationSec;
      coverImageUrl = ytInfo.thumbnailUrl;
      coverThumbUrl = ytInfo.thumbSmallUrl;
    } else {
      const plan = readImagePlan(formData);
      const fallbackUrl = String(formData.get("image_url") ?? "").trim();
      if (plan) {
        collection = await materializeImagePlan(formData, plan, [], null, title);
        const cover = coverFromImages(collection);
        coverImageUrl = cover.cover_image_url;
        coverThumbUrl = cover.cover_thumb_url;
        coverStoragePath = cover.cover_storage_path;
      } else if (fallbackUrl) {
        coverImageUrl = fallbackUrl;
        coverThumbUrl = fallbackUrl;
      } else {
        return NextResponse.json(
          { error: "Vui lòng chọn tệp ảnh tác phẩm để tải lên." },
          { status: 400 }
        );
      }
    }

    const slug = buildUniqueSlug(title);
    const admin = createSupabaseAdminClient();

    const { data, error } = await admin
      .from("artworks")
      .insert({
        slug,
        title,
        author_name: authorName,
        student_id: studentId,
        class_name: className,
        ...selection,
        event_id: eventId,
        department_id: departmentId || null,
        submitted_by: actor.id,
        concept_description: conceptDescription,
        project,
        media_type: mediaType,
        youtube_url: youtubeUrl,
        youtube_video_id: youtubeVideoId,
        youtube_duration_sec: youtubeDurationSec,
        cover_image_url: coverImageUrl,
        cover_thumb_url: coverThumbUrl,
        cover_storage_path: coverStoragePath,
        status,
        exhibit_mode: exhibitMode,
        exhibit_code: exhibitCode,
        exhibit_location_note: exhibitLocation,
        reviewed_by: reviewed ? actor.id : null,
        reviewed_at: reviewed ? new Date().toISOString() : null,
        rejection_reason: rejectionReason,
        vote_count: 0,
      })
      .setHeader("x-artwork-review-role", actor.role)
      .setHeader("x-teacher-id",actor.id)
      .select(ARTWORK_ADMIN_SELECT)
      .single();

    if (error || !data) {
      await Promise.all((collection ?? []).map(img => removeArtworkStorageFiles(img.storage_path)));
      return NextResponse.json(
        { error: eventWriteError(error?.message) || "Không thể lưu tác phẩm vào cơ sở dữ liệu." },
        { status: 500 }
      );
    }

    const artwork = mapJoinedArtworkRow(data as unknown as JoinedArtworkRow);
    if (status === "REJECTED") artwork.reviews = await loadReviewHistory(artwork.id);
    if (collection) {
      try {
        artwork.images = await saveArtworkImageRows(artwork.id, collection);
      } catch (err) {
        await admin.from("artworks").delete().eq("id", artwork.id);
        await Promise.all(collection.map(img => removeArtworkStorageFiles(img.storage_path)));
        throw err;
      }
    }
    revalidatePath("/");
    revalidatePath("/ranking");
    revalidatePath("/admin");

    return NextResponse.json(
      { artwork },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi tạo tác phẩm." },
      { status: 400 }
    );
  }
}
