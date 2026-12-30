import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const hooks = registerHooks({
  resolve(name, context, next) {
    if (name.startsWith("@/lib/"))
      return next(new URL("../src/" + name.slice(2) + ".ts", import.meta.url).href, context);
    return next(name, context);
  },
});
const { answer } = await import("../src/lib/assistant-conversation.ts");
hooks.deregister();

const events = ["Khoảng Trống", "Triển lãm Đồ họa", "Bản nháp"].map((name, i) => ({
  id: "e" + i,
  name,
  is_published: i < 2,
  starts_at: "2020-01-01",
  ends_at: "2100-01-01",
  submission_starts_at: "2020-01-01",
  submission_ends_at: "2021-01-01",
  voting_starts_at: "2020-01-01",
  voting_ends_at: "2100-01-01",
}));
const works = Array.from({ length: 9 }, (_, i) => ({
  id: String(i + 1),
  title: "Demo " + (i + 1),
  studentName: "An " + (i + 1),
  isRealDbRecord: true,
  eventId: events[i % 2].id,
  eventName: events[i % 2].name,
  displayLocation: "Phòng " + (i + 1),
  votesCount: i + 4,
  imageCount: i + 1,
  departmentId: "it",
  departmentName: "Công nghệ thông tin",
  project: { kind: "WEBSITE", teammates: [], url: "https://example.org/" + (i + 1) },
}));

function chat(t, overrides = {}) {
  const catalog = {
    works,
    archive: works,
    events,
    ranking: events[0],
    votes: (w) => w.votesCount,
    departments: [{ id: "it", name: "Công nghệ thông tin" }],
    themes: [{ id: "ui", name: "Giao diện" }],
    ...overrides,
  };
  let state = { ids: [] };
  const calls = { ai: [], search: [], offline: false };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === "/api/exhibition-assistant") {
      calls.ai.push(JSON.parse(options.body));
      return new Response(null, { status: 204 });
    }
    const params = new URL(url, "https://example.org").searchParams;
    calls.search.push(Object.fromEntries(params));
    if (calls.offline) return new Response(null, { status: 503 });
    const offset = Number(params.get("offset"));
    const matches = works.filter((w) => !params.has("eventId") || w.eventId === params.get("eventId"));
    return Response.json({ items: matches.slice(offset, offset + 4), total: matches.length });
  });
  async function ask(text) {
    const reply = await answer(text, catalog, state);
    state = reply.context ?? { ids: [] };
    return reply;
  }
  return { ask, calls };
}

test("Clarification by number resumes the pending question and keeps the last detail", async (t) => {
  const { ask, calls } = chat(t);
  await ask("Tìm website");
  assert.match((await ask("Ở đâu?")).text, /số mấy/);
  assert.match((await ask("7")).text, /số mấy/);
  assert.equal((await ask("2")).text, "Phòng 2");
  await ask("Cảm ơn");
  assert.equal((await ask("Link đâu?")).links[0].href, works[1].project.url);
  assert.equal((await ask("Còn cái thứ 3?")).links[0].href, works[2].project.url);
  assert.equal((await ask("Tác phẩm này bao nhiêu ảnh?")).text, "3 ảnh");
  assert.equal((await ask("Cái thứ hai có bao nhiêu lượt bình chọn?")).text, "5 lượt bình chọn");
  assert.match((await ask("Bình chọn cho cái thứ hai thế nào?")).text, /trái tim/);
  assert.equal((await ask("Cái này thuộc khoa nào?")).text, "Công nghệ thông tin");
  assert.equal(calls.search.length, 1);
  assert.deepEqual(calls.ai, []);
});

test("Follow-up filters preserve the scope and keywords, independent queries replace them", async (t) => {
  const { ask, calls } = chat(t);
  await ask("Tìm website Demo khoa CNTT Giao diện 2026 Khoảng Trống");
  await ask("Xem thêm");
  await ask("Thế còn App?");
  assert.deepEqual(calls.search.at(-1), {
    limit: "4",
    eventId: "e0",
    year: "2026",
    themeId: "ui",
    departmentId: "it",
    q: "demo",
    type: "APP",
  });
  await ask("Tìm video");
  assert.deepEqual(calls.search.at(-1), { limit: "4", type: "VIDEO" });
  assert.deepEqual(calls.ai, []);
});

