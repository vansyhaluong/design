import test from "node:test";
import assert from "node:assert/strict";
import { loadProjectModule } from "./helpers/assistant.mjs";

const { answer } = await loadProjectModule("lib/assistant/conversation.ts");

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
  const calls = { ai: [], search: [], rank: [], offline: false };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === "/api/exhibition-assistant") {
      calls.ai.push(JSON.parse(options.body));
      return new Response(null, { status: 204 });
    }
    const params = new URL(url, "https://example.org").searchParams;
    if (url.startsWith("/api/artworks/rank?")) {
      calls.rank.push(params.get("id"));
      return calls.offline ? new Response(null, { status: 503 }) : Response.json({ rank: 14, votes: 0 });
    }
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

test("Ask for a project's event rank by number, title or follow-up without replacing the search", async (t) => {
  const { ask, calls } = chat(t);
  await ask("Khoa CNTT có những sản phẩm nào?");
  assert.deepEqual(calls.search[0], { limit: "4", departmentId: "it" });
  const reply = await ask("Sản phẩm số 2 đang xếp hạng bao nhiêu?");
  assert.equal(reply.items.length, 1);
  assert.equal(reply.items[0].work.id, "2");
  assert.match(reply.text, /hạng 4\b/);
  assert.match(reply.text, /Triển lãm Đồ họa/);
  assert.equal((await ask("Còn cái thứ ba?")).items[0].work.id, "3");
  const byName = await ask("Demo 1 đang xếp hạng bao nhiêu?");
  assert.match(byName.text, /hạng 5\b/);
  assert.equal((await ask("Đứng thứ mấy?")).items[0].work.id, "1");
  assert.equal((await ask("Bao nhiêu phiếu?")).text, "4 lượt bình chọn");
  assert.equal((await ask("Sản phẩm này trưng bày ở vị trí nào?")).text, "Phòng 1");
  await ask("Xem thêm");
  assert.match((await ask("Sản phẩm đầu tiên đang hạng mấy?")).text, /hạng 3\b/);
  assert.match((await ask("Sản phẩm số 2 đang đứng thứ bao nhiêu?")).text, /hạng 4\b/);
  assert.equal((await ask("Xem bảng xếp hạng")).items.length, 3);
  assert.deepEqual(calls.ai, []);
});

test("Ambiguous ranking questions ask for the work and accept the name or number", async (t) => {
  const { ask } = chat(t);
  await ask("Tìm website");
  assert.match((await ask("Nó đang xếp hạng bao nhiêu?")).text, /số mấy/);
  assert.match((await ask("Demo 2")).text, /hạng 4\b/);
  assert.match((await ask("Dự án chưa rõ đang xếp hạng mấy?")).text, /số mấy/);
  assert.match((await ask("3")).text, /hạng 4\b/);
});

test("Paged results use the full event rank and do not guess when offline", async (t) => {
  const { ask, calls } = chat(t, { paged: true, archive: works.slice(0, 1) });
  await ask("Khoa CNTT có những sản phẩm nào?");
  const reply = await ask("Sản phẩm số 3 đang đứng thứ mấy trong sự kiện này?");
  assert.match(reply.text, /hạng 14 .*0 lượt bình chọn/);
  assert.deepEqual(calls.rank, ["3"]);
  calls.offline = true;
  assert.match((await ask("Còn cái thứ hai?")).text, /chưa tra được/);
  assert.deepEqual(calls.rank, ["3", "2"]);
  assert.deepEqual(calls.ai, []);
});

