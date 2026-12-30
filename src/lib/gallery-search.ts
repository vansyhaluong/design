import type { GalleryArtwork } from "./gallery-data";

type Filters = {
  eventId: string;
  departmentId: string;
  year: string;
  themeId?: string;
  albums: boolean;
  author?: string;
  location?: string;
};

function fold(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function gallerySearchKey(input: string, filters: Filters) {
  let q = fold(input);
  const params = new URLSearchParams({ view: "gallery" });
  if (filters.eventId !== "ALL") params.set("eventId", filters.eventId);
  if (filters.departmentId) params.set("departmentId", filters.departmentId);
  if (filters.year !== "Tất cả") params.set("year", filters.year);
  if (filters.themeId) params.set("themeId", filters.themeId);
  if (filters.author) params.set("author", filters.author);
  if (filters.location) params.set("location", filters.location);
  if (filters.albums) params.set("type", "COLLECTION");
  else {
    const kind = /^(website|web|app|ung dung)(?: |$)/.exec(q);
    if (kind) {
      params.set("type", kind[1].startsWith("web") ? "WEBSITE" : "APP");
      q = q.slice(kind[0].length);
    }
  }
  if (q) params.set("q", q);
  return params.toString();
}

export type GalleryPage = {
  items: GalleryArtwork[];
  nextCursor: string | null;
  total: number | null;
};

export async function loadGalleryPage(
  key: string,
  signal: AbortSignal,
  cursor?: string | null,
): Promise<GalleryPage> {
  signal.throwIfAborted();
  const params = new URLSearchParams(key);
  if (cursor) params.set("cursor", cursor);
  const response = await fetch("/api/artworks/search?" + params, { signal, cache: "no-store" });
  if (!response.ok) throw new Error("Gallery unavailable");
  const data = await response.json();
  if (
    !Array.isArray(data?.items) ||
    data.items.some((item: GalleryArtwork) => !item?.id) ||
    (data.nextCursor !== null &&
      (!data.nextCursor || typeof data.nextCursor !== "string" || data.nextCursor === cursor)) ||
    (data.total !== null && (!Number.isSafeInteger(data.total) || data.total < 0))
  )
    throw new Error("Invalid gallery response");
  return data;
}

export function mergeGalleryPage(current: GalleryPage, next: GalleryPage): GalleryPage {
  const unique = new Map(current.items.map((item) => [item.id, item]));
  for (const item of next.items) if (!unique.has(item.id)) unique.set(item.id, item);
  return { items: [...unique.values()], total: current.total, nextCursor: next.nextCursor };
}

export function localGallerySearch(
  eligible: GalleryArtwork[],
  query: string,
  albums: boolean,
  themes: { id: string; label: string }[],
) {
  const q = fold(query);
  const names = new Map(themes.map((t) => [t.id, t.label]));
  const terms = q.replace(/\bcntt\b/g, "cong nghe thong tin").split(" ");
  return eligible.filter((item) => {
    const fields = [
      item.title,
      item.studentName,
      item.category,
      item.album,
      item.location,
      item.eventName,
      item.departmentName,
      item.project?.kind,
      item.project?.kind === "APP" ? "ứng dụng" : null,
      ...(item.project?.teammates ?? []),
      ...(item.themeIds ?? []).map((id) => names.get(id)),
      ...(albums ? (item.images ?? []).map((image) => image.title) : []),
    ];
    if (!q) return fields.some((value) => value?.toLowerCase().includes(query.trim().toLowerCase()));
    const text = fold(fields.join(" "));
    return terms.every((term) => text.includes(term));
  });
}
