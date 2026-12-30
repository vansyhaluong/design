import { recordInteraction } from "@/lib/artwork-interactions";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin && new URL(request.url).host !== URL.parse(origin)?.host)) {
    return new Response(null, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== "string" || !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(body.id)
    || (body.kind !== "IMAGE" && body.kind !== "ZIP")) {
    return new Response(null, { status: 400 });
  }
  try {
    await recordInteraction(body.id, body.kind);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
