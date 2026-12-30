import assert from "node:assert/strict";
import test from "node:test";
import { FORM_LABELS, parseDepartment, submissionError, eligibleDepartments } from "../src/lib/departments.ts";

const it = { id: "it", name: "CNTT", forms: ["VIDEO","PROJECT"], active: true };
const design = { id: "design", name: "Đồ họa", forms: ["COLLECTION"], active: true };
const items = [it, design, {...it, id:"hidden", active:false}];

test("old events stay unrestricted without a department catalogue", () => {
  for (const f of ["IMAGE","VIDEO","COLLECTION"]) assert.equal(submissionError([], null, "", f), null);
  assert.ok(submissionError([], ["it"], "", "VIDEO"));
  assert.ok(submissionError(items, null, "", "VIDEO"));
  assert.ok(submissionError([items[2]], null, "", "VIDEO"));
});
test("scope, activity and submission format are enforced independently", () => {
  assert.deepEqual(eligibleDepartments(items, null), [it, design]);
  assert.deepEqual(eligibleDepartments(items, ["hidden","it"]), [it]);
  assert.equal(submissionError(items, ["it"], "it", "VIDEO"), null);
  assert.ok(submissionError(items, ["design"], "it", "VIDEO"));
  assert.ok(submissionError(items, null, "hidden", "VIDEO"));
  assert.equal(submissionError(items, null, "it", "PROJECT"),null);
  assert.ok(submissionError(items, null, "design", "PROJECT"));
  assert.ok(submissionError([], null, "", "PROJECT"));
  assert.ok(submissionError(items, null, "design", "IMAGE"));
  assert.equal(submissionError(items, null, "design", "COLLECTION"), null);
});
test("department settings accept all four choices and reject malformed fields", () => {
  const forms = Object.keys(FORM_LABELS);
  assert.equal(forms.length,4);
  assert.deepEqual(parseDepartment({...it, name:"  Khoa   mới ", forms}), {name:"Khoa mới", forms, active:true});
  for (const bad of [{name:" "},{forms:[]},{forms:["BAD"]},{forms:["toString"]},{active:"true"}])
    assert.equal(parseDepartment({...it,...bad}),null);
});
