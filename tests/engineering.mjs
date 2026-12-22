import test from "node:test";
import assert from "node:assert/strict";
import { project, make, analyze, demo } from "../src/model.ts";
import {
	flight,
	units,
	wire,
	converter,
	interpolate,
	endurance,
} from "../src/physics.ts";
import { duplicate, disconnect, migrate } from "../src/projects.ts";
import { distribution, rail, validate } from "../src/checks.ts";
import { table, csv, residual, reportText } from "../src/report.ts";
const close = (a, b) =>
	assert.ok(typeof a === "number" && Math.abs(a - b) < 1e-8, `${a} != ${b}`);
const pair = (m, x) => ({
	version: 1,
	n: 4,
	name: "Synthetic",
	parts: [
		make("Frame", "A", { mass: 1000, x: m === 1000 ? -100 : 0 }),
		make("Frame", "B", { mass: m, x }),
	],
});
const p = demo(4);
p.options = {
	gravity: 9.81,
	density: 1.225,
	speed: 10,
	dragArea: 0.1,
	length: 1,
	viscosity: 0.00001,
};
p.parts.forEach((v) => {
	v.mass = 2000 / p.parts.length;
	if (v.kind === "Propeller") {
		v.diameter = 200;
		v.spec = { rpm: 600 };
	}
});
test("A weight", () => close(flight(p).weight, 19.62));
test("B hover", () => close(flight(p).hover, 4.905));
test("C symmetric CG", () => close(analyze(pair(1000, 100)).cg[0], 0));
test("D unequal CG", () => close(analyze(pair(3000, 200)).cg[0], 150));
const source = make("Battery", "Synthetic pack", {
	volts: 22.2,
	ah: 5,
	amps: 3,
	spec: { cells: 6, cellFull: 4.2 },
});
const bus = {
	...p,
	parts: [
		source,
		...[1, 3].map((amps) =>
			make("Camera", "Synthetic load", { from: source.id, amps, max: 20 }),
		),
	],
};
test("E energy", () => close(flight(bus).energy, 111));
test("F duration", () => close(endurance(100, 200), 30));
test("G full charge exceeds limit", () => {
	const q = structuredClone(bus);
	q.parts[0].volts = 19;
	close(distribution(q)[0].full, 25.2);
	assert.ok(
		validate(q).some(
			(r) => r.rule === "Electrical.voltage" && r.status === "Fail",
		),
	);
});
test("H overload", () => {
	const r = distribution(bus)[0];
	assert.equal(r.known, 4);
	assert.ok(r.over);
	assert.equal(rail([1, null], 3).margin, null);
});
test("I conversion", () =>
	assert.deepEqual(converter(20, 0.8, 10), { power: 25, amps: 2.5, loss: 5 }));
