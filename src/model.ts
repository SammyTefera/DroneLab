import { z } from "zod";
import { parseBrief } from "./brief.ts";
import { directoryMatch, family, roleOf, scheme } from "./directory.ts";
import { type Kit, kits } from "./kits.ts";
import { instance, metadata, validGraph } from "./schema.ts";

const label = z
	.string()
	.trim()
	.min(1)
	.max(80)
	.refine((s) => !Array.from(s).some((ch) => ch.charCodeAt(0) < 32));
const positive = z.number().positive().max(1e6).nullable();
const coord = z.number().min(-10000).max(10000);
export const kinds = [
	"Frame",
	"Motor",
	"Propeller",
	"Battery",
	"Controller",
	"Camera",
	"Load",
] as const;
export const part = z
	.strictObject({
		...instance,
		id: z.uuid(),
		name: label,
		kind: z.enum(kinds),
		mass: positive,
		x: coord,
		y: coord,
		z: coord,
		min: positive,
		max: positive,
		amps: positive,
		volts: positive,
		ah: positive,
		diameter: positive,
		thrust: positive,
		from: z.uuid().nullable(),
		role: label.optional(),
		signal: z.uuid().nullable().optional(),
		origin: z.enum([
			"Synthetic",
			"User",
			"Holybro",
			"Reference",
			"Directory",
			"Concept",
		]),
	})
	.refine((c) => c.price == null || !!c.currency, "Select a price currency")
	.refine((c) => !c.min || !c.max || c.min <= c.max);
export type Part = z.infer<typeof part>;
export function make(
	kind: Part["kind"],
	name: string,
	data: Partial<Part> = {},
): Part {
	return part.parse({
		id: crypto.randomUUID(),
		kind,
		name,
		x: 0,
		y: 0,
		z: 0,
		mass: null,
		min: null,
		max: null,
		amps: null,
		volts: null,
		ah: null,
		diameter: null,
		thrust: null,
		from: null,
		origin: "User",
		...data,
	});
}
export const project = z
	.strictObject({
		...metadata,
		version: z.literal(1),
		brief: z.string().trim().max(2000).optional(),
		name: label,
		data: z
			.strictObject({
				label: z.enum(["Synthetic example", "Imported CSV"]),
				rows: z
					.array(
						z.tuple([z.number().min(0).max(1e6), z.number().min(0).max(1e6)]),
					)
					.min(1)
					.max(500),
			})
			.optional(),
		airframe: label.optional(),
		n: z.number().int().min(0).max(32),
		parts: z.array(part).max(128),
	})
	.refine(
		(p) =>
			validGraph(p) &&
			new Set(p.parts.map((c) => c.id)).size === p.parts.length &&
			p.parts.every(
				(c) =>
					(c.origin !== "Directory" || directoryMatch(c)) &&
					(!c.signal ||
						p.parts.some(
							(s) =>
								s.kind === "Controller" && s.id === c.signal && s.id !== c.id,
						)) &&
					!loop(p.parts, c) &&
					(c.origin !== "Reference" ||
						referenceParts.some((v) => sameRating(v, c))) &&
					(c.origin !== "Holybro" ||
						catalog.some((v) => v.origin === "Holybro" && sameRating(v, c))) &&
					(!c.from ||
						(load(c) &&
							p.parts.some((b) => supplies(b, c) && b.id === c.from))),
			),
	);
