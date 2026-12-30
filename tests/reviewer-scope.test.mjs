import { test } from "node:test";
import assert from "node:assert/strict";
import { mayReview, reviewerEvent, assignmentIds } from "../src/lib/reviewer-scope.ts";

const a="aaaaaaaa-1111-1111-1111-111111111111";
const b="bbbbbbbb-1111-1111-1111-111111111111";
const teacher={role:"TEACHER",teacher_department_ids:[a,b]};
test("only assigned teachers and admins can moderate",()=>{
  assert.equal(mayReview(teacher,a),true);
  assert.equal(mayReview(teacher,b),true);
  assert.equal(mayReview(teacher,"other"),false);
  assert.equal(mayReview(teacher,null),false);
  assert.equal(mayReview({role:"TEACHER"},a),false);
  assert.equal(mayReview({...teacher,role:"VOTER"},a),false);
  assert.equal(mayReview({role:"ADMIN"},null),true);
});
test("teacher events require a published event and matching assignment",()=>{
  const event={is_published:true,department_ids:[b]};
  assert.equal(reviewerEvent(teacher,event),true);
  assert.equal(reviewerEvent(teacher,{...event,is_published:false}),false);
  assert.equal(reviewerEvent(teacher,{...event,department_ids:["other"]}),false);
  assert.equal(reviewerEvent(teacher,{is_published:true}),true);
  assert.equal(reviewerEvent({role:"TEACHER"},{is_published:true}),false);
});
test("teacher grants reject empty or malformed scopes and deduplicate valid IDs",()=>{
  for(const invalid of [[],undefined,null,a,[a,123],["ALL"]]) assert.equal(assignmentIds(invalid),null);
  assert.deepEqual(assignmentIds([a,b,b]),[a,b]);
});
