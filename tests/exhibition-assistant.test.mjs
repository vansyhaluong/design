import test from "node:test";
import assert from "node:assert/strict";
import { loadProjectModule } from "./helpers/assistant.mjs";

const { interpret, eventFollowUp } = await loadProjectModule("lib/assistant/intent.ts");
const { sensitive } = await loadProjectModule("lib/assistant/privacy.ts");
const { understand } = await loadProjectModule("lib/assistant/conversation.ts");
const { findWorks } = await loadProjectModule("lib/assistant/search.ts");
const { resultContext, workFollowUp } = await loadProjectModule("lib/assistant/context.ts");
const { submissionGuide } = await loadProjectModule("lib/assistant/responses.ts");

const works = [
  {
    title: "Lumi",
    studentName: "Nguyễn Ánh",
    departmentName: "Công nghệ thông tin",
    project: { kind: "WEBSITE", teammates: ["Lê Mai"] },
    isRealDbRecord: true,
  },
  { title: "Phố", studentName: "Bảo", images: [{}, {}], themeIds: ["a"], isRealDbRecord: true },
  { title: "Phố", studentName: "Bảo", mediaType: "VIDEO", isRealDbRecord: true },
  { title: "Dữ liệu minh họa", studentName: "Test" },
];
const find = (q) => findWorks(works, [{ id: "a", name: "Nhiếp ảnh" }], q);

test("Common questions and successful searches skip the API", async (t) => {
  const api = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  for (const q of [
    "Tìm tác phẩm",
    "Có website nào của khoa CNTT?",
    "Làm sao để nộp bộ sưu tập?",
    "Sự kiện nào đang diễn ra?",
    "Cách bình chọn",
    "Ai đang dẫn đầu xếp hạng?",
    "Lumi trưng bày ở đâu?",
  ]) {
    assert.deepEqual(await understand(q, () => find(q).length > 0), interpret(q));
  }
  assert.equal(api.mock.callCount(), 0);
});

test("Unresolved questions send only the current text and fall back without retry", async (t) => {
  const question = "Có gì phù hợp cho người thích thiết kế giao diện?";
  const plan = { intent: "search", keywords: "giao diện" };
  const responses = [
    Response.json(plan),
    new Response(null, { status: 204 }),
    new Response(null, { status: 429 }),
  ];
  const api = t.mock.method(globalThis, "fetch", async () => {
    if (responses.length) return responses.shift();
    throw new DOMException(question, "TimeoutError");
  });
  const warn = t.mock.method(console, "warn", () => {});
  const timeout = t.mock.method(AbortSignal, "timeout", () => new AbortController().signal);
  assert.deepEqual(await understand(question, () => false), plan);
  for (let i = 0; i < 3; i++)
    assert.deepEqual(await understand(question, () => false), interpret(question));
  assert.equal(api.mock.callCount(), 4);
  assert.deepEqual(JSON.parse(api.mock.calls[0].arguments[1].body), { question });
  assert.equal(timeout.mock.calls[0].arguments[0], 12000);
  assert.equal(warn.mock.calls[0].arguments[1].reason, "client_timeout");
  assert.ok(!JSON.stringify(warn.mock.calls[0].arguments).includes(question));
});

const shown = works
  .slice(0, 3)
  .map((item, i) => ({ ...item, id: String(i), eventId: "gallery", displayLocation: "Phòng " + i }));
const follow = (q, context, scope = shown) => workFollowUp(q, context, scope, () => 7);

test("Keep displayed order and selected work across local follow-ups", () => {
  const context = resultContext([shown[2], shown[0], shown[1]]);
  assert.equal(context.eventId, "gallery");
  const second = follow("Cái thứ 2 của ai?", context);
  assert.match(second.text, /Nguyễn Ánh, Lê Mai/);
  const location = follow("Dự án đó trưng bày ở đâu?", second.context);
  assert.match(location.text, /Phòng 0/);
  assert.equal(follow("Còn cái đầu tiên?", location.context).context.selected, "2");
  assert.equal(follow("cai thu ba", location.context).context.selected, "1");
  assert.equal(follow("Tìm dự án App", context), null);
});

test("Do not guess ambiguous, absent or no longer visible results", () => {
  const context = resultContext(shown);
  assert.equal(follow("Của ai?", context).items, undefined);
  assert.equal(follow("Cái thứ 4", context).items, undefined);
  assert.equal(follow("Cái thứ 2", context, [shown[0], shown[2]]).items, undefined);
  assert.equal(follow("Ở đâu?", resultContext([])).items, undefined);
  assert.equal(resultContext([shown[0], { ...shown[1], eventId: "other" }]).eventId, undefined);
});

test("Identify event references separately from new questions", () => {
  assert.equal(eventFollowUp("Sự kiện đó còn nhận bài không?"), "submit");
  assert.equal(eventFollowUp("Khi nào kết thúc?"), "events");
  assert.equal(eventFollowUp("Sự kiện đó bình chọn khi nào?"), "vote");
  assert.equal(eventFollowUp("Xếp hạng triển lãm này"), "ranking");
  assert.equal(eventFollowUp("Cho mình xem video"), null);
});

test("Search only real gallery works by team, faculty, format, theme and title", () => {
  assert.deepEqual(find("Tìm tác phẩm"), works.slice(0, 3));
  assert.deepEqual(find("Có website nào của khoa CNTT?"), [works[0]]);
  assert.deepEqual(find("Lê Mai"), [works[0]]);
  assert.deepEqual(find("bo suu tap chu de nhiep anh"), [works[1]]);
  assert.deepEqual(find("video phố"), [works[2]]);
  assert.deepEqual(find("Lumi ở đâu?"), [works[0]]);
  assert.deepEqual(find("App"), []);
});

test("Assistant recognizes common Vietnamese questions offline", () => {
  for (const [q, intent] of [
    ["Lịch triển lãm", "events"],
    ["Nộp website như thế nào?", "submit"],
    ["Cách bình chọn", "vote"],
    ["Top 3", "ranking"],
    ["Lumi ở đâu", "location"],
  ])
    assert.equal(interpret(q).intent, intent);
  assert.match(submissionGuide("nộp app"), /không bắt buộc/);
  assert.match(submissionGuide("nộp video"), /YouTube/);
  assert.match(submissionGuide("nộp bộ sưu tập"), /2–8/);
});

test("Personal identifiers stay out of model requests", () => {
  for (const q of ["24IT1234", "12345678", "abc@example.com", "mã số sinh viên"])
    assert.ok(sensitive(q));
  assert.equal(sensitive("Triển lãm 2026"), false);
});
