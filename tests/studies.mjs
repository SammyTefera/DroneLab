import assert from "node:assert/strict";
import { test } from "node:test";
import { phase, routes, supplies } from "../src/assemblyPlan.ts";
import { parseBrief } from "../src/brief.ts";
import { infer, inventory, materialize, propose } from "../src/design.ts";
import { platforms, roleOf } from "../src/directory.ts";
import { project } from "../src/model.ts";
import { evaluate, optimize, scenario, swapPreview } from "../src/study.ts";

function build(t = "5 inch FPV quad") {
	const type = infer(t),
		n = platforms[type];
	return materialize(propose(t, type, n), type, n, t);
}
test("bounded candidate search preserves roles, constraints and original project", () => {
	const p = build();
	const copy = structuredClone(p);
	const result = optimize(p, inventory);
	assert.deepEqual(p, copy);
	assert.ok(result.count > 1 && result.count <= 4096);
	const x = result.options.find((t) => t.p.parts.some((v) => v.ah === 1.2));
	assert.ok(x);
	assert.ok(Math.abs(evaluate(project.parse(x.p)).f.kg - 0.6232) < 1e-6);
	assert.ok(evaluate(x.p).budget.missing);
	assert.ok(!result.options.some((x) => x.label === "Budget"));
	assert.equal(
		optimize(build("5 inch FPV quad 1400 mAh"), inventory).options.length,
		0,
	);
	const q = build("hexacopter mapping with thermal camera");
	for (const x of optimize(q, inventory).options) {
		assert.ok(
			!x.changes.some((c) => /filter|holder|antenna|accessory|camera/i.test(c)),
		);
		assert.ok(x.result.errors <= evaluate(q).errors);
		assert.ok(x.p.parts.every((v, i) => roleOf(v) === roleOf(q.parts[i])));
	}
});
test("replacement impact and routing follow the same graph", () => {
	const p = build();
	const battery = p.parts.find((v) => v.kind === "Battery");
	const v = inventory.find((v) => v.ah === 1.2 && v.origin === "Reference");
	const { lost, next } = swapPreview(p, battery, v);
	assert.ok(lost.length > 0);
	assert.ok(routes(p).some((r) => r.mm > 0));
	assert.ok(routes(next).every((x) => !lost.some((e) => e.id === x.edge.id)));
	assert.ok(supplies(p).some((s) => s.includes("charger")));
	assert.equal(phase(battery), 2);
	assert.equal(phase(p.parts.find((v) => v.kind === "Propeller")), 4);
	assert.equal(project.parse(next).parts.length, p.parts.length);
});
test("scenario uses explicit assumptions and refuses out-of-range hover evidence", () => {
	const p = build();
	assert.equal(scenario(p, {}).electrical, null);
	p.options = {
		temperature: 20,
		density: 1.2,
		speed: 5,
		dragArea: 0.1,
		usable: 0.8,
		gravity: 10,
	};
	p.scenario = {
		payload: 148.8,
		motorLoss: 4,
		motorR: 3,
		escLoss: 2,
		escR: 4,
		wind: 5,
		arm: 200,
		factor: 2,
		aux: 10,
		packR: 0.05,
	};
	p.dataset = {
		motor: p.parts.find((v) => v.kind === "Motor").name,
		propeller: p.parts.find((v) => v.kind === "Propeller").name,
		source: "Synthetic fixture",
		conditions: "Synthetic",
		voltageV: 22.2,
		points: [
			{ thrustN: 1, electricalPowerW: 10 },
			{ thrustN: 3, electricalPowerW: 30 },
		],
	};
	const copy = project.parse(JSON.parse(JSON.stringify(p)));
	const r = scenario(copy, copy.scenario);
	assert.equal(r.motor, 32);
	assert.equal(r.esc, 28);
	assert.ok(Math.abs(r.drag - 6) < 1e-9);
	assert.ok(Math.abs(r.moment - 0.8) < 1e-9);
	assert.ok(Math.abs(r.input - 90) < 1e-9);
	assert.ok(Math.abs(r.loss - 0.05 * (90 / 22.2) ** 2) < 1e-9);
	assert.ok(Math.abs(r.minutes - 16.576) < 1e-9);
	assert.equal(scenario(p, { payload: 4000, aux: 1 }).minutes, null);
	assert.equal(
		project.safeParse({ ...p, scenario: { payload: -1 } }).success,
		false,
	);
});
test("removable prompt tags track original parsed goals", () => {
	const matches = new Map();
	const { requirements } = parseBrief(
		"FPV with $1,200 budget and 6 minutes",
		matches,
	);
	assert.equal(requirements.length, 2);
	assert.equal(matches.get("duration"), "6 minutes");
	assert.equal(matches.get("cost"), "$1200");
});

import { withQuotes } from "../src/study.ts";

test("saved quotes apply only to matching models without conflicts", () => {
	const p = build();
	const pack = p.parts.find((v) => v.ah);
	const quote = { ...pack, quotedAt: Date.now(), price: 33, currency: "USD" };
	const other = { ...pack, name: "different" };
	const items = withQuotes([pack, other], { ...p, parts: [quote] });
	assert.equal(items[0].price, 33);
	assert.equal(items[1], other);
	assert.equal(
		withQuotes([pack], { ...p, parts: [quote, { ...quote, price: 30 }] })[0],
		pack,
	);
});

import { money, reportText, summary } from "../src/report.ts";

test("reports omit absent metrics without hiding real zero prices", () => {
	const p = build();
	p.parts = p.parts.map((v) => ({
		...v,
		mass: null,
		price: null,
		currency: null,
	}));
	assert.equal(summary(p), "");
	assert.equal(money(0, "USD"), "USD 0.00");
	assert.equal(money(null), "");
	const text = reportText(p);
	assert.doesNotMatch(
		text,
		/Supply component mass|missing mass|price unknown|incomplete mass|\u2014 g|CG mm|Loaded mass/i,
	);
	assert.match(text, /Air density/i);
});
