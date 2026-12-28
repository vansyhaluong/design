import assert from "node:assert/strict";
import test from "node:test";
import { legacyReviewRows, summarizeReviews } from "../src/lib/review-stats.ts";

const day = "2026-12-12";
const first = {kind:"NEW", day};
const reject = {kind:"rejected", actor:"a", role:"TEACHER", name:"Test", day};
const retry = {kind:"RESUBMITTED", day};
const approve = {...reject, kind:"approved", role:"ADMIN", day:"2026-12-13"};
const work = {id:"1", status:"PUBLISHED", day, entries:[first,reject,retry,reject,retry,approve]};

test("multiple retries count once per work and separately per decision and role", () => {
  const {stats,counts} = summarizeReviews([work]);
  assert.deepEqual(counts["1"], {rejections:2,resubmissions:2});
  assert.deepEqual([stats.approved,stats.everRejected,stats.resubmitted,stats.approvedAfterResubmission], [1,1,1,1]);
  assert.equal(stats.reviewerCount,1);
  assert.equal(stats.reviewers.length,2);
  assert.equal(stats.partial,false);
  assert.equal(stats.rate,100);
});

test("approval after an earlier retry counts on the decision day, not the submission day", () => {
  const {stats} = summarizeReviews([work],"2026-12-13","2026-12-13");
  assert.equal(stats.total,0);
  assert.equal(stats.rate,null);
  assert.equal(stats.approvals,1);
  assert.equal(stats.approvedAfterResubmission,1);
  assert.equal(stats.resubmissions,0);
  assert.equal(summarizeReviews([work],null,day).stats.approvedAfterResubmission,0);
});

test("pending and hidden works are excluded from the rate, distinct reviewers can share names", () => {
  const {stats} = summarizeReviews([work,
    {...work,id:"2",status:"PENDING",entries:[first]},
    {...work,id:"3",status:"ARCHIVED",entries:[first]},
    {...work,id:"4",status:"REJECTED",entries:[first,{...reject,actor:"b"}]},
  ]);
  assert.equal(stats.total,4);
  assert.equal(stats.rate,50);
  assert.equal(stats.reviewerCount,2);
  assert.equal(stats.rejections,3);
});

test("a legacy snapshot retains its own statuses and marks missing history as unknown", () => {
  const rows = legacyReviewRows([{id:"old",status:"Từ chối",created_at:"2026-12-11T18:05:00Z"}]);
  const {stats,counts} = summarizeReviews(rows,day,day,true);
  assert.equal(stats.rejected,1);
  assert.equal(stats.rate,0);
  assert.equal(stats.rejections,null);
  assert.equal(stats.resubmissions,null);
  assert.equal(counts.old.rejections,null);
  assert.deepEqual(stats.reviewers,[]);
});
