import assert from "node:assert/strict";
import test from "node:test";
import { rankingStatus, resolveRankingEvent } from "../src/lib/events.ts";
import { rankedEntries, rankingHref } from "../src/lib/ranking.ts";

const now = Date.parse("2026-12-20T12:00Z");
const event = (id, start, end) => ({
  id, starts_at: `2026-12-${start}T00:00Z`, ends_at: `2026-12-${end}T00:00Z`,
});
const early = event("early", 10, 22);
const active = event("active", 18, 21);
const ended = event("ended", 11, 19);
const future = event("future", 23, 27);
const events = [early, future, active, ended];

test("default prioritizes latest active, latest ended, then nearest upcoming", () => {
  assert.equal(resolveRankingEvent(events, null, now), active);
  assert.equal(resolveRankingEvent(events, "invalid", now), active);
  assert.equal(resolveRankingEvent([future, ended, event("older", 14, 17)], null, now), ended);
  assert.equal(resolveRankingEvent([event("later", 24, 25), future], null, now), future);
  assert.equal(resolveRankingEvent([], null, now), null);
  assert.equal(resolveRankingEvent([{ ...ended, phase: "ENDED" }], null, null).id, ended.id);
});

test("explicit selection, links and phases", () => {
  assert.equal(resolveRankingEvent(events, "ALL", now), null);
  assert.equal(resolveRankingEvent(events, future.id, now), future);
  assert.equal(rankingStatus(ended, now), "Đã kết thúc");
  assert.equal(rankingStatus(future, now), "Chưa mở bình chọn");
  assert.equal(rankingHref(null), "/ranking?event=ALL");
  assert.equal(rankingHref("a/b"), "/ranking?event=a%2Fb");
});

test("event ranks exclude fallback data and preserve ties in gallery order", () => {
  const works = [
    { id: "sample", votesCount: 200 },
    { id: "a", eventId: early.id, votesCount: 50, isRealDbRecord: true },
    { id: "b", eventId: active.id, votesCount: 3, isRealDbRecord: true },
    { id: "c", eventId: active.id, votesCount: 3, isRealDbRecord: true },
  ];
  assert.deepEqual(rankedEntries(works, future.id), []);
  assert.deepEqual(rankedEntries(works, "ALL").map(x => x.artwork.id), ["a", "b", "c"]);
  assert.deepEqual(rankedEntries(works, active.id).map(x => x.rank), [1, 2]);
  assert.equal(rankedEntries(works, active.id, w => w.id === "c" ? 4 : w.votesCount)[0].artwork.id, "c");
});
