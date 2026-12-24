import assert from "node:assert/strict";
import test from "node:test";
import { comparisonRows, initialPair } from "../src/lib/comparison.ts";

const first = { artworks: 10, authors: 8, votes: 20, downloads: 0, days: 5 };
const second = { artworks: 20, authors: 8, votes: 30, downloads: 4, days: 10 };

test("compare totals and per-day averages using the first period as baseline", () => {
  const rows = comparisonRows([first, second]);
  assert.deepEqual(rows.map(r => r.change), [100, 0, 50, null, -25, -25, null]);
  assert.equal(comparisonRows([second, first])[3].change, -100);
});

test("do not treat missing history as a decrease or divide by zero", () => {
  const future = { artworks:null, authors:null, votes:null, downloads:null, days:0 };
  assert.ok(comparisonRows([first, future]).every(r => r.change === null && r.second === null));
  const rows = comparisonRows([{...first, artworks:0, downloads:null}, second]);
  assert.equal(rows[4].first, null);
  assert.equal(rows[6].first, null);
});

test("prefer two latest opened exhibitions and allow a preview if only one has started", () => {
  const events = [3, 1, 4, 2].map(id => ({ id:String(id), starts_at: "2026-12-0"+id }));
  assert.deepEqual(initialPair(events, Date.parse("2026-12-03")), ["2","3"]);
  assert.deepEqual(initialPair(events, Date.parse("2026-12-01")), ["1","2"]);
});
