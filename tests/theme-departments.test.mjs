import test from "node:test";
import assert from "node:assert/strict";
import {appliesToDepartment, canMergeTheme, parseThemeScope, scopedSelection, themeScopeImpact} from "../src/lib/themes.ts";

const a = "00000000-0000-0000-0000-000000000001";
const b = "00000000-0000-0000-0000-000000000002";
const shared = {id:"all",name:"Chung",active:true,department_ids:null};
const design = {id:"design",name:"Đồ họa",active:true,department_ids:[a]};
const multi = {id:"multi",name:"UI/UX",active:true,department_ids:[a,b]};
const items = [shared,design,multi];

test("scope warning counts only newly excluded works across review statuses", () => {
  const rows = [{department_id:a}, {department_id:b,status:"PENDING"},
    {department_id:b,status:"REJECTED"}, {department_id:null}];
  assert.deepEqual(themeScopeImpact(null,[a],rows), [["",1],[b,2]]);
  assert.deepEqual(themeScopeImpact([a,b],[a],rows), [[b,2]]);
  assert.deepEqual(themeScopeImpact([a],[b],rows), [[a,1]]);
  assert.deepEqual(themeScopeImpact([a,b],[b,a],rows), []);
  assert.deepEqual(themeScopeImpact([a],[a,b],rows), []);
  assert.deepEqual(themeScopeImpact([a],null,rows), []);
  assert.deepEqual(themeScopeImpact(null,[a],[]), []);
});

test("existing themes remain available with no department or future departments",()=>{
  assert.equal(appliesToDepartment({},null),true);
  assert.equal(appliesToDepartment(shared,"new"),true);
  assert.equal(appliesToDepartment(multi,null),false);
  assert.equal(appliesToDepartment(multi,b),true);
  assert.equal(appliesToDepartment(design,b),false);
});
test("changing department preserves compatible and shared choices without modifying source",()=>{
  const before={theme_ids:["all","design","multi"],theme_suggestion:null};
  assert.deepEqual(scopedSelection(items,before,b).theme_ids,["all","multi"]);
  assert.deepEqual(scopedSelection(items,before,null).theme_ids,["all"]);
  assert.equal(before.theme_ids.length,3);
});
test("suggestions resolve only if the new department already offers that theme",()=>{
  const value={theme_ids:["all"],theme_suggestion:"Do Hoa"};
  assert.deepEqual(scopedSelection(items,value,b),value);
  assert.deepEqual(scopedSelection(items,value,a),{theme_ids:["all","design"],theme_suggestion:null});
});
test("scope accepts null and nonempty distinct UUID lists",()=>{
  assert.deepEqual(parseThemeScope([a,b]),[a,b]);
  assert.equal(parseThemeScope(null),null);
  for(const invalid of [[],[a,a],["abc"],[null],false]) assert.throws(()=>parseThemeScope(invalid));
});
test("merge cannot shrink scope or use an inactive destination",()=>{
  assert.ok(canMergeTheme(design,multi));
  assert.ok(canMergeTheme(multi,shared));
  assert.ok(!canMergeTheme(shared,multi));
  assert.ok(!canMergeTheme(multi,design));
  assert.ok(!canMergeTheme(design,{...multi,active:false}));
});
