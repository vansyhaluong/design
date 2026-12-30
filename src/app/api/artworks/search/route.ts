import { galleryPage } from "@/lib/gallery-pages";
import { parseFilters, type SearchWork } from "@/lib/artwork-search";
import { searchQuery } from "@/lib/artwork-search-sql";
import { pool } from "@/lib/db";
import type { Project } from "@/lib/project";
import { publicProject } from "@/lib/public-project";

type Row = { total: number; items: (Omit<SearchWork, "project"> & { project: Project | null })[] };

export async function GET(request: Request) {
  const filters = parseFilters(new URL(request.url).searchParams);
  if (!filters) return Response.json({ error: "Bộ lọc tìm kiếm không hợp lệ." }, { status: 400 });
  try {
    const client = await pool.connect();
    try {
      await client.query("begin isolation level repeatable read read only");
      await client.query(
        "set local statement_timeout = '3000ms'; set local pg_trgm.word_similarity_threshold = 0.55",
      );
      if (filters.gallery) {
        const page = await galleryPage(client, filters);
        await client.query("commit");
        return Response.json(page, { headers: { "Cache-Control": "private, no-store" } });
      }
      const {
        rows: [result],
      } = await client.query<Row>(searchQuery(filters));
      await client.query("commit");
      const items = result.items.map(({ project, ...work }) => ({
        ...work,
        project: publicProject(project),
      }));
      return Response.json(
        { items, total: result.total },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  } catch {
    console.warn("[artworks/search] database unavailable");
    return Response.json({ error: "Tạm thời không thể tìm kiếm." }, { status: 503 });
  }
}