test("Event ordering, clarification and short questions follow the displayed event", async (t) => {
  const { ask, calls } = chat(t);
  const list = await ask("Lịch triển lãm");
  assert.deepEqual(list.context.eventIds, ["e0", "e1"]);
  assert.match(
    (await ask("Sự kiện thứ hai còn nhận bài không?")).text,
    /Triển lãm Đồ họa · Hiện không nhận bài/,
  );
  assert.equal((await ask("Xếp hạng")).links[0].href, "/ranking?event=e1");
  await ask("Lịch triển lãm");
  assert.match((await ask("Xếp hạng")).text, /số mấy/);
  assert.equal((await ask("2")).links[0].href, "/ranking?event=e1");
  await ask("Triển lãm Đồ họa");
  assert.equal((await ask("Xếp hạng")).links[0].href, "/ranking?event=e1");
  assert.match((await ask("Sự kiện đó kết thúc khi nào?")).text, /Triển lãm Đồ họa/);
  await ask("Có website nào?");
  assert.deepEqual(calls.search.at(-1), { limit: "4", eventId: "e1", type: "WEBSITE" });
  await ask("Lịch triển lãm");
  assert.match((await ask("Sự kiện đó có website nào?")).text, /số mấy/);
  await ask("Sự kiện thứ nhất");
  assert.deepEqual(calls.search.at(-1), { limit: "4", eventId: "e0", type: "WEBSITE" });
  assert.deepEqual(calls.ai, []);
});

test("Click and text pagination share numbering, stop at the end and retain the last page", async (t) => {
  const { ask, calls } = chat(t);
  assert.equal((await ask("Tìm tác phẩm")).more, true);
  assert.deepEqual(
    (await ask("Xem thêm")).items.map((i) => i.number),
    [5, 6, 7, 8],
  );
  assert.equal((await ask("Cái số 6 ở đâu?")).text, "Phòng 6");
  assert.equal((await ask("Còn nữa không?")).more, false);
  assert.match((await ask("Tiếp theo")).text, /đã xem hết/);
  assert.equal((await ask("Tác phẩm số 9 của ai?")).text, "Tác giả: An 9");
  assert.deepEqual(
    calls.search.map((p) => p.offset),
    [undefined, "4", "8"],
  );
  assert.deepEqual(calls.ai, []);
});

test("A failed continuation can retry and an offline search pages through loaded works", async (t) => {
  const { ask, calls } = chat(t);
  await ask("Tìm website");
  calls.offline = true;
  const retry = await ask("Xem thêm");
  assert.equal(retry.more, true);
  assert.equal(retry.context.search.offset, 0);
  calls.offline = false;
  assert.equal((await ask("Xem thêm")).items[0].number, 5);
  calls.offline = true;
  assert.match((await ask("Tìm website")).text, /dữ liệu đã tải/);
  assert.equal((await ask("Tiếp theo")).items[0].number, 5);
  assert.equal(calls.search.length, 4);
  assert.deepEqual(calls.ai, []);
});

test("Only the current question reaches the model endpoint after a multi-turn exchange", async (t) => {
  const { ask, calls } = chat(t);
  await ask("Tìm website");
  await ask("Cái thứ 2 của ai?");
  const question = "Tìm website và app về thiết kế";
  assert.ok((await ask(question)).items.length);
  assert.deepEqual(calls.ai, [{ question }]);
});

test("Named and numbered events filter searches without polluting the search terms", async (t) => {
  const { ask, calls } = chat(t);
  await ask("Tìm website trong sự kiện Triển lãm Đồ họa");
  assert.deepEqual(calls.search.at(-1), { limit: "4", eventId: "e1", type: "WEBSITE" });
  await ask("Lịch triển lãm");
  await ask("Tìm website trong sự kiện thứ nhất");
  assert.deepEqual(calls.search.at(-1), { limit: "4", eventId: "e0", type: "WEBSITE" });
  assert.deepEqual(calls.ai, []);
});

test("Questions about a ranked entry use the event's frozen votes and displayed order", async (t) => {
  const frozen = {
    ...events[1],
    report_standings: [
      { id: "4", votes: 22 },
      { id: "2", votes: 15 },
    ],
  };
  const { ask, calls } = chat(t, { events: [events[0], frozen] });
  await ask("Triển lãm Đồ họa");
  await ask("Xếp hạng");
  assert.equal((await ask("Cái thứ hai được bao nhiêu lượt bình chọn?")).text, "15 lượt bình chọn");
  assert.equal((await ask("Còn cái đầu tiên?")).text, "22 lượt bình chọn");
  assert.deepEqual(calls.ai, []);
});