export type Project = z.infer<typeof project>;
export function supplies(b: Part, c: Part) {
	if (b.id === c.id || !load(c)) return false;
	if (b.kind === "Battery")
		return (
			c.kind !== "Motor" ||
			c.origin === "Synthetic" ||
			c.origin === "User" ||
			c.origin === "Reference"
		);
	if (roleOf(b) === "ESC") return c.kind === "Motor";
	if (c.kind === "Motor")
		return (
			b.kind === "Controller" &&
			b.origin === "Reference" &&
			b.name.startsWith("Air Brushless FC 5IN1")
		);
	if (b.kind === "Controller")
		return (
			c.kind === "Camera" ||
			(c.kind === "Load" &&
				!["Power module", "Distributor", "ESC"].includes(roleOf(c)))
		);
	return ["Power module", "Distributor", "Regulator"].includes(roleOf(b));
}
function loop(parts: Part[], c: Part) {
	const seen = new Set<string>();
	let node: Part | undefined = c;
	while (node?.from) {
		if (seen.has(node.id)) return true;
		seen.add(node.id);
		const id: string = node.from;
		node = parts.find((v) => v.id === id);
	}
	return false;
}
function sameRating(v: Part, c: Part) {
	return (Object.keys(c) as (keyof Part)[]).every(
		(k) =>
			[
				"id",
				"x",
				"y",
				"z",
				"from",
				"signal",
				...Object.keys(instance),
			].includes(k) || v[k] === c[k],
	);
}
export const referenceParts = Array.from(
	new Map(
		kits.flatMap((k) =>
			k.items.map(
				({ url: _, ...item }) =>
					[
						JSON.stringify(item),
						make(item.kind, item.name, { ...item, origin: "Reference" }),
					] as const,
			),
		),
	).values(),
);

export function buildKit(kit: Kit, brief: string): Project {
	const parts: Part[] = [];
	for (const { url: _, ...item } of kit.items) {
		const rotor = item.kind === "Motor" || item.kind === "Propeller";
		for (let i = 0; i < (rotor ? 4 : 1); i++) {
			const offset = kit.span / Math.sqrt(8);
			parts.push(
				make(item.kind, item.name, {
					...item,
					origin: "Reference",
					x: rotor ? (i === 0 || i === 3 ? offset : -offset) : 0,
					y: rotor
						? i < 2
							? offset
							: -offset
						: item.kind === "Camera"
							? kit.span * 0.15
							: 0,
				}),
			);
		}
	}
	return project.parse({
		version: 1,
		name: kit.name,
		brief,
		...parseBrief(brief),
		n: 4,
		parts,
	});
}
// Stock mass is valid only for the original multiset of components.
const stock = kits.map((kit) => ({ kit, parts: buildKit(kit, "").parts }));
export function stockKit(p: Project) {
	if (
		p.n !== 4 ||
		!p.parts.length ||
		p.parts.some((c) => c.origin !== "Reference")
	)
		return;
	return stock.find((row) => {
		if (row.parts.length !== p.parts.length) return false;
		const remaining = [...row.parts];
		return p.parts.every((c) => {
			const i = remaining.findIndex((v) => sameRating(v, c));
			if (i < 0) return false;
			remaining.splice(i, 1);
			return true;
		});
	})?.kit;
}
export function displayParts(parts: Part[]) {
	const max = Math.max(
		...parts.filter((c) => c.kind === "Motor").map((c) => Math.hypot(c.x, c.y)),
	);
	if (!(max > 0) || max >= 100) return parts;
	const scale = 250 / max;
	return parts.map((c) => ({
		...c,
		x: c.x * scale,
		y: c.y * scale,
		z: c.z * scale,
		diameter: c.diameter ? c.diameter * scale : null,
	}));
}
export const load = (c: Part) =>
	!["Battery", "Frame", "Propeller"].includes(c.kind) &&
	![
		"Mechanical",
		"Harness",
		"Antenna",
		"Ground equipment",
		"Radio spares",
		"Charger",
		"Propulsion hardware",
	].includes(roleOf(c));
export const source = (c: Part) =>
	`https://docs.holybro.com/autopilot/pixhawk-6c${c.name.includes("Mini") ? "-mini" : ""}/technical-specification`;