const samples = [
	[20, 200],
	[10, 100],
];
test("J interpolate", () => assert.equal(interpolate(samples, 15).value, 150));
test("K range", () => {
	assert.equal(interpolate(samples, 25).status, "Out of range");
	assert.equal(interpolate([...samples, ...samples], 15).value, null);
});
test("L missing mass", () => assert.equal(analyze(bus).mass, null));
test("M drag", () => {
	close(flight(p).drag, 6.125);
	close(flight(p).dragPower, 61.25);
});
test("N wire", () => assert.deepEqual(wire(0.05, 4), { drop: 0.2, loss: 0.8 }));
test("O zero power", () => assert.equal(endurance(100, 0), null));
test("disk, tip and Reynolds", () => {
	const f = flight(p);
	close(f.area, Math.PI * 0.04);
	close(f.loading, 19.62 / (Math.PI * 0.04));
	close(f.vi, Math.sqrt(19.62 / (0.098 * Math.PI)));
	close(f.ideal, 19.62 * f.vi);
	close(f.re, 1225000);
	close(f.tip, 2 * Math.PI);
	assert.equal(units.gf, 0.00980665);
	assert.equal(converter(20, 0, 10), null);
});
test("typed connections, duplicate, remove, migrate and round trip", () => {
	const a = make("Controller", "A", {
			terminals: [{ id: "TX", direction: "output", type: "uart", logic: 3.3 }],
		}),
		b = make("Load", "B", {
			terminals: [{ id: "RX", direction: "input", type: "uart", logic: 5 }],
		});
	const q = migrate({
		...bus,
		parts: [a, b],
		connections: [
			{
				id: crypto.randomUUID(),
				a: a.id,
				b: b.id,
				out: "TX",
				input: "RX",
				mapping: "",
				notes: "",
				label: "Bench",
			},
		],
	});
	assert.equal(q.schemaVersion, 2);
	assert.ok(
		validate(q).some(
			(r) => r.rule === "Electrical.logic" && r.status === "Fail",
		),
	);
	const copy = duplicate(q);
	assert.notEqual(copy.parts[0].id, a.id);
	assert.equal(copy.connections[0].a, copy.parts[0].id);
	assert.equal(project.parse(disconnect(q, a)).connections.length, 0);
	assert.deepEqual(migrate(JSON.parse(JSON.stringify(q))), q);
	assert.equal(table(q)[1][3], "uart Bench");
	assert.match(reportText(q), /Bench/);
	b.terminals[0].type = "can";
	assert.throws(() => migrate({ ...q, parts: [a, b] }));
});
test("placement, clearance and incomplete geometry", () => {
	const q = structuredClone(p);
	const prop = q.parts.filter((v) => v.kind === "Propeller");
	prop[0].x = prop[1].x;
	prop[0].y = prop[1].y;
	assert.equal(flight(q).area, null);
	assert.ok(
		validate(q).some(
			(r) => r.rule === "Mechanical.clearance" && r.status === "Fail",
		),
	);
	const box = pair(1000, 100);
	box.parts.forEach((v) => (v.spec = { length: 20, width: 300, height: 20 }));
	assert.ok(
		validate(box).some(
			(r) => r.rule === "Mechanical.envelope" && r.status === "Warning",
		),
	);
});
test("numeric guards and exports", () => {
	assert.equal(endurance(1, Infinity), null);
	assert.equal(wire(-1, 4), null);
	assert.equal(residual(0, 4).ape, null);
	assert.equal(residual(4, 3).ape, 25);
	assert.ok(csv([["=cmd"]]).includes("'="));
});

