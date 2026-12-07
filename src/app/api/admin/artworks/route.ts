import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  buildUniqueSlug,
  resolveOrCreateCourseId,
  uploadArtworkImageToStorage,
} from "@/lib/admin-artworks";
import type {
  AdminArtworkRecord,
  ArtworkExhibitMode,
  ArtworkStatus,
} from "@/types/database";

interface JoinedArtworkRow {
  id: string;
  slug: string;
  title: string;
  author_name: string;
  student_id: string | null;
  class_name: string | null;
  course_id: string | null;
  concept_description: string | null;
  cover_image_url: string;
  cover_thumb_url: string;
  cover_storage_path: string | null;
  status: ArtworkStatus;
  exhibit_mode: ArtworkExhibitMode;
  exhibit_code: string | null;
  exhibit_location_note: string | null;
  vote_count: number;
  created_at: string;
  updated_at: string;
  courses: { name: string } | Array<{ name: string }> | null;
}

function mapArtworkRow(row: JoinedArtworkRow): AdminArtworkRecord {
  const courseName = Array.isArray(row.courses)
    ? (row.courses[0]?.name ?? null)
    : (row.courses?.name ?? null);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    author_name: row.author_name,
    student_id: row.student_id,
    class_name: row.class_name,
    course_id: row.course_id,
    course_name: courseName,
    concept_description: row.concept_description,
    cover_image_url: row.cover_image_url,
    cover_thumb_url: row.cover_thumb_url,
    cover_storage_path: row.cover_storage_path,
    status: row.status,
    exhibit_mode: row.exhibit_mode,
    exhibit_code: row.exhibit_code,
    exhibit_location_note: row.exhibit_location_note,
    vote_count: row.vote_count ?? 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function GET() {
  try {
    await requireAdmin({ throwError: true });
  } catch {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: 403 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const [artworksRes, coursesRes] = await Promise.all([
      admin
        .from("artworks")
        .select(
          "id, slug, title, author_name, student_id, class_name, course_id, concept_description, cover_image_url, cover_thumb_url, cover_storage_path, status, exhibit_mode, exhibit_code, exhibit_location_note, vote_count, created_at, updated_at, courses(name)"
        )
        .order("created_at", { ascending: false }),
      admin
        .from("courses")
        .select("id, name, slug, sort_order")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
    ]);

    if (artworksRes.error) {
      return NextResponse.json(
        { error: artworksRes.error.message },
        { status: 500 }
      );
    }

    const artworks = ((artworksRes.data ?? []) as unknown as JoinedArtworkRow[]).map(
      mapArtworkRow
    );

    return NextResponse.json({
      artworks,
      courses: coursesRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi tải dữ liệu tác phẩm." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin({ throwError: true });
  } catch {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: 403 });
  }

  try {
    const formData = await request.formData();

    const title = String(formData.get("title") ?? "").trim();
    const authorName = String(formData.get("author_name") ?? "").trim();
    const className = String(formData.get("class_name") ?? "").trim() || null;
    const studentId = String(formData.get("student_id") ?? "").trim() || null;
    const courseIdRaw = String(formData.get("course_id") ?? "").trim() || null;
    const courseNameRaw = String(formData.get("course_name") ?? "").trim() || null;
    const conceptDescription =
      String(formData.get("concept_description") ?? "").trim() || null;
    const exhibitLocation =
      String(formData.get("exhibit_location_note") ?? "").trim() || null;
    const exhibitCode =
      String(formData.get("exhibit_code") ?? "").trim() || null;
    const rawStatus = String(formData.get("status") ?? "PUBLISHED").toUpperCase();
    const status: ArtworkStatus =
      rawStatus === "DRAFT" || rawStatus === "ARCHIVED"
        ? rawStatus
        : "PUBLISHED";
    const rawMode = String(formData.get("exhibit_mode") ?? "EXHIBITED").toUpperCase();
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

    const imageEntry = formData.get("image");
    const fallbackUrl = String(formData.get("image_url") ?? "").trim();

    let coverImageUrl = fallbackUrl;
    let coverThumbUrl = fallbackUrl;
    let coverStoragePath: string | null = null;

    if (imageEntry instanceof File && imageEntry.size > 0) {
      const uploaded = await uploadArtworkImageToStorage(imageEntry, title);
      coverImageUrl = uploaded.coverImageUrl;
      coverThumbUrl = uploaded.coverThumbUrl;
      coverStoragePath = uploaded.coverStoragePath;
    }

    if (!coverImageUrl) {
      return NextResponse.json(
        { error: "Vui lòng tải ảnh tác phẩm lên (hoặc nhập đường dẫn ảnh)." },
        { status: 400 }
      );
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
        concept_description: conceptDescription,
        cover_image_url: coverImageUrl,
        cover_thumb_url: coverThumbUrl,
        cover_storage_path: coverStoragePath,
        status,
        exhibit_mode: exhibitMode,
        exhibit_code: exhibitCode,
        exhibit_location_note: exhibitLocation,
      })
      .select(
        "id, slug, title, author_name, student_id, class_name, course_id, concept_description, cover_image_url, cover_thumb_url, cover_storage_path, status, exhibit_mode, exhibit_code, exhibit_location_note, vote_count, created_at, updated_at, courses(name)"
      )
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Không thể lưu tác phẩm vào cơ sở dữ liệu." },
        { status: 500 }
      );
    }

    revalidatePath("/");
    revalidatePath("/ranking");

    return NextResponse.json(
      { artwork: mapArtworkRow(data as unknown as JoinedArtworkRow) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi tạo tác phẩm." },
      { status: 500 }
    );
  }
}
