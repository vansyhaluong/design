import { NextResponse } from "next/server";
import { requireReviewer } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

async function inbox(request?: Request) {
  const actor = await requireReviewer({ throwError: true }).catch(() => null);
  if (!actor) return NextResponse.json({ error: "Không có quyền xem thông báo" }, { status: 403 });

  const db = createSupabaseAdminClient();
  if (request) {
    const body = await request.json().catch(() => null);
    const id = body?.id;
    const through = body?.through;
    const single = typeof id === "string" && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id);
    const all = typeof through === "string" && Number.isFinite(Date.parse(through));
    if (single === all) {
      return NextResponse.json({ error: "Thông báo không hợp lệ" }, { status: 400 });
    }
    const { error } = await db.rpc("read_review_notifications", {
      viewer: actor.id, notice: single ? id : null, through_time: all ? through : null,
    });
    if (error) return NextResponse.json({ error: "Chưa thể đánh dấu đã đọc" }, { status: 500 });
  }

  const { data, error } = await db.rpc("review_inbox", { viewer: actor.id });
  if (error) return NextResponse.json({ error: "Chưa tải được thông báo" }, { status: 500 });
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}

export function GET() {
  return inbox();
}

export function PATCH(request: Request) {
  return inbox(request);
}
