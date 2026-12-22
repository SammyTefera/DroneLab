import { expect, it } from "vitest";
import { severity, validate } from "../src/checks";
import { infer, inventory, materialize, propose } from "../src/design";
import { platforms, roleOf } from "../src/directory";
import { assessment, costs } from "../src/limitRules";
import { make, project } from "../src/model";
import { experimental, flight, reason } from "../src/physics";
import { bom, summary } from "../src/report";

const idea =
	"5 inch freestyle FPV quad for cinematic video, fly ~6 minutes and be crash-resistant on a student budget.";
function build(text: string) {
	const type = infer(text),
		n = platforms[type];
	return materialize(propose(text, type, n), type, n, text);
}
it("prompt to catalog, physics, requirements and JSON round trip", () => {
	const p = build(idea),
		f = flight(p);
	expect(
		p.parts.every((v) =>
			inventory.some(
				(x) => x.name === v.name && x.mass === v.mass && v.origin !== "Concept",
			),
		),
	).toBe(true);
	expect(p.parts.filter((v) => v.kind === "Motor")).toHaveLength(4);
	expect(
		p.parts
			.filter((v) => v.kind === "Motor")
			.every((m) => p.parts.find((x) => x.id === m.from)?.role === "ESC"),
	).toBe(true);
	expect(p.parts.filter((v) => v.kind === "Camera")).toHaveLength(1);
	expect(
		p.parts.some((v) => /gimbal|stabilized|minutes|budget/i.test(v.name)),
	).toBe(false);
	expect(p.parts.find((v) => v.kind === "Battery")?.spec?.height).toBe(40);
	expect(p.requirements).toContainEqual({
		metric: "duration",
		value: 6,
		op: "gte",
	});
	expect(p.designNotes?.join(" ")).toMatch(/budget/i);
	expect(p.designNotes?.join(" ")).toMatch(/crash/i);
	expect(f.kg).toBeCloseTo(0.6512, 6);
	expect(f.weight).toBeCloseTo(6.38609);
	expect(f.hover).toBeCloseTo(1.59652);
	expect(f.rho).toBe(1.225);
	expect(f.area).toBeCloseTo(0.05271785, 6);
	expect(f.loading).toBeCloseTo(121.13717);
	expect(reason(p, "ratio", f)).toContain("thrust");
	expect(reason(p, "minutes", f)).toContain("average input power");
	expect(flight(project.parse(JSON.parse(JSON.stringify(p))))).toEqual(f);
	expect(bom(p).find((r) => r.v.kind === "Motor")?.total).toBeCloseTo(135.2);
});
it("separates budget, range and payload from components", () => {
	const p = build("FPV quad with 2 km range, 300 g payload on a $500 budget");
	expect(p.requirements).toEqual(
		expect.arrayContaining([
			{ metric: "cost", op: "lte", value: 500 },
			{ metric: "range", op: "gte", value: 2000 },
			{ metric: "payload", op: "gte", value: 300 },
		]),
	);
	expect(
		p.parts.some((v) => /budget|payload|enclosure|range,/i.test(v.name)),
	).toBe(false);
	expect(
		project.safeParse({
			...p,
			requirements: [{ metric: "cost", op: "lte", value: -1 }],
		}).success,
	).toBe(false);
});
it("separates missing prices, currency and hard budget ceilings", () => {
	const p = build("5 inch FPV quad under $150");
	const l = p.requirements?.[0];
	expect(costs(p).total).toBe(138.74);
	expect(assessment(p, l, null).message).toContain("Incomplete");
	expect(summary(p)).toBe("Subtotal USD 138.74");
	expect(assessment(p, { ...l, value: 50 }, null).message).toContain("Over");
	const full = project.parse({
		...p,
		parts: p.parts.map((v) => ({ ...v, price: 5.01, currency: "USD" })),
	});
	expect(assessment(full, l, null).message).toContain("Meets");
	expect(costs(full).total).toBe(80.16);
	expect(bom(full).find((r) => r.qty === 4)?.cost).toBe(20.04);
	full.parts[0].currency = "EUR";
	expect(costs(full).missing).toBe(1);
	for (const fields of [
		{ price: 20 },
		{ price: -1, currency: "USD" },
		{ price: 1, currency: "BAD" },
	])
		expect(() =>
			project.parse({
				...p,
				parts: [make("Load", "Example", fields as never)],
			}),
		).toThrow();
});
it("ranks electrical conflicts before missing input data", () => {
	const battery = make("Battery", "Source", {
		volts: 22.2,
		spec: { cells: 6, cellFull: 4.2 },
	});
	const load = make("Camera", "Load", { max: 20, from: battery.id });
	const rows = validate({
		version: 1,
		n: 4,
		name: "Synthetic",
		parts: [battery, load],
	});
	expect(rows[0].severity).toBe("error");
	expect(
		rows.some((x) => x.rule.startsWith("Electrical") && x.severity === "error"),
	).toBe(true);
	expect(rows.some((x) => x.severity === "data-missing")).toBe(true);
	expect(rows.every((x) => severity.safeParse(x.severity).success)).toBe(true);
	expect(severity.safeParse("Unknown").success).toBe(false);
});
it("selects payloads by airframe", () => {
	const heavy = build("cinematic heavy lift hexacopter");
	expect(heavy.parts.some((v) => /gimbal/i.test(v.name))).toBe(true);
	const wing = build("mapping fixed wing");
	expect(wing.parts.filter((v) => v.kind === "Camera")).toHaveLength(1);
	expect(wing.parts.some((v) => /gimbal/i.test(v.name))).toBe(false);
	expect(experimental(wing.airframe ?? "")).toBe(true);
	expect(reason(wing, "hover", flight(wing))).toMatch(/Unsupported/);
});
it("respects nonstandard FPV pack and ESC constraints", () => {
	const p = build("5 inch FPV quad 4S 1800mAh 47A ESC");
	expect(p.parts.find((v) => v.kind === "Battery")?.ah).toBe(1.8);
	expect(p.parts.find((v) => roleOf(v) === "ESC")?.name).toContain("47A");
	expect(flight(p).kg).toBeNull();
});

