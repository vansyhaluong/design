import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const reminder = /^event:(RESUBMIT|REVIEW|OPENING|VOTE_END|AWARDS):[a-f\d-]{36}:\d+(?:\.\d+)?(?::[a-f\d-]{36})?$/i;

export async function eventInbox(viewer: string, audience: "AUTHOR" | "ADMIN" | "TEACHER", request?: Request) {
  let notice: string | null = null;
  let through: string | null = null;
  if (request) {
    const body = await request.json().catch(() => null);
    if (typeof body?.id === "string" && body.through === undefined && (uuid.test(body.id) || reminder.test(body.id))) {
      notice = body.id;
    } else if (body?.id === undefined && typeof body?.through === "string" && Number.isFinite(Date.parse(body.through))) {
      through = body.through;
    } else {
      return NextResponse.json({ error: "Thông báo không hợp lệ" }, { status: 400 });
    }
  }
  const { data, error } = await createSupabaseAdminClient().rpc("inbox_with_events", {
    viewer, audience, notice, through_time: through,
  });
  if (error) return NextResponse.json({ error: "Chưa thể đồng bộ thông báo" }, { status: 500 });
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
