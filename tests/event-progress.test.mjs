import test from "node:test";
import assert from "node:assert/strict";
import { eventProgress } from "../src/lib/event-progress.ts";

const at = hours => Date.UTC(2027, 0, 1, hours);
const iso = hours => new Date(at(hours)).toISOString();
const event = {
  is_published: true, submission_starts_at: iso(0), submission_ends_at: iso(24),
  starts_at: iso(36), ends_at: iso(72), voting_starts_at: iso(40), voting_ends_at: iso(64),
};
const states = (h, pending = 0, ev = event) => eventProgress(ev,at(h),pending).steps.map(x=>x.state);

test("draft stays private even when its scheduled end has passed", () => {
  assert.deepEqual(states(80,0,{...event,is_published:false}), Array(5).fill("future"));
});
test("countdown follows the next milestone and supports concurrent reviews", () => {
  assert.deepEqual(states(12,2), ["done","active","active","future","future"]);
  assert.deepEqual(states(24,1), ["done","done","active","future","future"]);
  assert.deepEqual(states(36), ["done","done","done","active","future"]);
  assert.match(eventProgress(event,at(36),0).summary, /4 giờ.*mở bình chọn/);
  assert.match(eventProgress(event,at(64)-1,0).summary, /1 phút.*đóng bình chọn/);
  assert.match(eventProgress(event,at(64),0).summary, /Đã đóng bình chọn/);
  assert.deepEqual(states(72), Array(5).fill("done"));
});
test("legacy simultaneous schedules and published results", () => {
  const ev = {...event,submission_ends_at:iso(72),voting_starts_at:iso(36),voting_ends_at:iso(72)};
  assert.deepEqual(states(60,1,ev), ["done","active","active","active","future"]);
  assert.deepEqual(states(72,1,ev), Array(5).fill("done"));
  assert.equal(eventProgress({...ev,award_results:{}},at(80),0).summary,"Đã công bố giải thưởng");
});
