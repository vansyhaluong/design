import { reviewerEvent } from "@/lib/reviewer-scope";
import { NextResponse } from "next/server";
import { saveEvent } from "@/lib/event-admin";
import { requireReviewer } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { enrichEventWithPhase, EVENT_SELECT } from "@/lib/events";
import type { ExhibitionEvent } from "@/types/database";

export async function GET() {
  let actor;
  try {
    actor = await requireReviewer({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Không có quyền truy cập." },
      { status: 403 }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("events")
      .select(EVENT_SELECT)
      .order("starts_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const events = ((data ?? []) as ExhibitionEvent[]).filter(event => reviewerEvent(actor,event)).map(enrichEventWithPhase);
    return NextResponse.json({ events });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi tải danh sách sự kiện." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  return saveEvent(request);
}