test("Accented short titles are matched without confusing Mây with the question word mấy", async (t) => {
  const { calls } = chat(t);
  const cards = [
    "[Mẫu] Mộc — Cửa hàng tranh in",
    "[Mẫu] Mây — Lịch học cá nhân",
    "Flow — Quản lý công việc nhóm",
  ].map((title, i) => ({ ...works[i], title }));
  let context = { ids: cards.map((w) => w.id), results: cards };
  const catalog = {
    works,
    archive: works,
    events,
    ranking: events[0],
    votes: (w) => w.votesCount,
    themes: [],
    departments: [],
  };
  for (const [q, id] of [
    ["Mộc — Cửa hàng tranh in đang xếp hạng bao nhiêu?", "1"],
    ["Flow hiện đang ở hạng mấy?", "3"],
    ["Đang đứng thứ mấy?", "3"],
    ["Còn Mây?", "2"],
    ["Moc xep hang thu may?", "1"],
  ]) {
    const reply = await answer(q, catalog, context);
    assert.equal(reply.items[0].work.id, id, q);
    assert.match(reply.text, /xếp hạng/);
    context = reply.context;
  }
  assert.deepEqual(calls.ai, []);
});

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

test("Displayed numbers refer to earlier pages while ordinals refer to the current group", async (t) => {
  const { ask, calls } = chat(t);
  await ask("Tìm tác phẩm");
  await ask("Xem thêm");
  assert.equal((await ask("Tác phẩm số 2 của ai?")).text, "Tác giả: An 2");
  assert.equal((await ask("Ở đâu?")).text, "Phòng 2");
  assert.equal((await ask("Cái thứ hai của ai?")).text, "Tác giả: An 6");
  assert.equal((await ask("Cái cuối cùng ở đâu?")).text, "Phòng 8");
  assert.equal((await ask("Tác phẩm số 6 ở đâu?")).text, "Phòng 6");
  assert.match((await ask("Tác phẩm số 9 ở đâu?")).text, /số mấy/);
  assert.equal((await ask("2")).text, "Phòng 2");
  await ask("Tiếp theo");
  assert.equal((await ask("Số 2 của ai?")).text, "Tác giả: An 2");
  assert.equal((await ask("Cái cuối cùng ở đâu?")).text, "Phòng 9");
  assert.equal(calls.search.length, 3);
  assert.deepEqual(calls.ai, []);
  await ask("Tìm website");
  assert.match((await ask("Số 6 của ai?")).text, /số mấy/);
});

test("Vote count synonyms stay local and keep the selected work", async (t) => {
  const { ask, calls } = chat(t);
  await ask("Tìm tác phẩm");
  await ask("Xem thêm");
  for (const question of [
    "Tác phẩm số 7 có bao nhiêu phiếu?",
    "Mấy phiếu bầu?",
    "Số phiếu bình chọn?",
    "Bài này được bao nhiêu vote?",
    "Bao nhieu luot thich?",
  ]) {
    assert.equal((await ask(question)).text, "10 lượt bình chọn", question);
  }
  assert.equal((await ask("Còn cái thứ hai?")).text, "9 lượt bình chọn");
  assert.deepEqual(calls.ai, []);
  assert.equal(calls.search.length, 2);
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

test("Published award standings, including zero votes, override archived and live counts", async (t) => {
  const event = {
    ...events[1],
    report_standings: [{ id: "2", votes: 15 }],
    award_results: { standings: [{ id: "2", votes: 0 }] },
  };
  const { ask } = chat(t, { events: [events[0], event] });
  await ask(event.name);
  const top = await ask("Xếp hạng");
  assert.equal(top.items[0].detail, "#1 · 0 lượt bình chọn");
  assert.equal((await ask("Tác phẩm số 1 có bao nhiêu phiếu?")).text, "0 lượt bình chọn");
  assert.match((await ask("Nó đang xếp hạng mấy?")).text, /hạng 1 .*0 lượt bình chọn/);
});

test("An offline continuation retains earlier printed numbers without making more requests", async (t) => {
  const { ask, calls } = chat(t);
  calls.offline = true;
  await ask("Tìm tác phẩm");
  await ask("Xem thêm");
  assert.equal((await ask("Tác phẩm số 2 có mấy phiếu?")).text, "5 lượt bình chọn");
  assert.equal((await ask("Còn cái thứ hai?")).text, "9 lượt bình chọn");
  assert.equal(calls.search.length, 1);
  assert.deepEqual(calls.ai, []);
});
