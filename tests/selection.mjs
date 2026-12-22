import test from "node:test";
import assert from "node:assert/strict";
import { materialize, propose } from "../src/design.ts";
import { kits } from "../src/kits.ts";
import { labelFor, referenceFor, selection } from "../src/selection.ts";

test("inspection targets are applied to the underlying project",()=>{
 const rows=propose("inspection drone","Quadcopter",4);
 assert.match(referenceFor(rows).url,/x500/);
 const project=materialize(rows,"Quadcopter",4,"inspection drone");
 assert.equal(project.parts.find(v=>v.kind==="Battery").ah,5);
 assert.equal(project.parts.filter(v=>v.spec?.kv===920).length,4);
 assert.ok(rows.every(({part})=>selection(part)));
});
test("prompt constraints take precedence over reference packs",()=>{
 const idea="6S 4200mAh quad with 1750 KV motors";
 const rows=propose(idea,"Quadcopter",4);
 assert.equal(referenceFor(rows),undefined);
 assert.ok(rows.some(r=>selection(r.part,idea).includes("1750 KV")));
});

test("stock kits have selection notes and compact labels",()=>{
 for(const kit of kits)for(const item of kit.items){
 assert.ok(selection(item));
 assert.doesNotMatch(labelFor(item.name),/\d\s*(mm|g)\b/);
 }
 assert.equal(labelFor("5.8G antenna"),"5.8G antenna");
});
