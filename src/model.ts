import { z } from "zod";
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
		origin: z.enum(["Synthetic", "User", "Holybro"]),
	})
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
		version: z.literal(1),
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
		n: z.union([z.literal(4), z.literal(6), z.literal(8)]),
		parts: z.array(part).max(128),
	})
	.refine(
		(p) =>
			new Set(p.parts.map((c) => c.id)).size === p.parts.length &&
			p.parts.every(
				(c) =>
					(c.origin !== "Holybro" ||
						catalog.some(
							(v) =>
								v.origin === "Holybro" &&
								JSON.stringify({
									...v,
									id: c.id,
									x: c.x,
									y: c.y,
									z: c.z,
									from: c.from,
								}) === JSON.stringify(c),
						)) &&
					(!c.from ||
						(load(c) &&
							p.parts.some((b) => b.kind === "Battery" && b.id === c.from))),
			),
	);
export type Project = z.infer<typeof project>;
export const load = (c: Part) =>
	!["Battery", "Frame", "Propeller"].includes(c.kind);
export const source = (c: Part) =>
	`https://docs.holybro.com/autopilot/pixhawk-6c${c.name.includes("Mini") ? "-mini" : ""}/technical-specification`;
export const catalog = [
	...["Aluminum", "Plastic", "Mini A Current", "Mini B"].map((s, i) =>
		make("Controller", `Pixhawk 6C ${s}`, {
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
	x === null ? "—" : String(+x.toFixed(2));
export function analyze(p: Project) {
	const a = p.parts,
		mass = sum(a, "mass"),
		motors = a.filter((c) => c.kind === "Motor"),
		props = a.filter((c) => c.kind === "Propeller");
	const issues: string[] = [];
	const cg = mass
		? (["x", "y", "z"] as const).map(
				(k) => a.reduce((s, c) => s + c[k] * (c.mass ?? 0), 0) / mass,
			)
		: null;
	if (!mass) issues.push("Incomplete mass data");
	const aligned =
		props.length === p.n &&
		motors.length === p.n &&
		props.every(
			(c) => motors.filter((m) => m.x === c.x && m.y === c.y).length === 1,
		) &&
		motors.every((m) => props.some((c) => m.x === c.x && m.y === c.y));
	if (!aligned)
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
	if (gap !== null && gap <= 0) issues.push("Rotor discs touch or overlap");
	if (props.length !== p.n || props.some((c) => !c.diameter)) {
		gap = null;
		issues.push("Incomplete rotor geometry");
	}
	const thrust = aligned ? sum(motors, "thrust") : null;
	const ratio = mass && thrust ? thrust / mass : null;
	if (!ratio || ratio <= 1)
		issues.push(
			ratio
				? "Static thrust does not exceed weight"
				: "Unknown static thrust ratio",
		);
	const loads = a.filter(load);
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
	const complete = rails.length === 1 && loads.every((c) => c.from);
	return {
		mass,
		cg,
		gap,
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
	const diff = rows.map(([p, m]) => p - m);
	const abs = diff.map(Math.abs);
	return {
		diff,
		mae: abs.reduce((a, b) => a + b) / rows.length,
		rmse: Math.sqrt(diff.reduce((a, b) => a + b * b, 0) / rows.length),
		max: Math.max(...abs),
	};
}
