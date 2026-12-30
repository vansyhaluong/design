import test from "node:test";
import assert from "node:assert/strict";
import {
  gallerySearchKey,
  loadGalleryPage,
  mergeGalleryPage,
  localGallerySearch,
} from "../src/lib/gallery-search.ts";
import { parseFilters, cursorFor } from "../src/lib/artwork-search.ts";
import { searchQuery } from "../src/lib/artwork-search-sql.ts";

const filters = { eventId: "ALL", departmentId: "", year: "Tất cả", albums: false };
const uuid = "01234567-89ab-cdef-0123-456789abcdef";

test("Scope the request and cache by normalized term, format and current gallery filters", () => {
  assert.equal(gallerySearchKey(" ", filters), "view=gallery");
  assert.equal(gallerySearchKey("Thư viện SỐ", filters), gallerySearchKey(" thu vien so ", filters));
  assert.equal(gallerySearchKey("ứng dụng", filters), "view=gallery&type=APP");
  const key = gallerySearchKey("Ảnh", {
    ...filters,
    eventId: uuid,
    departmentId: uuid,
    themeId: uuid,
    albums: true,
    year: "2026",
  });
  const parsed = parseFilters(new URLSearchParams(key));
  assert.deepEqual(parsed, {
    gallery: true,
    type: "COLLECTION",
    eventId: uuid,
    themeId: uuid,
    departmentId: uuid,
    year: "2026",
    limit: 20,
    cursor: null,
    author: null,
    location: null,
    offset: 0,
    q: "anh",
  });
  const { text } = searchQuery(parsed);
  assert.match(text, /artwork_images/);
  assert.match(text, /fold\(title\)/);
  assert.doesNotMatch(text, /jsonb_agg/);
  assert.equal(parseFilters(new URLSearchParams("limit=500")), null);
});

test("Fetch only one page at a time, retaining ranked order and dropping duplicates", async (t) => {
  const ids = (items) => items.map((id) => ({ id }));
  const api = t.mock.method(globalThis, "fetch", async (url) => {
    const params = new URL(url, "https://test.invalid").searchParams;
    assert.equal(params.get("q"), "abc");
    assert.equal(params.has("offset"), false);
    if (!params.has("cursor"))
      return Response.json({ items: ids(["b", "a"]), nextCursor: "a|b", total: 3 });
    assert.equal(params.get("cursor"), "a|b");
    return Response.json({ items: ids(["a", "c"]), nextCursor: null, total: null });
  });
  const signal = new AbortController().signal;
  const key = "view=gallery&q=abc";
  const first = await loadGalleryPage(key, signal);
  assert.equal(api.mock.callCount(), 1);
  const last = await loadGalleryPage(key, signal, first.nextCursor);
  assert.deepEqual(mergeGalleryPage(first, last), {
    items: ids(["b", "a", "c"]),
    nextCursor: null,
    total: 3,
  });
  assert.equal(first.items.length, 2);
});

test("Seek on score, full Postgres timestamp and id; preserve offset for assistant only", () => {
  const row = { id: uuid, stamp: "2026-12-27T03:04:05.000123Z", score: 90 };
  const cursor = cursorFor(row);
  const parse = (obj) => parseFilters(new URLSearchParams({ view: "gallery", ...obj }));
  for (const invalid of [
    { limit: 21 },
    { offset: 1 },
    { author: "x" },
    { cursor: "" },
    { cursor: "garbage" },
    { cursor: cursor + "|extra" },
    { cursor: cursor.replace("000123", "000") },
  ])
    assert.equal(parse(invalid), null);
  assert.equal(parseFilters(new URLSearchParams({ cursor })), null);
  const f = parse({ q: "web", cursor });
  assert.deepEqual(f.cursor, row);
  const ranked = searchQuery(f);
  assert.match(ranked.text, /score < .*score = .*created_at < .*id >/);
  assert.ok(ranked.values.includes(row.stamp));
  assert.ok(ranked.values.includes(21));
  const browse = searchQuery(parse({ cursor }));
  assert.doesNotMatch(browse.text, /offset|count\(\*\)|found as/i);
  assert.match(browse.text, /created_at desc,id/);
  assert.match(searchQuery(parseFilters(new URLSearchParams("offset=1"))).text, /offset/);
});

test("Count each filtered scope on the first page and reuse the total on append", () => {
  const cursor = cursorFor({ id: uuid, stamp: "2026-12-27T03:04:05.000123Z", score: 0 });
  const query = (params) => searchQuery(parseFilters(new URLSearchParams({ view: "gallery", ...params }))).text;
  // The server-rendered default gallery already knows its total from the overview.
  assert.doesNotMatch(query({}), /count\(\*\)/);
  for (const scope of [
    { eventId: uuid }, { departmentId: uuid }, { themeId: uuid }, { year: "2026" },
    { author: uuid }, { location: "Sảnh A" }, { type: "COLLECTION" }, { q: "poster" },
  ]) {
    assert.match(query(scope), /count\(\*\)::int from (found|candidates)/);
    assert.doesNotMatch(query({ ...scope, cursor }), /count\(\*\)/);
  }
});

test("Chip filters are part of the cache key and applied before the page limit", () => {
  for (const chip of [{ author: uuid }, { location: "Sảnh A" }]) {
    const key = gallerySearchKey("", { ...filters, ...chip });
    const query = searchQuery(parseFilters(new URLSearchParams(key)), [uuid]);
    assert.match(query.text, /a.id = any/);
    assert.deepEqual(query.values[0], [uuid]);
  }
});

test("Aborted and failed requests do not publish partial results", async (t) => {
  const api = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  await assert.rejects(loadGalleryPage("view=gallery", AbortSignal.abort()), { name: "AbortError" });
  assert.equal(api.mock.callCount(), 0);
  await assert.rejects(loadGalleryPage("view=gallery", new AbortController().signal));
  api.mock.mockImplementation(async () => Response.json({ total: 0, items: [], nextCursor: null }));
  assert.deepEqual(await loadGalleryPage("view=gallery", new AbortController().signal), {
    total: 0,
    items: [],
    nextCursor: null,
  });
});

test("Local fallback retains author, theme, event, location, project and album title matches", () => {
  const card = {
    studentName: "Lê An",
    themeIds: ["t"],
    eventName: "Khoảng Trống",
    location: "Phòng B",
    departmentName: "Công nghệ thông tin",
    project: { kind: "APP", teammates: ["Minh Anh"] },
    images: [{ title: "Mưa rào" }],
  };
  const find = (q, albums = false) =>
    localGallerySearch([card], q, albums, [{ id: "t", label: "Đồ họa" }]);
  for (const q of ["le an", "Minh Anh", "khoang trong", "do hoa", "phong b", "ung dung", "app cntt"])
    assert.deepEqual(find(q), [card]);
  assert.deepEqual(find("mua rao"), []);
  assert.deepEqual(find("mua rao", true), [card]);
});
