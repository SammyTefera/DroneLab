import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, analyze, project } from "../src/model.ts";
test("budget and geometry", () => {
	let a = analyze(demo());
	assert.equal(a.mass, 1556);
	assert.equal(a.watts, 307.84000000000003);
	assert.ok(Math.abs(a.gap - 49.2) < 0.001);
	assert.equal(a.cg[0], 0);
	assert.equal(a.issues.length, 0);
});
test("overloads", () => {
	let p = demo();
	Object.assign(p.parts[1], { volts: 30, amps: 1 });
	let a = analyze(p);
	assert.ok(a.issues.some((i) => i.includes("overload")));
	assert.ok(a.issues.some((i) => i.includes("voltage")));
});
test("unknowns propagate", () => {
	let p = demo();
	p.parts[0].mass = null;
	p.parts[2].from = null;
	let a = analyze(p);
	assert.equal(a.cg, null);
	assert.equal(a.minutes, null);
});
test("bounded import", () => {
	let p = demo();
	for (const bad of [
		{ version: 2 },
		{ extra: 1 },
		{ parts: [...p.parts, ...p.parts] },
		{ parts: [p.parts[2]] },
		{ parts: Array(129).fill(p.parts[0]) },
	])
		assert.throws(() => project.parse({ ...p, ...bad }));
});
test("overlap", () => {
	let p = demo();
	p.parts[5].diameter = 500;
	assert.ok(analyze(p).gap < 0);
});
import { errors, readCSV, catalog } from "../src/model.ts";
test("CSV validation and residuals", () => {
	const data = readCSV("predicted_W,measured_W\n3,0\n1,5");
	assert.deepEqual(errors(data), {
		diff: [-3, 4],
		mae: 3.5,
		rmse: Math.sqrt(12.5),
		max: 4,
	});
	for (const invalid of [
		"",
		"x,y\n2,1",
		"predicted_W,measured_W\n1,=2",
		"predicted_W,measured_W\n" + "1,2\n".repeat(501),
	])
		assert.throws(() => readCSV(invalid));
});
test("manufacturer ratings cannot be altered on import", () => {
	const p = demo();
	p.parts.push(catalog[0]);
	project.parse(p);
	p.parts[p.parts.length - 1] = { ...catalog[0], max: 24 };
	assert.throws(() => project.parse(p));
});

import {kits,suggest} from "../src/kits.ts";
import {buildKit,stockKit} from "../src/model.ts";
test("idea matching distinguishes uses and rejects unsupported requirements",()=>{
 for(const [text,id] of [
 ["Indoor FPV racing","Racing"],["FPV freestyle tricks","Freestyle"],
 ["travel video footage","photo"],["python classroom drone","learn"],
 ["computer vision","vision"],["obstacle avoidance","range"],
 ["light painting","light"],["75mm FPV","Air75"]
 ]) assert.equal(suggest(text)[0].id,id);
 for(const text of ["","a drone","delivery camera drone","thermal survey"])assert.deepEqual(suggest(text),[]);
});
test("kit BOMs have unique IDs, published masses and round-trip briefs",()=>{
 for(const kit of kits){
  const p=buildKit(kit,"My idea");
  const copy=project.parse(JSON.parse(JSON.stringify(p)));
  assert.equal(copy.brief,"My idea");
  assert.equal(stockKit(copy).id,kit.id);
  assert.equal(copy.parts.filter(v=>v.kind==="Motor").length,4);
  assert.equal(copy.parts.filter(v=>v.kind==="Propeller").length,4);
  assert.equal(analyze(copy).mass,kit.total);
  if(copy.parts.every(v=>v.mass!==null))assert.ok(Math.abs(copy.parts.reduce((sum,v)=>sum+v.mass,0)-kit.total)<1e-6);
  const batt=copy.parts.find(v=>v.kind==="Battery");
  assert.ok(batt.ah>0);
  batt.ah=999;
  assert.throws(()=>project.parse(copy));
 }
});
test("stock mass is removed when a bundled component is removed",()=>{
 const p=buildKit(suggest("photography")[0],"photos");
 assert.equal(analyze(p).mass,135);
 assert.equal(analyze(p).cg,null);
 p.parts.pop();
 assert.equal(stockKit(p),undefined);
 assert.equal(analyze(p).mass,null);
});
