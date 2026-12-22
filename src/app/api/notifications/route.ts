import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

async function authorInbox(request?: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });

  const db = createSupabaseAdminClient();
  if (request) {
    const body = await request.json().catch(() => null);
    const id = body?.id;
    const through = body?.through;
    const mark = db.from("author_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("author_id", user.id).is("read_at", null);
    if (typeof id === "string" && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id) && through === undefined) {
      mark.eq("id", id);
    } else if (id === undefined && typeof through === "string" && Number.isFinite(Date.parse(through))) {
      mark.lte("created_at", through);
    } else {
      return NextResponse.json({ error: "Thông báo không hợp lệ" }, { status: 400 });
    }
    const { error } = await mark;
    if (error) return NextResponse.json({ error: "Chưa thể đánh dấu đã đọc" }, { status: 500 });
  }

  const { data, error } = await db.rpc("author_inbox", { viewer: user.id });
  if (error) return NextResponse.json({ error: "Chưa tải được thông báo" }, { status: 500 });
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}

export function GET() {
  return authorInbox();
}

export function PATCH(request: Request) {
  return authorInbox(request);
}