export const catalog = [
	...["Aluminum", "Plastic", "Mini A Current", "Mini B"].map((s, i) =>
		make("Controller", `Pixhawk 6C ${s}`, {
			terminals:
				i < 2
					? [
							{
								id: "POWER1",
								type: "power",
								direction: "input",
								pins: ["VDD", "VDD", "CURRENT1", "VOLTAGE1", "GND", "GND"],
							},
							{
								id: "TELEM1",
								type: "uart",
								direction: "bidirectional",
								pins: ["VCC", "TX", "RX", "CTS", "RTS", "GND"],
							},
						]
					: undefined,
			mass: [59.3, 34.6, 42.4, 46.8][i],
			max: 6,
			origin: "Holybro",
		}),
	),
	make("Frame", "Carbon X 500", { mass: 410 }),
	make("Motor", "Brushless 3508", {
		mass: 85,
		min: 12,
		max: 25,
		amps: 5,
		thrust: 950,
	}),
	make("Propeller", "Composite 12″", { mass: 18, diameter: 304.8 }),
	make("Battery", "LiPo 4S 6000", { mass: 560, volts: 14.8, ah: 6, amps: 60 }),
	make("Controller", "Flight core F7", {
		mass: 42,
		min: 9,
		max: 24,
		amps: 0.2,
	}),
	make("Camera", "Survey cam", { mass: 132, min: 10, max: 18, amps: 0.6 }),
].map((c) =>
	c.origin === "User" ? { ...c, origin: "Synthetic" as const } : c,
);
export function demo(n: Project["n"] = 4): Project {
	const [frame, motor, prop, battery, fc, cam] = catalog
		.slice(4)
		.map((c) => ({ ...c, id: crypto.randomUUID() }));
	const parts = [
		frame,
		battery,
		{ ...fc, from: battery.id },
		{ ...cam, y: 75, from: battery.id },
	];
	for (let i = 0; i < n; i++) {
		const angle = ((2 * i + 1) * Math.PI) / n;
		const pos = {
			x: Math.round(n * 62.5 * Math.cos(angle)),
			y: Math.round(n * 62.5 * Math.sin(angle)),
		};
		for (const c of [motor, prop])
			parts.push({
				...c,
				...pos,
				id: crypto.randomUUID(),
				from: c === motor ? battery.id : null,
			});
	}
	return project.parse({ version: 1, n, name: "Inspection UAV", parts });
}
export const sum = (a: Part[], key: "mass" | "amps" | "thrust") =>
	a.length && a.every((c) => c[key] != null)
		? a.reduce((s, c) => s + (c[key] ?? 0), 0)
		: null;
export const fmt = (x: number | null) =>
	x === null || !Number.isFinite(x) ? "—" : String(+x.toFixed(2));
