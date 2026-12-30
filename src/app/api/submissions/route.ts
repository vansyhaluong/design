import { readProject } from "@/lib/project";
import { listDepartments } from "@/lib/department-data";
import { submissionError } from "@/lib/departments";
import { eventWriteError } from "@/lib/events";
import { normalizeStudentId, studentIdError } from "@/lib/author-identity";
import { listThemes, validateThemes } from "@/lib/theme-server";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  buildUniqueSlug,
  removeArtworkStorageFiles,
} from "@/lib/admin-artworks";
import {
  AUTHOR_ARTWORK_SELECT,
  mapJoinedArtworkRow,
  type JoinedArtworkRow,
} from "@/lib/artwork-mapper";
import { EVENT_SELECT, enrichEventWithPhase, getEventPhase } from "@/lib/events";
import { fetchYouTubeVideoInfo } from "@/lib/youtube";
import {
  attachArtworkImages,
  coverFromImages,
  fetchImagesForArtworks,
  materializeImagePlan,
  readImagePlan,
  saveArtworkImageRows,
  type StoredCollectionImage,
} from "@/lib/artwork-images";
import type { ArtworkMediaType, ExhibitionEvent } from "@/types/database";

export async function GET() {
  let user;
  try {
    user = await requireUser({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập để xem tác phẩm của bạn." },
      { status: 401 }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const [artworksRes, eventsRes, themes] = await Promise.all([
      admin
        .from("artworks")
        .select(AUTHOR_ARTWORK_SELECT)
        .eq("submitted_by", user.id)
        .order("created_at", { ascending: false }),
      admin
        .from("events")
        .select(EVENT_SELECT).eq("is_published", true)
        .order("starts_at", { ascending: false }),
      listThemes(false),
    ]);

    if (artworksRes.error) {
      return NextResponse.json(
        { error: artworksRes.error.message },
        { status: 500 }
      );
    }

    const mappedArtworks = (
      (artworksRes.data ?? []) as unknown as JoinedArtworkRow[]
    ).map(mapJoinedArtworkRow);
    const imagesByArtwork = await fetchImagesForArtworks(
      mappedArtworks.map((artwork) => artwork.id)
    );
    const artworks = attachArtworkImages(mappedArtworks, imagesByArtwork);
    const events = ((eventsRes.data ?? []) as ExhibitionEvent[]).map(
      enrichEventWithPhase
    );

    return NextResponse.json({
      artworks,
      events,
      themes,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Lỗi tải danh sách tác phẩm đã nộp.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  let user;
  try {
    user = await requireUser({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập Google để nộp tác phẩm." },
      { status: 401 }
    );
  }

  try {
    const formData = await request.formData();

    const eventId = String(formData.get("event_id") ?? "").trim();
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
      formData.get("media_type") ?? "IMAGE"
    ).toUpperCase();
    const mediaType: ArtworkMediaType =
      rawMediaType === "VIDEO" ? "VIDEO" : "IMAGE";

    if (!eventId) {
      return NextResponse.json(
        { error: "Vui lòng chọn sự kiện tham gia." },
        { status: 400 }
      );
    }
    if (!title) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên tác phẩm." },
        { status: 400 }
      );
    }
    if (!authorName) {
      return NextResponse.json(
        { error: "Vui lòng nhập họ và tên sinh viên thực hiện." },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();

    // Verify event exists and is currently ACTIVE
    const { data: eventRow, error: eventErr } = await admin
      .from("events")
      .select("id, name, department_ids, submission_starts_at, submission_ends_at").eq("is_published", true)
      .eq("id", eventId)
      .maybeSingle();

    if (eventErr || !eventRow) {
      return NextResponse.json(
        { error: "Sự kiện bạn chọn không tồn tại." },
        { status: 404 }
      );
    }

    const phase = getEventPhase(eventRow.submission_starts_at, eventRow.submission_ends_at);
    if (phase === "UPCOMING") {
      return NextResponse.json(
        { error: `Sự kiện "${eventRow.name}" chưa bắt đầu nhận tác phẩm.` },
        { status: 400 }
      );
    }
    if (phase === "ENDED") {
      return NextResponse.json(
        {
          error: `Sự kiện "${eventRow.name}" đã kết thúc thời gian nộp tác phẩm.`,
        },
        { status: 400 }
      );
    }

    const project = readProject(formData);
    const departmentId = String(formData.get("department_id") ?? "");
    const issue = submissionError(await listDepartments(), eventRow.department_ids, departmentId, rawMediaType);
    if (issue) return NextResponse.json({ error: issue }, { status: 400 });

    // Ensure submitter profile exists before FK insert
    await admin.from("profiles").upsert(
      {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        avatar_url: user.avatar_url,
        role: user.role,
      },
      { onConflict: "id", ignoreDuplicates: true }
    );

    let coverImageUrl = "";
    let coverThumbUrl = "";
    let coverStoragePath: string | null = null;
    let youtubeUrl: string | null = null;
    let youtubeVideoId: string | null = null;
    let youtubeDurationSec: number | null = null;
    let collectionImages: StoredCollectionImage[] | null = null;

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
      if (!plan) {
        return NextResponse.json(
          { error: "Vui lòng chọn ảnh tác phẩm." },
          { status: 400 }
        );
      }
      const collection = await materializeImagePlan(
        formData,
        plan,
        [],
        null,
        title
      );
      const cover = coverFromImages(collection);
      coverImageUrl = cover.cover_image_url;
      coverThumbUrl = cover.cover_thumb_url;
      coverStoragePath = cover.cover_storage_path;
      collectionImages = collection;
    }

    const slug = buildUniqueSlug(title);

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
        submitted_by: user.id,
        concept_description: conceptDescription,
        project,
        media_type: mediaType,
        youtube_url: youtubeUrl,
        youtube_video_id: youtubeVideoId,
        youtube_duration_sec: youtubeDurationSec,
        cover_image_url: coverImageUrl,
        cover_thumb_url: coverThumbUrl,
        cover_storage_path: coverStoragePath,
        status: "PENDING",
        exhibit_mode: "EXHIBITED",
        exhibit_location_note: null,
        exhibit_code: null,
        vote_count: 0,
      })
      .setHeader("x-author-submission", user.id)
      .select(AUTHOR_ARTWORK_SELECT)
      .single();

    if (error || !data) {
      if (collectionImages) {
        await Promise.all(
          collectionImages.map((image) =>
            removeArtworkStorageFiles(image.storage_path)
          )
        );
      }
      return NextResponse.json(
        { error: eventWriteError(error?.message) || "Không thể gửi tác phẩm. Vui lòng thử lại." },
        { status: 500 }
      );
    }

    const artwork = mapJoinedArtworkRow(data as unknown as JoinedArtworkRow);
    if (collectionImages) {
      try {
        artwork.images = await saveArtworkImageRows(artwork.id, collectionImages);
      } catch (saveError) {
        await admin.from("artworks").delete().eq("id", artwork.id);
        await Promise.all(
          collectionImages.map((image) =>
            removeArtworkStorageFiles(image.storage_path)
          )
        );
        throw saveError;
      }
    }

    revalidatePath("/admin");
    revalidatePath("/my-artworks");

    return NextResponse.json({ artwork }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Lỗi khi nộp tác phẩm.",
      },
      { status: 400 }
    );
  }
}