it("resolves a 4S pack and motor from local directory facts", () => {
	const p = build("4S FPV");
	const battery = p.parts.find((v) => v.kind === "Battery");
	expect(battery?.mass).toBe(98);
	expect(battery?.spec?.cells).toBe(4);
	expect(p.parts.find((v) => v.kind === "Motor")?.mass).toBe(13.1);
	expect(project.parse(JSON.parse(JSON.stringify(p))).parts).toHaveLength(
		p.parts.length,
	);
});

it("uses static motor thrust when present and keeps atmosphere overrides independent", () => {
	const p = build(idea);
	const synthetic = {
		...p,
		parts: p.parts.map((v) => ({
			...v,
			origin: "User" as const,
			mass: 100,
			thrust: v.kind === "Motor" ? 800 : null,
		})),
	};
	expect(flight(synthetic).ratio).toBeCloseTo(2);
	expect(flight({ ...p, options: { density: 1.05 } }).rho).toBe(1.05);
	expect(flight({ ...p, options: { temperature: 21 } }).rho).toBeNull();
	expect(
		flight({ ...p, options: { power: 200, usable: 0.8 } }).minutes,
	).toBeCloseTo(7.4592);
	expect(
		flight({ ...p, parts: p.parts.filter((x) => x.kind !== "Camera") }).kg,
	).toBeNull();
});
it("maps explicit controller and current without overriding catalog facts", () => {
	const p = build("5 inch FPV with Pixhawk 6C Aluminum and 50A ESC");
	const fc = p.parts.find((v) => v.kind === "Controller");
	expect(fc?.mass).toBe(59.3);
	expect(fc?.spec?.length).toBe(84.8);
	expect(p.parts.find((v) => roleOf(v) === "ESC")?.mass).toBe(13.8);
	expect(p.parts.filter((v) => v.kind === "Camera")).toHaveLength(1);
});
