import assert from "node:assert/strict";
import test from "node:test";
import { AUTHOR_ARTWORK_SELECT, mapJoinedArtworkRow } from "../src/lib/artwork-mapper.ts";

test("authors receive review dates and reasons without reviewer identities", () => {
  assert.match(AUTHOR_ARTWORK_SELECT, /artwork_approvals\(id, reviewed_at:approved_at\)/);
  assert.match(AUTHOR_ARTWORK_SELECT, /artwork_rejections\(id, reviewed_at:rejected_at, reason\)/);
  assert.doesNotMatch(AUTHOR_ARTWORK_SELECT, /reviewed_by|reviewer_name|approver_name|rejected_by|approved_by/);
});

test("resubmission clears current feedback but preserves earlier reasons after approval", () => {
  const first = { id: "a", reviewed_at: "2026-12-19T12:00:00Z", reason: "Ảnh mờ" };
  const second = { id: "b", reviewed_at: "2026-12-20T08:00:00Z", reason: "Thiếu mô tả" };
  const approved = { id: "c", reviewed_at: "2026-12-21T09:00:00Z" };
  const row = { status: "PENDING", rejection_reason: null, rejections: [first, second], approvals: [] };
  assert.deepEqual(mapJoinedArtworkRow(row).reviews, [second, first]);
  assert.deepEqual(mapJoinedArtworkRow({ ...row, status: "PUBLISHED", approvals: [approved] }).reviews,
    [approved, second, first]);
  assert.deepEqual(mapJoinedArtworkRow({ ...row, rejections: [] }).reviews, []);
});
