import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { CURATED_ARTWORKS } from "@/lib/gallery-data";
import { listThemes } from "@/lib/theme-server";
import { listExhibitLocations } from "@/lib/exhibit-locations";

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

    const [themes, locations] = await Promise.all([listThemes(), listExhibitLocations()]);
    if (!themes.length) throw new Error("Hãy tạo chủ đề trước khi nạp bài mẫu.");
    let insertedCount = 0;

    for (const item of CURATED_ARTWORKS) {
      if (existingSlugs.has(item.slug)) continue;

      const name = item.category.replace("Poster & Typography","Typography & Poster").replace("Nhiếp ảnh Nghệ thuật","Nhiếp ảnh & Ánh sáng").replace("Thiết kế Biên tập","Biên tập & Nhận diện").replace("In ấn & Nghệ thuật","Nghệ thuật In ấn");
      const theme = themes.find(t=>t.name===name) ?? themes[0];

      const { error } = await admin.from("artworks").insert({
        slug: item.slug,
        title: item.title,
        author_name: item.studentName,
        class_name: item.studentClass,
        theme_ids: [theme.id],
        concept_description: item.description,
        cover_image_url: item.imageUrl,
        cover_thumb_url: item.imageUrl,
        cover_storage_path: null,
        status: "PUBLISHED",
        exhibit_mode: "EXHIBITED",
        exhibit_location_note: locations.find(l => l.active && l.name === item.location)?.name ?? null,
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
