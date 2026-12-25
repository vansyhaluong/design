import { NextResponse } from "next/server";
import { requireReviewer } from "@/lib/auth";
import { eventInbox } from "@/lib/event-inbox";

async function inbox(request?: Request) {
  const actor = await requireReviewer({ throwError: true }).catch(() => null);
  if (!actor) return NextResponse.json({ error: "Không có quyền xem thông báo" }, { status: 403 });

  return eventInbox(actor.id, actor.role === "ADMIN" ? "ADMIN" : "TEACHER", request);
}

export function GET() {
  return inbox();
}

export function PATCH(request: Request) {
  return inbox(request);
}
