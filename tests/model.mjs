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
		diff: [3, -4],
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
