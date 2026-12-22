import test from "node:test";
import assert from "node:assert/strict";
import { make, project } from "../src/model.ts";
import { packaging } from "../src/mounts.ts";
import { validate } from "../src/checks.ts";
import { platforms } from "../src/directory.ts";
import { propose, materialize } from "../src/design.ts";
function fixture(extra = {}) {
	const bay = { width: 45, length: 24, height: 14, gap: 1, ...extra };
	return {
		version: 1,
		n: 4,
		name: "Synthetic",
		parts: [
			make("Frame", "Test frame", { spec: { bay } }),
			...Array.from({ length: 3 }, (_, i) =>
				make("Load", "Module " + i, {
					spec: { width: 21, length: 22, height: 12 },
				}),
			),
		],
	};
}
test("finite usable space rejects overflow, including height and clearance", () => {
	const p = fixture(),
		b = packaging(p);
	assert.equal(b.placed.size, 2);
	assert.equal(b.unplaced.size, 1);
	assert.equal(packaging(fixture({ height: 13 })).placed.size, 0);
	assert.equal(packaging(fixture({ gap: 2 })).placed.size, 0);
	assert.ok(
		validate(fixture({ height: 13 })).some(
			(f) => f.rule === "Mechanical.bay" && f.status === "Fail",
		),
	);
	assert.deepEqual(packaging(project.parse(JSON.parse(JSON.stringify(p)))), b);
});
test("manual placement is preserved and conflicting positions stay unplaced", () => {
	const p = fixture();
	p.parts[1].x = p.parts[2].x = 11;
	const b = packaging(p);
	assert.equal(b.placed.get(p.parts[1].id).x, 11);
	assert.match(b.unplaced.get(p.parts[2].id), /conflicts/);
	assert.equal(p.parts[2].x, 11);
});
test("missing dimensions cannot produce a verified fit and a pack can be moved inside", () => {
	const p = fixture();
	p.parts[1].spec = undefined;
	const battery = make("Battery", "Test pack", {
		spec: { width: 45, length: 55, height: 16 },
	});
	p.parts.push(battery);
	assert.ok(packaging(p).external.has(battery.id));
	p.parts[0].spec.bay.internalBattery = true;
	assert.ok(packaging(p).unplaced.has(battery.id));
	assert.ok(
		!validate(p).some(
			(f) =>
				f.rule === "Mechanical.bay" &&
				f.ids.includes(p.parts[1].id) &&
				f.status === "Pass",
		),
	);
});
test("all platform proposals respect bay bounds and separate footprints", () => {
	for (const [type, n] of Object.entries(platforms)) {
		const p = materialize(
			propose("mapping with telemetry and lidar", type, n),
			type,
			n,
			"mapping",
		);
		const { placed, unplaced, external, bounds, gap } = packaging(p);
		assert.equal(
			placed.size + unplaced.size + external.size,
			p.parts.length - 1,
			type,
		);
		for (const [id, r] of placed) {
			assert.ok(
				Math.abs(r.x) * 2 + r.width + 2 * gap <= bounds.width + 1e-6,
				type,
			);
			assert.ok(
				Math.abs(r.y) * 2 + r.length + 2 * gap <= bounds.length + 1e-6,
				type,
			);
			assert.ok(
				Math.abs(r.h) * 2 + r.height + 2 * gap <= bounds.height + 1e-6,
				type,
			);
			for (const [other, s] of placed)
				if (id !== other)
					assert.ok(
						Math.abs(r.x - s.x) >= (r.width + s.width) / 2 + gap - 1e-6 ||
							Math.abs(r.y - s.y) >= (r.length + s.length) / 2 + gap - 1e-6 ||
							Math.abs(r.h - s.h) >= (r.height + s.height) / 2 + gap - 1e-6,
						type,
					);
		}
		if (type === "Fixed wing") assert.equal(packaging(p).outside.size, 4);
	}
});
