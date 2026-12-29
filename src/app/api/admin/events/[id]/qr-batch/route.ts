import { reviewerEvent } from "@/lib/reviewer-scope";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { canReviewArtworks, getCurrentUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface QrBatchArtworkRow {
  departments: {name:string} | {name:string}[] | null;
  id: string;
  title: string;
  slug: string;
  author_name: string;
  class_name: string | null;
  cover_image_url: string | null;
  status: string;
  media_type: string | null;
  project_kind: string | null;
  exhibit_code: string | null;
  exhibit_location_note: string | null;
  qr_token: string | null;
  vote_count: number;
  created_at: string;
}

export async function POST(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (!canReviewArtworks(user.role)) {
    return NextResponse.json(
      { error: "Chỉ quản trị viên hoặc giáo viên mới có quyền tạo mã QR sự kiện." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã sự kiện." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();

  const { data: event, error: eventErr } = await admin
    .from("events")
    .select("id, is_published, department_ids, code, name, description, starts_at, ends_at").eq("is_published", true)
    .eq("id", id)
    .maybeSingle();

  if (eventErr) {
    return NextResponse.json({ error: eventErr.message }, { status: 500 });
  }
  if (!event || !reviewerEvent(user,event)) {
    return NextResponse.json(
      { error: "Không tìm thấy sự kiện." },
      { status: 404 }
    );
  }

  const queue = admin
    .from("artworks")
    .select(
      "id, title, slug, author_name, class_name, departments(name), cover_image_url, status, media_type, project_kind:project->>kind, exhibit_code, exhibit_location_note, qr_token, vote_count, created_at"
    )
    .eq("event_id", id);
  if (user.role==="TEACHER") queue.in("department_id",user.teacher_department_ids ?? []);
  const { data: rows, error: artworksErr } = await queue
    .order("exhibit_code", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });

  if (artworksErr) {
    return NextResponse.json({ error: artworksErr.message }, { status: 500 });
  }

  const artworks = (rows ?? []) as QrBatchArtworkRow[];
  let generatedCount = 0;

  // Backfill missing qr_token for any artwork in this event
  const updatedArtworks: QrBatchArtworkRow[] = [];
  for (const item of artworks) {
    if (item.qr_token && item.qr_token.trim()) {
      updatedArtworks.push(item);
      continue;
    }

    const newToken = randomUUID();
    const { error: updateErr } = await admin
      .from("artworks")
      .update({ qr_token: newToken })
      .setHeader("x-artwork-review-role", user.role)
      .setHeader("x-teacher-id",user.id)
      .eq("id", item.id);

    if (updateErr) {
      return NextResponse.json(
        { error: `Không thể tạo mã QR cho "${item.title}": ${updateErr.message}` },
        { status: 500 }
      );
    }

    generatedCount += 1;
    updatedArtworks.push({ ...item, qr_token: newToken });
  }

  const publishedCount = updatedArtworks.filter(
    (a) => a.status === "PUBLISHED"
  ).length;

  return NextResponse.json({
    event,
    artworks: updatedArtworks,
    totalCount: updatedArtworks.length,
    publishedCount,
    generatedCount,
  });
}
