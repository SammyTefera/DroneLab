import assert from "node:assert/strict";
import test from "node:test";
import { materialize, propose } from "../src/design.ts";
import { roleOf } from "../src/directory.ts";
import { mounts } from "../src/mounts.ts";

function build(text, type = "Quadcopter", n = 4) {
	return materialize(propose(text, type, n), type, n, text).parts;
}
test("individual ESCs stay on the arm of the wired motor, independent of array order", () => {
	const parts = build("inspection drone").reverse();
	const before = JSON.stringify(parts);
	const a = mounts(parts, "Quadcopter");
	assert.equal(a.pads.size, 4);
	for (const motor of parts.filter((v) => v.kind === "Motor")) {
		const pad = a.pads.get(motor.from);
		assert.ok(Math.abs(pad.x - motor.x * 0.65) < 1e-8);
		assert.ok(Math.abs(pad.y - motor.y * 0.65) < 1e-8);
		const lead = a.cables.find((v) => v.edge.to.id === motor.id);
		assert.equal(lead.path.length, 2);
		assert.equal(lead.tracks.length, 3);
		for (const point of lead.tracks.flat()) {
			const cross =
				Math.abs(motor.x * point.y - motor.y * point.x) /
				Math.hypot(motor.x, motor.y);
			assert.ok(cross <= 5.001);
			assert.ok(Math.hypot(motor.x - point.x, motor.y - point.y) > 20);
		}
	}
	assert.equal(JSON.stringify(parts), before);
});
test("shared ESC sits on the deck with independent runs down four spars", () => {
	const parts = build("5 inch FPV racing", "FPV quad");
	const esc = parts.find((v) => roleOf(v) === "ESC");
	assert.equal(esc.x, 0);
	assert.equal(esc.y, 0);
	const a = mounts(parts, "FPV quad");
	assert.ok(a.deck.has(esc.id));
	assert.equal(a.pads.size, 0);
	assert.equal(
		a.cables.filter((v) => v.phase && v.edge.from.id === esc.id).length,
		4,
	);
});
test("VTOL lift cables turn along the wing spar; missing frames or deleted links cannot imply a mounted harness", () => {
	const parts = build("quadplane", "Quadplane VTOL", 5);
	const a = mounts(parts, "Quadplane VTOL");
	const motor = parts.find((v) => v.kind === "Motor");
	const arm = a.arms.get(motor.id);
	assert.equal(arm[1].x, motor.x);
	assert.equal(arm[1].y, 0);
	assert.equal(a.pads.get(motor.from).x, motor.x);
	assert.equal(
		mounts(
			parts.filter((v) => v.kind !== "Frame"),
			"Quadplane VTOL",
		).cables.length,
		0,
	);
	motor.from = null;
	const changed = mounts(parts, "Quadplane VTOL");
	assert.ok(!changed.cables.some((v) => v.edge.to.id === motor.id));
});
