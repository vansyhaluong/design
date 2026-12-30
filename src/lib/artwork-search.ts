import type { GalleryArtwork } from "./gallery-data";

export type SearchWork = Pick<
  GalleryArtwork,
  | "id"
  | "slug"
  | "title"
  | "studentName"
  | "description"
  | "departmentId"
  | "departmentName"
  | "themeIds"
  | "eventId"
  | "eventName"
  | "displayLocation"
  | "votesCount"
  | "imageUrl"
  | "project"
  | "isRealDbRecord"
  | "mediaType"
  | "images"
> & { imageCount?: number };
export type SearchResults = { items: SearchWork[]; total: number };
export const formats = ["IMAGE", "COLLECTION", "VIDEO", "WEBSITE", "APP"] as const;
export type SearchFormat = (typeof formats)[number];

export const galleryPageSize = 20;

export type GalleryCursor = { score: number; stamp: string; id: string };

function parseCursor(value: string | null): GalleryCursor | null {
  if (!value || value.length > 160) return null;
  const [score, stamp, id, ...extra] = value.split("|");
  if (
    extra.length ||
    !/^\d{1,3}$/.test(score) ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(stamp) ||
    !Number.isFinite(Date.parse(stamp)) ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
  )
    return null;
  return { score: +score, stamp, id };
}

export function cursorFor(row: GalleryCursor) {
  return [row.score, row.stamp, row.id].join("|");
}

export function parseFilters(params: URLSearchParams) {
  const gallery = params.get("view") === "gallery";
  const eventId = params.get("eventId");
  const departmentId = params.get("departmentId");
  const themeId = params.get("themeId");
  const year = params.get("year");
  const type = params.get("type")?.toUpperCase() ?? null;
  const raw = params.get("q")?.trim() ?? "";
  const q = raw
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\bcntt\b/g, "cong nghe thong tin");
  const limit = params.get("limit") ?? (gallery ? String(galleryPageSize) : "4");
  const cursor = parseCursor(params.get("cursor"));
  const author = params.get("author");
  const location = params.get("location");
  const offset = params.get("offset") ?? "0";
  if (
    (params.has("cursor") && (!cursor || !gallery)) ||
    (gallery && offset !== "0") ||
    (location && location.length > 500) ||
    ((author || location) && !gallery) ||
    [eventId, departmentId, themeId, author].some(
      (id) => id !== null && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id),
    ) ||
    (type !== null && !formats.some((value) => value === type)) ||
    (year !== null && !/^(19|20)\d{2}$/.test(year)) ||
    raw.length > 300 ||
    (raw && !q) ||
    q.split(" ").length > 24 ||
    !/^\d{1,3}$/.test(limit) ||
    +limit < 1 ||
    +limit > (gallery ? galleryPageSize : 24) ||
    !/^\d{1,5}$/.test(offset) ||
    +offset > 10000
  )
    return null;
  return {
    gallery,
    cursor,
    author,
    location,
    eventId,
    departmentId,
    themeId,
    year,
    type,
    q,
    limit: +limit,
    offset: +offset,
  };
}

export type SearchFilters = NonNullable<ReturnType<typeof parseFilters>>;
