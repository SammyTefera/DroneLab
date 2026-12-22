import test from "node:test";
import assert from "node:assert/strict";
import {propose,infer,materialize} from "../src/design.ts";
import {platforms} from "../src/directory.ts";
import {meets,rank,valueFor} from "../src/limitRules.ts";
import {project,make} from "../src/model.ts";

function build(text){
 const type=infer(text),n=platforms[type];
 return materialize(propose(text,type,n),type,n,text);
}

test("matched hardware survives project creation and JSON reload",()=>{
 for(const [prompt,mah,kv] of [
 ["FPV racing",1400,1800],["indoor FPV racing",300,27000],
 ["cinewhoop",550,7200],["4S FPV",850,4600],["long range FPV",3300,1250],
 ["inspection drone",5000,920],["X650 for mapping",10000,330],
 ["mapping hexacopter",10000,380],["fixed wing",1300,null],["underwater ROV",18000,null]
 ]){
 const p=project.parse(JSON.parse(JSON.stringify(build(prompt))));
 const battery=p.parts.find(v=>v.kind==="Battery");
 assert.equal(valueFor(battery,"capacity"),mah,prompt);
 const motors=p.parts.filter(v=>v.kind==="Motor");
 assert.equal(motors.length,p.n);
 for(const m of motors)assert.equal(valueFor(m,"kv"),kv,prompt);
 }
});
test("limits distinguish strict comparisons, uncertain data and exact matches",()=>{
 const p=build("inspection drone"),v=p.parts.find(v=>v.kind==="Battery");
 const l={metric:"capacity",op:"gt",value:5000};
 assert.equal(meets(v,l),false);
 for(const op of ["eq","gte","lte"])assert.equal(meets(v,{...l,op}),true);
 assert.equal(meets(v,{...l,op:"lt"}),false);
 assert.equal(meets(make("Battery","No rating"),l),null);
 assert.equal(valueFor(v,"energy"),74);
 const saved=project.parse(JSON.parse(JSON.stringify({...p,requirements:[l]})));
 assert.equal(rank(v,saved),2);
 assert.equal(rank(make("Battery","No rating"),saved),1);
 assert.equal(rank(make("Battery","Alternative",{ah:6}),saved),0);
 assert.throws(()=>project.parse({...p,requirements:[{...l,value:-10}]}));
});
test("explicit data overrides sizing, and conflicting packs skip the reference",()=>{
 const p=build("inspection drone 6S 4200mAh 1750 KV");
 assert.equal(p.parts.find(v=>v.kind==="Battery").ah,4.2);
 assert.ok(p.parts.filter(v=>v.kind==="Motor").every(v=>v.spec.kv===1750));
 assert.ok(!p.parts.some(v=>v.name.includes("X500")));
});
