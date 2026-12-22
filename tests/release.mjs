import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, project } from "../src/model.ts";
import { flight } from "../src/physics.ts";
import { exampleProject, examples, massReference } from "../src/release.ts";

test("each launch preset opens a separate build with the displayed rotor count", () => {
	for (const [, prompt] of examples) {
		const a = project.parse(exampleProject(prompt)),
			b = exampleProject(prompt);
		assert.ok(a.parts.length > 0);
		assert.equal(a.parts.filter((v) => v.kind === "Motor").length, a.n);
		assert.ok(!b.parts.some((v) => a.parts.some((c) => c.id === v.id)));
	}
});
test("XL5 listing comparison is confined to the source configuration", () => {
	const p = exampleProject(examples[0][1]);
	const r = massReference(p);
	assert.equal(r.reference, 652);
	assert.ok(Math.abs(r.delta + 0.8) < 1e-6);
	const motors = p.parts.filter((v) => v.kind === "Motor");
	assert.ok(
		Math.abs(
			Math.hypot(motors[0].x - motors[2].x, motors[0].y - motors[2].y) - 245,
		) < 1e-6,
	);
	assert.ok(Math.abs(flight(p).weight - 0.6512 * 9.80665) < 1e-6);
	assert.equal(massReference({ ...p, parts: p.parts.slice(1) }), null);
	assert.equal(massReference(exampleProject("1200 mAh 5 inch FPV quad")), null);
	assert.equal(analyze(p).mass, r.mass);
});