export function analyze(p: Project) {
	const multirotor =
		scheme(family(p)) === "rotor" && !family(p).startsWith("Coaxial");
	const indirect = p.parts.some(
		(c) =>
			c.from && p.parts.some((s) => s.id === c.from && s.kind !== "Battery"),
	);
	const kit = stockKit(p);
	const a = p.parts,
		mass = kit?.total ?? sum(a, "mass"),
		motors = a.filter((c) => c.kind === "Motor"),
		props = a.filter((c) => c.kind === "Propeller");
	const issues: string[] = [];
	if (indirect)
		issues.push(
			"Intermediate electronics are present. Direct rail totals exclude downstream loads.",
		);
	if (!multirotor)
		issues.push(
			"This airframe needs a dedicated clearance and propulsion review.",
		);
	const cg =
		mass && a.every((c) => c.mass !== null)
			? (["x", "y", "z"] as const).map(
					(k) => a.reduce((s, c) => s + c[k] * (c.mass ?? 0), 0) / mass,
				)
			: null;
	if (!mass) issues.push("Incomplete mass data");
	if (kit && !cg)
		issues.push(
			"Stock mass includes bundled components. Individual weights and CG are unavailable.",
		);
	const aligned =
		props.length === p.n &&
		motors.length === p.n &&
		props.every(
			(c) => motors.filter((m) => m.x === c.x && m.y === c.y).length === 1,
		) &&
		motors.every((m) => props.some((c) => m.x === c.x && m.y === c.y));
	if (multirotor && !aligned)
		issues.push(
			"Match one motor and propeller per rotor at the same XY position",
		);
	let gap: number | null = null;
	for (const [i, c] of props.entries())
		for (const d of props.slice(i + 1))
			if (c.diameter && d.diameter)
				gap = Math.min(
					gap ?? Infinity,
					Math.hypot(c.x - d.x, c.y - d.y) - (c.diameter + d.diameter) / 2,
				);
	if (multirotor && gap !== null && gap <= 0)
		issues.push("Rotor discs touch or overlap");
	if (props.length !== p.n || props.some((c) => !c.diameter)) {
		gap = null;
		if (multirotor) issues.push("Incomplete rotor geometry");
	}
	const thrust = aligned ? sum(motors, "thrust") : null;
	const ratio = multirotor && mass && thrust ? thrust / mass : null;
	if (multirotor && (!ratio || ratio <= 1))
		issues.push(
			ratio
				? "Static thrust does not exceed weight"
				: "Missing static thrust or loaded mass",
		);
	const loads = a.filter(load);
	if (kit && loads.every((c) => !c.from))
		issues.push(
			"Integrated wiring is outside the direct DC model. Power and runtime are unavailable.",
		);
	else
		for (const c of loads)
			if (!c.from) issues.push(`${c.name} · unconnected input`);
	const rails = a
		.filter((c) => c.kind === "Battery")
		.map((b) => {
			const devices = loads.filter((c) => c.from === b.id),
				amps = sum(devices, "amps");
			for (const c of devices) {
				if (
					b.volts &&
					((c.max && b.volts > c.max) || (c.min && b.volts < c.min))
				)
					issues.push(`${c.name} · nominal voltage outside limits`);
				else if (!b.volts || !c.max || !c.min)
					issues.push(`${c.name} · incomplete voltage data`);
			}
			if (!amps || !b.amps)
				issues.push(`${b.name} · incomplete current budget`);
			else if (amps > b.amps) issues.push(`${b.name} · current overload`);
			const wh = b.volts && b.ah ? b.volts * b.ah : null;
			return {
				b,
				devices,
				amps,
				wh,
				watts: amps && b.volts ? amps * b.volts : null,
				minutes: amps && b.ah ? (48 * b.ah) / amps : null,
			};
		});
	if (!rails.length) issues.push("Missing power source");
	const complete =
		!p.connections?.length &&
		!indirect &&
		rails.length === 1 &&
		loads.every((c) => c.from);
	return {
		mass,
		cg,
		gap: multirotor ? gap : null,
		ratio,
		issues,
		rails,
		minutes: complete ? rails[0].minutes : null,
		watts: complete ? rails[0].watts : null,
	};
}
export function readCSV(text: string) {
	const [header, ...lines] = text.trim().split(/\r?\n/);
	if (
		header !== "predicted_W,measured_W" ||
		!lines.length ||
		lines.length > 500
	)
		throw Error();
	return lines.map((line) => {
		if (!/^\d+(\.\d+)?,\d+(\.\d+)?$/.test(line)) throw Error();
		return z
			.tuple([z.number().max(1e6), z.number().max(1e6)])
			.parse(line.split(",").map(Number));
	});
}
export function errors(rows: [number, number][]) {
	if (!rows.length) throw Error();
	const diff = rows.map(([p, m]) => m - p);
	const abs = diff.map(Math.abs);
	return {
		diff,
		mae: abs.reduce((a, b) => a + b) / rows.length,
		rmse: Math.sqrt(diff.reduce((a, b) => a + b * b, 0) / rows.length),
		max: Math.max(...abs),
	};
}