import { previewCatalog, asCustom } from "../src/catalogIO.ts";
import { sensitivity } from "../src/physics.ts";
import { difference, bom, breakdown } from "../src/report.ts";
test("catalog preview rejects conflicts and malformed records", () => {
	const preview = previewCatalog(
		"name,kind,mass_g,volts,amps\nExample,Camera,15,,1\nExample,Camera,15,,1\nOther,Motor,-4,,",
		true,
		[],
	);
	assert.equal(preview.accepted.length, 1);
	assert.equal(preview.errors.length, 2);
	const v = asCustom(preview.accepted[0]);
	assert.equal(v.origin, "User");
	assert.equal(
		previewCatalog(JSON.stringify([v]), false, []).accepted.length,
		1,
	);
	assert.throws(() => previewCatalog("bad", true, []));
	assert.throws(() => previewCatalog("{}", false, []));
});
test("project comparisons, known and missing contributions", () => {
	const q = disconnect(bus, source);
	assert.match(difference(bus, q), /removed 1/);
	assert.equal(bom(bus).length, 3);
	assert.equal(breakdown(bus).find(([k]) => k === "Camera")[1].unknown, 2);
	assert.ok(q.parts.every((v) => !v.from));
	assert.equal(flight(q).energy, null);
	assert.equal(reportText(bus).includes("NaN"), false);
});
test("sweeps preserve project state, direct and dry air inputs", () => {
	const before = JSON.stringify(p);
	close(sensitivity(p, "payload", 2, "kg").at(-1).y, 4);
	close(sensitivity(p, "density", 1, "rho").at(-1).y, 1);
	assert.equal(JSON.stringify(p), before);
	close(
		flight({ ...p, options: { temperature: 26.85, pressure: 86115 } }).rho,
		1,
	);
	assert.equal(interpolate([], 5).value, null);
	assert.equal(
		interpolate(
			[
				[2, 1],
				[3, Infinity],
			],
			2,
		).value,
		null,
	);
	assert.equal(endurance(0, 50), null);
});
test("regulator, typed port constraints and power cycles", () => {
	const pin = { type: "power", direction: "bidirectional", id: "DC" };
	const battery = make("Battery", "Pack", {
		volts: 10,
		amps: 4,
		terminals: [pin],
	});
	const reg = make("Load", "Regulator", {
		role: "Regulator",
		spec: { output: 5, limit: 5, efficiency: 0.8 },
		terminals: [pin],
	});
	const load = make("Camera", "Sensor", {
		min: 4,
		max: 6,
		amps: 4,
		terminals: [
			pin,
			{ id: "GND", direction: "passive", type: "ground", required: true },
			{ id: "bus", direction: "bidirectional", type: "can" },
		],
	});
	const edge = (a, b) => ({
		id: crypto.randomUUID(),
		a: a.id,
		b: b.id,
		out: "DC",
		input: "DC",
		mapping: "",
		label: "DC",
		notes: "",
		resistance: 0.05,
		current: 4,
	});
	const q = migrate({
		...bus,
		parts: [battery, reg, load],
		connections: [edge(battery, reg), edge(reg, load)],
	});
	close(distribution(q)[0].known, 2.5);
	const results = validate(q);
	for (const rule of [
		"Electrical.required",
		"Electrical.can",
		"Electrical.wire",
	])
		assert.ok(results.some((r) => r.rule === rule));
	assert.throws(() =>
		migrate({ ...q, connections: [...q.connections, edge(load, battery)] }),
	);
	assert.throws(() =>
		migrate({ ...q, connections: [...q.connections, edge(reg, load)] }),
	);
	const multiple = {
		...q,
		connections: [...q.connections, edge(battery, load)],
	};
	assert.ok(validate(multiple).some((r) => r.rule === "Electrical.multiple"));
	assert.equal(distribution(multiple)[0].watts, null);
});

import { empirical, pointValues } from "../src/bench.ts";
import { dataset } from "../src/dataset.ts";
test("synthetic propulsion points require exact model and voltage", () => {
	const d = dataset.parse({
		motor: p.parts.find((v) => v.kind === "Motor").name,
		propeller: p.parts.find((v) => v.kind === "Propeller").name,
		voltageV: p.parts.find((v) => v.kind === "Battery").volts,
		source: "Synthetic fixture",
		conditions: "Numerical only",
		points: [
			{ thrustN: 1, electricalPowerW: 10 },
			{ thrustN: 10, electricalPowerW: 100 },
		],
	});
	close(empirical(p, d).watts, 196.2);
	assert.equal(empirical(p, { ...d, propeller: "Other" }).watts, null);
	assert.equal(empirical(p, { ...d, voltageV: 1 }).watts, null);
	const t = pointValues({
		thrustN: 2,
		electricalPowerW: 20,
		rpm: 60,
		torqueNm: 1,
	});
	close(t.efficiency, 0.1);
	close(t.shaft, 2 * Math.PI);
	close(t.motorEfficiency, Math.PI / 10);
	assert.throws(() =>
		dataset.parse({ ...d, points: [d.points[0], d.points[0]] }),
	);
});

