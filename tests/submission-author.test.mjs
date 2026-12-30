import test from "node:test";
import assert from "node:assert/strict";
import { latestApprovedAuthor } from "../src/lib/author-identity.ts";

const work = {
  submitted_by: "owner", status: "PUBLISHED", author_name: "Nguyễn An", student_id: " sv 123 ",
  created_at: "2026-01-01", reviewed_at: null,
};

test("prefill uses one complete identity from the last approval, including older records", () => {
  const works = [
    {...work, student_id: null, created_at: "2026-05-01"},
    {...work, author_name: "Tên khác", student_id: "SV456", reviewed_at: "2026-03-01"},
    {...work, reviews: [{reviewed_at: "2026-04-01"}]},
  ];
  const expected = {author_name:"Nguyễn An", student_id:"SV123"};
  assert.deepEqual(latestApprovedAuthor(works, "owner"), expected);
  assert.deepEqual(latestApprovedAuthor([work], "owner"), expected);
});

test("no prefill from other accounts, pending or rejected submissions", () => {
  assert.equal(latestApprovedAuthor([
    {...work, submitted_by:"other"}, {...work, status:"PENDING"}, {...work, status:"REJECTED"},
  ], "owner"), undefined);
});
