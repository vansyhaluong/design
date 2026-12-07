import { Suspense } from "react";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { AdminArtworkManager } from "@/components/admin/AdminArtworkManager";
import type {
  AdminArtworkRecord,
  ArtworkExhibitMode,
  ArtworkStatus,
  Course,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Quản trị Tác phẩm — Đồ Họa TDC",
  description:
    "Khu vực quản trị tác phẩm triển lãm Đồ Họa TDC: tải ảnh lên Supabase, chỉnh sửa và bật/tắt hiển thị.",
};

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

async function AdminArtworkStream() {
  const admin = await requireAdmin();
  const supabaseAdmin = createSupabaseAdminClient();

  const [artworksRes, coursesRes] = await Promise.all([
    supabaseAdmin
      .from("artworks")
      .select(
        "id, slug, title, author_name, student_id, class_name, course_id, concept_description, cover_image_url, cover_thumb_url, cover_storage_path, status, exhibit_mode, exhibit_code, exhibit_location_note, vote_count, created_at, updated_at, courses(name)"
      )
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("courses")
      .select("id, name, slug, sort_order")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  const initialArtworks: AdminArtworkRecord[] = (
    (artworksRes.data ?? []) as unknown as JoinedArtworkRow[]
  ).map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    author_name: row.author_name,
    student_id: row.student_id,
    class_name: row.class_name,
    course_id: row.course_id,
    course_name: Array.isArray(row.courses)
      ? (row.courses[0]?.name ?? null)
      : (row.courses?.name ?? null),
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
  }));

  const initialCourses: Course[] = (coursesRes.data ?? []) as Course[];

  return (
    <AdminArtworkManager
      admin={admin}
      initialArtworks={initialArtworks}
      initialCourses={initialCourses}
    />
  );
}

function AdminLoadingSkeleton() {
  return (
    <div className="gallery-surface min-h-screen bg-white">
      <div className="h-[68px] border-b border-[#F0F1F4]" />
      <div className="mx-auto max-w-[1320px] space-y-6 px-5 pt-8 sm:px-8">
        <div className="h-16 w-72 animate-pulse rounded-2xl bg-[#F5F6F8]" />
        <div className="h-10 w-full max-w-md animate-pulse rounded-full bg-[#F5F6F8]" />
        <div className="h-80 animate-pulse rounded-[18px] bg-[#FAFBFD] ring-1 ring-black/[0.04]" />
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminLoadingSkeleton />}>
      <AdminArtworkStream />
    </Suspense>
  );
}
