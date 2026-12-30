import { parseFilters } from "@/lib/artwork-search";
import { galleryOverview, linkedCard } from "@/lib/gallery-pages";
import { getPublicExhibitionEvents } from "@/lib/gallery-data";
import { listThemes } from "@/lib/theme-server";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const filters = parseFilters(params);
  const slug = params.get("artwork");
  if (!filters || (slug && slug.length > 500)) return new Response(null, { status: 400 });
  const headers = { "Cache-Control": "private, no-store" };
  try {
    if (slug) {
      const item = await linkedCard(slug);
      return Response.json(item, { headers, status: item ? 200 : 404 });
    }
    const [events, themes] = await Promise.all([getPublicExhibitionEvents(), listThemes()]);
    return Response.json(await galleryOverview(filters, events, themes, params.has("people")), {
      headers,
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
