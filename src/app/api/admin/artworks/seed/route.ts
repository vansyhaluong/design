import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { CURATED_ARTWORKS } from "@/lib/gallery-data";
import { resolveOrCreateCourseId } from "@/lib/admin-artworks";

export async function POST() {
  try {
    await requireAdmin({ throwError: true });
  } catch {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: 403 });
  }

  try {
    const admin = createSupabaseAdminClient();

    // Check existing slugs so seeding is safely idempotent
    const { data: existingRows } = await admin
      .from("artworks")
      .select("slug");
    const existingSlugs = new Set(
      (existingRows ?? []).map((r: { slug: string }) => r.slug)
    );

    const courseIdCache = new Map<string, string | null>();
    let insertedCount = 0;

    for (const item of CURATED_ARTWORKS) {
      if (existingSlugs.has(item.slug)) continue;

      let courseId = courseIdCache.get(item.category);
      if (courseId === undefined) {
        courseId = await resolveOrCreateCourseId(null, item.category);
        courseIdCache.set(item.category, courseId);
      }

      const { error } = await admin.from("artworks").insert({
        slug: item.slug,
        title: item.title,
        author_name: item.studentName,
        class_name: item.studentClass,
        course_id: courseId,
        concept_description: item.description,
        cover_image_url: item.imageUrl,
        cover_thumb_url: item.imageUrl,
        cover_storage_path: null,
        status: "PUBLISHED",
        exhibit_mode: "EXHIBITED",
        exhibit_location_note: item.location,
        vote_count: item.votesCount,
      });

      if (!error) insertedCount += 1;
    }

    revalidatePath("/");
    revalidatePath("/ranking");

    return NextResponse.json({ insertedCount });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi nạp dữ liệu mẫu." },
      { status: 500 }
    );
  }
}
