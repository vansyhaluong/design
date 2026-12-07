import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  removeArtworkStorageFiles,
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin({ throwError: true });
  } catch {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã tác phẩm." }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: existing, error: findErr } = await admin
      .from("artworks")
      .select("id, title, cover_storage_path")
      .eq("id", id)
      .single();

    if (findErr || !existing) {
      return NextResponse.json(
        { error: "Không tìm thấy tác phẩm." },
        { status: 404 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    let oldStorageToDelete: string | null = null;

    if (contentType.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;
      if (typeof body.status === "string") {
        const s = body.status.toUpperCase();
        if (s === "PUBLISHED" || s === "DRAFT" || s === "ARCHIVED") {
          updatePayload.status = s;
        }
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

      const rawStatus = String(formData.get("status") ?? "PUBLISHED").toUpperCase();
      updatePayload.status =
        rawStatus === "DRAFT" || rawStatus === "ARCHIVED"
          ? rawStatus
          : "PUBLISHED";

      const rawMode = String(formData.get("exhibit_mode") ?? "EXHIBITED").toUpperCase();
      updatePayload.exhibit_mode = rawMode === "VIRTUAL" ? "VIRTUAL" : "EXHIBITED";

      const courseIdRaw = String(formData.get("course_id") ?? "").trim() || null;
      const courseNameRaw =
        String(formData.get("course_name") ?? "").trim() || null;
      updatePayload.course_id = await resolveOrCreateCourseId(
        courseIdRaw,
        courseNameRaw
      );

      const imageEntry = formData.get("image");
      const fallbackUrl = String(formData.get("image_url") ?? "").trim();

      if (imageEntry instanceof File && imageEntry.size > 0) {
        const uploaded = await uploadArtworkImageToStorage(imageEntry, title);
        updatePayload.cover_image_url = uploaded.coverImageUrl;
        updatePayload.cover_thumb_url = uploaded.coverThumbUrl;
        updatePayload.cover_storage_path = uploaded.coverStoragePath;
        oldStorageToDelete = existing.cover_storage_path;
      } else if (fallbackUrl) {
        updatePayload.cover_image_url = fallbackUrl;
        updatePayload.cover_thumb_url = fallbackUrl;
      }
    }

    const { data, error } = await admin
      .from("artworks")
      .update(updatePayload)
      .eq("id", id)
      .select(
        "id, slug, title, author_name, student_id, class_name, course_id, concept_description, cover_image_url, cover_thumb_url, cover_storage_path, status, exhibit_mode, exhibit_code, exhibit_location_note, vote_count, created_at, updated_at, courses(name)"
      )
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Cập nhật tác phẩm thất bại." },
        { status: 500 }
      );
    }

    if (oldStorageToDelete) {
      await removeArtworkStorageFiles(oldStorageToDelete);
    }

    revalidatePath("/");
    revalidatePath("/ranking");

    return NextResponse.json({
      artwork: mapArtworkRow(data as unknown as JoinedArtworkRow),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi cập nhật tác phẩm." },
      { status: 500 }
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
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: 403 });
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

    return NextResponse.json({ deletedId: id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi xóa tác phẩm." },
      { status: 500 }
    );
  }
}
