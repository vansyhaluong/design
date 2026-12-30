import { getCurrentUser } from "@/lib/auth";
import { dashboardReport } from "@/lib/dashboard";

function validDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "2000-01-01") return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return new Response(null, { status: 403 });
  const params = new URL(request.url).searchParams;
  const event = params.get("event");
  const department = params.get("department");
  const from = params.get("from");
  const to = params.get("to") ?? "";
  if ([event,department].some(id => id !== null && !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
    || !validDay(to) || (from !== null && (!validDay(from) || from > to))) {
    return new Response(null, { status: 400 });
  }
  try {
    return Response.json(await dashboardReport(event, from, to, department), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    console.error("Dashboard query failed");
    return new Response(null, { status: 503 });
  }
}
