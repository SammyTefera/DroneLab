import {test} from "node:test";
import assert from "node:assert/strict";
import {inventory,propose,materialize,infer} from "../src/design.ts";
import {roleOf,platforms,products} from "../src/directory.ts";
import {paths} from "../src/wires.ts";
import {project,analyze} from "../src/model.ts";

test("directory imports keep supplier names and prevent rating overrides",()=>{
 assert.ok(products.size>800);
 for(const v of inventory){
  project.parse({version:1,n:4,parts:[v],name:"Test"});
  if(v.origin==="Directory"){
   assert.match(products.get(v.name).url,/^https:\/\//);
   assert.throws(()=>project.parse({version:1,n:4,name:"Test",parts:[{...v,mass:99999}]}));
  }
 }
});
test("custom projects survive export for all registered platform families",()=>{
 for(const [type,n] of Object.entries(platforms)){
  const p=materialize(propose("Mapping with lidar and telemetry",type,n),type,n,"Mapping");
  assert.equal(p.parts.filter(v=>v.kind==="Motor").length,n);
  assert.deepEqual(project.parse(JSON.parse(JSON.stringify(p))),p);
  assert.equal(analyze(p).minutes,null);
 }
});
test("named products and independent features compose without a preset",()=>{
 const idea="A twin-engine plane with M9N GPS, weather sensors and thermal imaging";
 const type=infer(idea);
 assert.equal(type,"Twin-engine wing");
 const lines=propose(idea,type,2);
 assert.ok(lines.some(r=>r.part.name==="M9N GPS"));
 assert.ok(lines.some(r=>r.part.name.includes("Thermal")));
 assert.ok(lines.some(r=>r.part.name.includes("humidity")));
 assert.equal(lines.find(r=>r.part.kind==="Motor").count,2);
});
test("shared diagram graph includes separate data and power edges, rejects cycles and dangling IDs",()=>{
 const p=materialize(propose("Mapping","Hexacopter",6),"Hexacopter",6,"Mapping");
 const graph=paths(p);
 assert.equal(graph.links.filter(e=>e.signal&&roleOf(e.to)==="ESC").length,6);
 assert.equal(graph.links.filter(e=>e.to.kind==="Motor").length,6);
 const pm=p.parts.find(v=>roleOf(v)==="Power module");
 const bus=p.parts.find(v=>v.role==="Distributor");
 pm.from=bus.id;
 assert.throws(()=>project.parse(p));
 pm.from=null;
 project.parse(p);
 bus.signal=crypto.randomUUID();
 assert.throws(()=>project.parse(p));
});

test("published listing metrics preserve older project masses and reject altered snapshots",async()=>{
 const {productFacts}=await import("../src/directory.ts");
 const lidar=inventory.find(v=>v.name==="ST VL53L1X Lidar" && v.origin==="Directory");
 assert.equal(lidar.mass,2.4);
 const snapshot={version:1,n:4,name:"Legacy",parts:[{...lidar,mass:null}]};
 assert.equal(project.parse(snapshot).parts[0].mass,null);
 assert.throws(()=>project.parse({...snapshot,parts:[{...lidar,mass:0.24}]}));
 assert.equal(productFacts({...lidar,origin:"User"}),undefined);
 for(const v of inventory){
  const ref=productFacts(v);
  if(!ref)continue;
  assert.ok(ref.facts.length && ref.facts.every(x=>x.trim() && /\d/.test(x)));
  if(ref.mass){
   assert.equal(v.mass,ref.mass);
   assert.ok(ref.facts.some(x=>/weight/i.test(x)&&Number(x.match(/[\d.]+/)?.[0])===ref.mass));
  }
 }
});
