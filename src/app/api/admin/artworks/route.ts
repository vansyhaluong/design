import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireReviewer } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  buildUniqueSlug,
  resolveOrCreateCourseId,
  uploadArtworkImageToStorage,
} from "@/lib/admin-artworks";
import {
  ARTWORK_ADMIN_SELECT,
  mapJoinedArtworkRow,
  type JoinedArtworkRow,
} from "@/lib/artwork-mapper";
import { fetchYouTubeVideoInfo } from "@/lib/youtube";
import { enrichEventWithPhase } from "@/lib/events";
import type {
  ArtworkExhibitMode,
  ArtworkMediaType,
  ArtworkStatus,
  ExhibitionEvent,
} from "@/types/database";

export async function GET() {
  try {
    await requireReviewer({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Không có quyền truy cập khu vực quản trị." },
      { status: 403 }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const [artworksRes, coursesRes, eventsRes] = await Promise.all([
      admin
        .from("artworks")
        .select(ARTWORK_ADMIN_SELECT)
        .order("created_at", { ascending: false }),
      admin
        .from("courses")
        .select("id, name, slug, sort_order")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      admin
        .from("events")
        .select(
          "id, code, name, description, starts_at, ends_at, created_by, created_at, updated_at"
        )
        .order("starts_at", { ascending: false }),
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

    const events = ((eventsRes.data ?? []) as ExhibitionEvent[]).map(
      enrichEventWithPhase
    );

    return NextResponse.json({
      artworks,
      courses: coursesRes.data ?? [],
      events,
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
    const studentId = String(formData.get("student_id") ?? "").trim() || null;
    const courseIdRaw = String(formData.get("course_id") ?? "").trim() || null;
    const courseNameRaw =
      String(formData.get("course_name") ?? "").trim() || null;
    const eventId = String(formData.get("event_id") ?? "").trim() || null;
    const conceptDescription =
      String(formData.get("concept_description") ?? "").trim() || null;
    const exhibitLocation =
      String(formData.get("exhibit_location_note") ?? "").trim() || null;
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
      const imageEntry = formData.get("image");
      const fallbackUrl = String(formData.get("image_url") ?? "").trim();

      if (imageEntry instanceof File && imageEntry.size > 0) {
        const uploaded = await uploadArtworkImageToStorage(imageEntry, title);
        coverImageUrl = uploaded.coverImageUrl;
        coverThumbUrl = uploaded.coverThumbUrl;
        coverStoragePath = uploaded.coverStoragePath;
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

    const courseId = await resolveOrCreateCourseId(courseIdRaw, courseNameRaw);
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
        course_id: courseId,
        event_id: eventId,
        submitted_by: actor.id,
        concept_description: conceptDescription,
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
        reviewed_by: status === "PUBLISHED" ? actor.id : null,
        reviewed_at: status === "PUBLISHED" ? new Date().toISOString() : null,
        vote_count: 0,
      })
      .select(ARTWORK_ADMIN_SELECT)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Không thể lưu tác phẩm vào cơ sở dữ liệu." },
        { status: 500 }
      );
    }

    revalidatePath("/");
    revalidatePath("/ranking");
    revalidatePath("/admin");

    return NextResponse.json(
      { artwork: mapJoinedArtworkRow(data as unknown as JoinedArtworkRow) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi tạo tác phẩm." },
      { status: 400 }
    );
  }
}
