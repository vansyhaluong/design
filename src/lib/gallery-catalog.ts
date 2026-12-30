import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { listDepartments } from "./department-data";
import { publicEventAt } from "./events";
import { getPublicExhibitionEvents, publishedEventRows } from "./gallery-data";
import { listThemes } from "./theme-server";

async function cachedEventRows() {
  "use cache";
  cacheTag("gallery-events");
  cacheLife({ stale: 0, revalidate: 60, expire: 120 });
  return publishedEventRows();
}

export async function galleryEvents() {
  // Never share a cookie-bound Supabase response across visitors.
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return getPublicExhibitionEvents();
  const rows = await cachedEventRows();
  const now = Date.now();
  return rows.map(event => publicEventAt(event, now));
}

export async function galleryThemeCatalog() {
  "use cache";
  cacheTag("gallery-themes");
  cacheLife({ stale: 0, revalidate: 60, expire: 120 });
  return (await listThemes()).map(({ id, name, covers, department_ids }) => ({
    id, name, covers, department_ids,
  }));
}

async function galleryDepartments() {
  "use cache";
  cacheTag("gallery-departments");
  cacheLife({ stale: 0, revalidate: 60, expire: 120 });
  return (await listDepartments()).filter(d => d.active).map(({ id, name }) => ({ id, name }));
}

export async function galleryCatalog() {
  // Keep transient failures out of the cache and independent of other filters.
  const [events, themeCatalog, departments] = await Promise.all([
    galleryEvents().catch(() => getPublicExhibitionEvents()),
    galleryThemeCatalog().catch(() => []),
    galleryDepartments().catch(() => []),
  ]);
  return { events, themeCatalog, departments };
}

export type GalleryCatalog = Awaited<ReturnType<typeof galleryCatalog>>;
