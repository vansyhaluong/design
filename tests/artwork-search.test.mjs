import test from "node:test";
import assert from "node:assert/strict";
import { parseFilters } from "../src/lib/artwork-search.ts";
import { searchQuery } from "../src/lib/artwork-search-sql.ts";
import { loadProjectModule } from "./helpers/assistant.mjs";

const { interpret } = await loadProjectModule("lib/assistant/intent.ts");
const { searchParams, lookupWorks } = await loadProjectModule("lib/assistant/search.ts");
const { resultContext, workFollowUp } = await loadProjectModule("lib/assistant/context.ts");

const id = "01234567-89ab-cdef-0123-456789abcdef";
const scope = { departments: [{ id, name: "Công nghệ thông tin" }], themes: [{ id, name: "Giáo dục" }] };
const item = {
  id,
  title: "Lumi",
  studentName: "Minh An",
  isRealDbRecord: true,
  departmentId: id,
  year: "2026",
  themeIds: [id],
  project: { kind: "WEBSITE", url: "https://example.com/", teammates: [] },
  description: "Thư viện số",
};
const parse = (values) => parseFilters(new URLSearchParams(values));

test("Bound and parameterize search filters", () => {
  for (const values of [
    { limit: 0 },
    { limit: 25 },
    { offset: -1 },
    { type: "unknown" },
    { year: 9999 },
    { themeId: "invalid" },
    { eventId: "1" },
    { departmentId: "no" },
    { q: "a".repeat(301) },
  ])
    assert.equal(parse(values), null);
  const f = parse({ q: "Thư viện số", eventId: id, year: 2026, themeId: id, limit: 3, offset: 10 });
  assert.equal(f.q, "thu vien so");
  const sql = searchQuery(f);
  assert.ok(!sql.text.includes(id) && !sql.text.includes(f.q));
  assert.ok(sql.values.includes(id) && sql.values.includes(f.q));
  assert.match(sql.text, /a.status='PUBLISHED'/);
  assert.match(sql.text, /e.is_published and e.starts_at <= now/);
  assert.doesNotMatch(sql.text, /student_id|qr_token|ai_knowledge_notes|submitted_by/);
  assert.match(searchQuery(parse({})).text, /homepage_artworks/);
});

test("Parse named filters, years and archives without stray keywords", () => {
  assert.deepEqual(Object.fromEntries(searchParams("Có website nào của khoa CNTT?", scope)), {
    limit: "4",
    type: "WEBSITE",
    departmentId: id,
  });
  assert.equal(searchParams("Tìm tác phẩm năm 2026", scope).get("year"), "2026");
  assert.equal(searchParams("Tìm tác phẩm chủ đề Giáo dục", scope).get("themeId"), id);
  assert.deepEqual(
    Object.fromEntries(
      searchParams("Tìm tác phẩm sự kiện Triển lãm Đồ họa", {
        ...scope,
        eventId: id,
        eventName: "Triển lãm Đồ họa",
      }),
    ),
    { limit: "4", eventId: id },
  );
});

test("Only an API failure enables fallback, preserving all filters", async (t) => {
  const params = searchParams("Website CNTT 2026", scope);
  const works = [
    item,
    { ...item, id: "2", year: "2025" },
    { ...item, id: "3", departmentId: "another" },
    { ...item, isRealDbRecord: false },
  ];
  const empty = { items: [], total: 0 };
  const api = t.mock.method(globalThis, "fetch", async () => Response.json(empty));
  assert.deepEqual(await lookupWorks(params, scope, works), empty);
  api.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  assert.deepEqual(await lookupWorks(params, scope, works), { items: [item], total: 1, offline: true });
  api.mock.mockImplementation(async () => {
    throw new Error("offline");
  });
  assert.equal((await lookupWorks(params, scope, works)).total, 1);
});

test("New intents outrank ambiguous ordinals and years", () => {
  for (const [question, intent] of [
    ["Mình muốn nộp bài lần đầu tiên", "submit"],
    ["Xếp hạng nhất là tác phẩm nào?", "ranking"],
    ["Tác phẩm đứng thứ nhất là gì?", "ranking"],
    ["Tìm tác phẩm năm 2026", "search"],
    ["2026", "search"],
  ]) {
    assert.equal(interpret(question).intent, intent);
    assert.equal(
      workFollowUp(question, resultContext([item]), [item], () => 0),
      null,
    );
  }
});

test("Answer a work reference from the returned cards without another request", () => {
  const list = [{ ...item, id: "2", project: null }, item];
  const context = resultContext(list);
  const follow = (question, ctx) => workFollowUp(question, ctx, ctx.results, () => 0, scope.themes);
  const second = follow("Cái thứ 2 của ai?", context);
  assert.match(second.text, /Minh An/);
  assert.equal(follow("Cái cuối cùng có link không?", context).links[0].href, item.project.url);
  assert.equal(follow("Cái đầu tiên có link không?", context).links, undefined);
  assert.equal(follow("Dự án đó làm về gì?", second.context).text, item.description);
  assert.equal(follow("Tác phẩm này thuộc chủ đề gì?", second.context).text, "Giáo dục");
  assert.equal(follow("Có link trải nghiệm không?", second.context).links[0].href, item.project.url);
});