test("mechanical tolerances, missing placement, rotated geometry", () => {
	const q = structuredClone(p);
	const frame = q.parts.find((v) => v.kind === "Frame");
	frame.spec = { mount: 20, hole: 2, length: 200, width: 200, height: 10 };
	const motor = q.parts.find((v) => v.kind === "Motor");
	motor.spec = {
		mount: 20.0001,
		hole: 3,
		length: 10,
		width: 10,
		height: 10,
		shaft: 3,
	};
	const matching = q.parts.find(
		(v) => v.kind === "Propeller" && v.x === motor.x && v.y === motor.y,
	);
	matching.spec = { bore: 3 };
	motor.rotation = [0, 0, 20];
	const rows = validate(q);
	for (const [key, status] of [
		["mount", "Pass"],
		["shaft", "Pass"],
		["hole", "Fail"],
		["envelope", "Data missing"],
	])
		assert.ok(
			rows.some((r) => r.rule === "Mechanical." + key && r.status === status),
		);
	motor.x = undefined;
	assert.throws(() => project.parse(q));
});
test("invalid direction and port references are rejected", () => {
	const t = { type: "power", direction: "input", id: "in" };
	const a = make("Battery", "A", { terminals: [t] }),
		b = make("Load", "B", { terminals: [t] });
	const e = {
		id: crypto.randomUUID(),
		a: a.id,
		b: b.id,
		out: "in",
		input: "in",
		label: "",
		mapping: "",
		notes: "",
	};
	const q = { ...bus, parts: [a, b], connections: [e] };
	assert.throws(() => project.parse(q));
	a.terminals = [{ ...t, direction: "output" }];
	b.terminals = [{ ...t, direction: "output" }];
	assert.throws(() => project.parse(q));
	b.terminals = [{ ...t, id: "other" }];
	assert.throws(() => project.parse(q));
});
test("dataset must match ESC, rotor count and exact motor", () => {
	const data = {
		motor: p.parts.find((v) => v.kind === "Motor").name,
		propeller: p.parts.find((v) => v.kind === "Propeller").name,
		voltageV: p.parts.find((v) => v.kind === "Battery").volts,
		points: [
			{ thrustN: 5, electricalPowerW: 10 },
			{ thrustN: 7, electricalPowerW: 20 },
		],
	};
	assert.equal(empirical(p, data).status, "Out of range");
	assert.equal(empirical(p, { ...data, motor: "Different KV" }).watts, null);
	assert.equal(empirical(p, { ...data, esc: "Other" }).watts, null);
	assert.equal(empirical({ ...p, n: 6 }, data).watts, null);
	const q = structuredClone(p);
	q.parts[0].mass = null;
	assert.equal(empirical(q, data).watts, null);
	assert.equal(pointValues(data.points[0]).motorEfficiency, null);
});
test("disconnected motor affects performance and graph, source changes energy", () => {
	const q = duplicate(p);
	const motor = q.parts.find((v) => v.kind === "Motor");
	const smaller = disconnect(q, motor);
	assert.equal(flight(smaller).hover, null);
	assert.ok(analyze(smaller).mass < analyze(q).mass);
	assert.ok(table(smaller).length < table(q).length);
	const pack = q.parts.find((v) => v.kind === "Battery");
	const next = disconnect(
		q,
		pack,
		make("Battery", "Replacement", { id: pack.id, volts: 15, ah: 2 }),
	);
	assert.equal(flight(next).energy, 30);
	assert.ok(next.parts.every((v) => v.from !== pack.id));
	assert.ok(validate(next).some((v) => v.rule === "Electrical.source"));
});

import {inertia,units as conversion} from '../src/physics.ts'
test('cuboids about CG with a parallel-axis shift',()=>{
const q=pair(1000,100);assert.equal(inertia(q),null)
q.parts.forEach(v=>v.spec={width:100,length:100,height:100})
const [x,y,z]=inertia(q);close(x,1/300);close(y,1/300+.02);close(z,y)
q.parts[0].rotation=[90,0,0];assert.equal(inertia(q),null)
assert.equal(inertia(bus),null)
})
test('unit scale benchmarks',()=>{
for(const [unit,n,value] of [['kg',2,2],['g',1000,1],['lb',2,.90718474],['N',10,10],['gf',1000,9.80665],['kgf',2,19.6133],['m',12,12],['mm',200,.2],['in',10,.254],['W',10,10],['kW',2,2000],['Ah',1,1],['mAh',1000,1],['Wh',2,7200],['min',2,120],['rpm',60,Math.PI*2],['V',5,5],['A',5,5],['m/s',7,7]])close(conversion[unit]*n,value)
})
