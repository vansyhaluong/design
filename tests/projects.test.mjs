import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readImagePlan } from "../src/lib/artwork-collection-limits.ts";

const hooks = registerHooks({
  resolve(name,context,next) {
    if(name === "@/lib/author-identity")
      return {shortCircuit:true,url:new URL("../src/lib/author-identity.ts",import.meta.url).href};
    return next(name,context);
  }
});
const {readProject} = await import("../src/lib/project.ts");
hooks.deregister();

function form(project = {}, count = 1) {
  const data = new FormData();
  for (const [key,value] of Object.entries({
    event_id:"event",department_id:"it",author_name:"An",student_id:"sv 1",concept_description:"Demo",
    media_type:"PROJECT", project: JSON.stringify({kind:"WEBSITE",members:[],...project}),
    image_plan:JSON.stringify(Array.from({length:count},(_,i)=>({kind:"new",key:"image"+i})))
  })) data.set(key,value);
  return data;
}
test("individual website, no product link and one screen",()=>{
  assert.deepEqual(readProject(form()),{kind:"WEBSITE",url:null,members:[]});
  assert.equal(readImagePlan(form()).length,1);
});
test("app with four teammates and eight screens",()=>{
  const members = Array.from({length:4},(_,i)=>({name:"  Người   "+i,student_id:"sv "+(i+2)}));
  const data=form({kind:"APP",members,url:"https://example.org"},8);
  const result=readProject(data);
  assert.equal(result.kind,"APP");
  assert.equal(result.url,"https://example.org/");
  assert.deepEqual(result.members[0],{name:"Người 0",student_id:"SV2"});
  assert.equal(readImagePlan(data).length,8);
  assert.throws(()=>readProject(form({members:[...members,{name:"B",student_id:"SV6"}]})));
});
test("reject invalid links, duplicate and missing IDs, invalid formats and missing metadata",()=>{
  for(const url of ["javascript:alert(1)","file:///bad","https://a:b@example.org","abc","https://"])
    assert.throws(()=>readProject(form({url})));
  for(const ids of [["SV1"],["sv2","SV 2"],[""],["SV-2"]])
    assert.throws(()=>readProject(form({members:ids.map(student_id=>({name:"B",student_id}))})));
  for(const key of ["author_name","student_id","event_id","department_id","project","concept_description"]){
    const data=form();data.delete(key);assert.throws(()=>readProject(data));
  }
  assert.throws(()=>readProject(form({kind:"GAME"})));
  const video=form();video.set("youtube_url","https://youtu.be/test");assert.throws(()=>readProject(video));
});
test("image limits and older formats remain distinct",()=>{
  for(const count of [0,9]) assert.throws(()=>readImagePlan(form({},count)));
  const data=form();data.delete("image_plan");assert.throws(()=>readImagePlan(data));
  const other=form();other.set("media_type","COLLECTION");
  assert.equal(readProject(other),null);
  assert.throws(()=>readImagePlan(other));
  other.set("media_type","IMAGE");assert.equal(readImagePlan(other).length,1);
});
