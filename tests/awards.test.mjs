import test from "node:test";
import assert from "node:assert/strict";
import { defaultPrizes, finalize, prizeSlots, parsePrizes, wonPrizes } from "../src/lib/awards.ts";
import { rankingStatus } from "../src/lib/events.ts";
import { rankedEntries } from "../src/lib/ranking.ts";

const candidates = [8, 6, 6, 4].map((votes, i) => ({ id: String(i), votes }));
const jury = { name: "Sáng tạo", count: 2, method: "JURY", value: "Quà tặng" };

test("default prizes and optional events", () => {
  assert.deepEqual(defaultPrizes.map(p => p.name), ["Giải Nhất", "Giải Nhì", "Giải Ba"]);
  assert.deepEqual(parsePrizes([]), []);
  assert.throws(() => parsePrizes([jury, { ...jury, name: " sáng tạo " }]));
  assert.throws(() => parsePrizes([{ ...jury, count: 0 }]));
  assert.throws(() => parsePrizes([{ ...jury, method: "UNKNOWN" }]));
  assert.throws(() => finalize([], candidates, []));
});

test("ties must be resolved and the winning order survives later changes", () => {
  const slots = prizeSlots(defaultPrizes, candidates);
  assert.deepEqual(slots.map(group => group[0].suggested), ["0", "", ""]);
  const result = finalize(defaultPrizes, candidates, [["0"], ["2"], ["1"]]);
  const works = candidates.map(item => ({ ...item, eventId: "e", isRealDbRecord: true }));
  const leaderboard = rankedEntries(works.slice(1), "e", () => 99, result);
  assert.deepEqual(leaderboard.map(entry => [entry.artwork.id, entry.rank, entry.votes]), [["2", 2, 6], ["1", 3, 6], ["3", 4, 4]]);
  assert.equal(wonPrizes(null, result, "2")[0].name, "Giải Nhì");
  for (const invalid of [[["0"], ["1"], ["1"]], [["3"], ["2"], ["1"]], [["0"], [""], ["1"]]]) {
    assert.throws(() => finalize(defaultPrizes, candidates, invalid));
  }
});

test("jury prizes allow separate recognition but no duplicates or outside candidates", () => {
  const config = [defaultPrizes[0], jury];
  const result = finalize(config, candidates, [["0"], ["0", "3"]]);
  assert.equal(wonPrizes(config, result, "0").length, 2);
  assert.throws(() => finalize(config, candidates, [["0"], ["1", "1"]]));
  assert.throws(() => finalize(config, candidates, [["0"], ["1", "outside"]]));
});

test("multiple vote slots and fewer entrants than slots", () => {
  const config = [{ ...defaultPrizes[0], count: 2 }, defaultPrizes[1]];
  assert.deepEqual(finalize(config, candidates.slice(0, 2), [["0", "1"], [""]]).winners, [["0","1"], []]);
  assert.throws(() => finalize(config, [], [[], []]));
});

test("countdown starts within 48 hours and is replaced by publication status", () => {
  const event = {starts_at: "2026-12-01T00:00Z", ends_at: "2026-12-25T00:00Z"};
  assert.equal(rankingStatus(event, Date.parse("2026-12-22T23:59Z")), "Đang bình chọn");
  assert.equal(rankingStatus(event, Date.parse("2026-12-23T00:01Z")), "Còn 47 giờ 59 phút");
  assert.equal(rankingStatus({...event, award_results: {}}, null), "Đã công bố giải");
});
