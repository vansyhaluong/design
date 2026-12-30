import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { eventInbox } from "@/lib/event-inbox";

async function authorInbox(request?: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập" }, { status: 401 });

  return eventInbox(user.id, "AUTHOR", request);
}

export function GET() {
  return authorInbox();
}

export function PATCH(request: Request) {
  return authorInbox(request);
}
