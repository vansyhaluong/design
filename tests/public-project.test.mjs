import assert from "node:assert/strict";
import test from "node:test";
import { authorCredit, publicProject, projectLabel } from "../src/lib/public-project.ts";
import { rankedEntries } from "../src/lib/ranking.ts";
import { buildArtworkQrUrl } from "../src/lib/qr-url.ts";

test("public project never contains student IDs or arbitrary metadata", () => {
  const value = publicProject({kind:"APP",student_id:"private",members:[{name:"Lê An",student_id:"SV11",email:"private"}]});
  assert.deepEqual(value,{kind:"APP",teammates:["Lê An"],url:null});
  assert.equal(authorCredit({studentName:"Minh",project:value}),"Minh +1");
  assert.equal(projectLabel(value.kind),"App");
  assert.equal(publicProject(null),null);
  assert.equal(publicProject({kind:"GAME"}),null);
});
test("only valid product links are published",()=>{
  for (const url of [null, "", "javascript:alert(1)", "data:text/html,x", "https://user@example.org", "//example.org"])
    assert.equal(publicProject({kind:"WEBSITE",url}).url,null);
  assert.equal(publicProject({kind:"WEBSITE",url:"https://example.org/"}).url,"https://example.org/");
});
test("all project screenshots share one live ranking position and one finalized result",()=>{
  const app={id:"a",project:publicProject({kind:"APP"}),images:[{}, {}, {}],isRealDbRecord:true,eventId:"e",votesCount:11};
  const site={...app,id:"w",project:publicProject({kind:"WEBSITE"}),votesCount:8};
  const pool=[app,site,{...app,id:"another",eventId:"other"}];
  assert.deepEqual(rankedEntries(pool,"e").map(r=>[r.artwork.id,r.votes]),[["a",11],["w",8]]);
  const fixed=[{id:"w",votes:6},{id:"a",votes:4}];
  assert.deepEqual(rankedEntries(pool,"e",undefined,fixed).map(r=>[r.artwork.project.kind,r.votes]),[["WEBSITE",6],["APP",4]]);
  assert.ok(buildArtworkQrUrl("demo-qr").endsWith("/q/demo-qr"));
});
