import type { Dataset } from "./dataset.ts";
import { family, scheme } from "./directory.ts";
import { analyze, type Project } from "./model.ts";
export const units = {
	kg: 1,
	g: 0.001,
	lb: 0.45359237,
	N: 1,
	gf: 0.00980665,
	kgf: 9.80665,
	m: 1,
	mm: 0.001,
	in: 0.0254,
	W: 1,
	kW: 1000,
	Ah: 1,
	mAh: 0.001,
	Wh: 3600,
	min: 60,
	rpm: Math.PI / 30,
	V: 1,
	A: 1,
	"m/s": 1,
};
export const finite = (x: number) => (Number.isFinite(x) ? x : null);
export function endurance(wh: number, w: number) {
	return wh > 0 && w > 0 && Number.isFinite(w) ? finite((60 * wh) / w) : null;
}
export function converter(w: number, eta: number, v: number) {
	if (
		!(
			w >= 0 &&
			eta > 0 &&
			eta <= 1 &&
			v > 0 &&
			Number.isFinite(v) &&
			Number.isFinite(w / eta / v) &&
			Number.isFinite(w / eta)
		)
	)
		return null;
	return { power: w / eta, amps: w / eta / v, loss: w / eta - w };
}
export function wire(r: number, i: number) {
	return r >= 0 && i >= 0 && Number.isFinite(r * i * i)
		? { drop: r * i, loss: r * i * i }
		: null;
}
export function interpolate(points: [number, number][], x: number) {
	const rows = points.slice().sort(([a], [b]) => a - b);
	if (
		!Number.isFinite(x) ||
		rows.length < 2 ||
		rows.some(
			([a, b], i) =>
				!Number.isFinite(a) ||
				!Number.isFinite(b) ||
				(i > 0 && a === rows[i - 1][0]),
		)
	)
		return { value: null, status: "Invalid data" };
	if (x < rows[0][0] || x > rows[rows.length - 1][0])
		return { value: null, status: "Out of range" };
	for (let i = 1; i < rows.length; i++) {
		const [a, b] = rows[i - 1],
			[c, d] = rows[i];
		if (x <= c) {
			const value = finite(b + (d - b) * ((x - a) / (c - a)));
			return {
				value,
				status: value === null ? "Invalid data" : "Interpolated",
			};
		}
	}
	return { value: null, status: "Out of range" };
}
export function propulsionAt(
	p: Project,
	d: Dataset,
	hover: number | null,
	area: number | null,
) {
	const props = p.parts.filter((v) => v.kind === "Propeller"),
		motors = p.parts.filter((v) => v.kind === "Motor"),
		packs = p.parts.filter((v) => v.kind === "Battery");
	const escs = p.parts.filter((v) => v.role === "ESC");
	const matched =
		props.length === p.n &&
		motors.length === p.n &&
		motors.every((v) => v.name === d.motor) &&
		props.every((v) => v.name === d.propeller) &&
		packs.length === 1 &&
		packs[0].volts === d.voltageV &&
		(!d.esc || (escs.length > 0 && escs.every((v) => v.name === d.esc)));
	if (!matched || !hover || !area)
		return {
			status: !matched
				? "Model or voltage mismatch"
				: "Missing hover inputs or unsupported geometry",
			watts: null,
		};
	const result = interpolate(
		d.points.map((t) => [t.thrustN, t.electricalPowerW]),
		hover,
	);
	return {
		status: result.status,
		watts: result.value === null ? null : p.n * result.value,
	};
}

export function flight(p: Project, extraKg = 0) {
	const a = analyze(p),
		o = p.options ?? {},
		g = o.gravity ?? 9.80665;
	const kg = a.mass === null ? null : a.mass * units.g + extraKg;
	const weight = kg && kg > 0 ? finite(kg * g) : null;
	const rho =
		o.density ??
		(o.pressure && o.temperature !== undefined
			? finite(o.pressure / (287.05 * (o.temperature + 273.15)))
			: o.pressure === undefined && o.temperature === undefined
				? 1.225
				: null);
	const props = p.parts.filter((v) => v.kind === "Propeller");
	const motors = p.parts.filter((v) => v.kind === "Motor");
	const supported =
		p.n >= 2 &&
		scheme(family(p)) === "rotor" &&
		!family(p).includes("Coaxial") &&
		motors.length === p.n &&
		props.length === p.n &&
		props.every(
			(v) => motors.filter((m) => m.x === v.x && m.y === v.y).length === 1,
		) &&
		motors.every((m) => props.some((v) => v.x === m.x && v.y === m.y)) &&
		[...props, ...motors].every((v) => !v.rotation?.[0] && !v.rotation?.[1]);
	const area =
		supported && a.gap !== null && a.gap > 0
			? props.reduce(
					(s, v) =>
						s + Math.PI * (((v.diameter as number) * units.mm) / 2) ** 2,
					0,
				)
			: null;
	const loading = weight && area ? weight / area : null;
	const vi = loading && rho ? Math.sqrt(loading / (2 * rho)) : null;
	const energy = a.rails.length === 1 ? a.rails[0].wh : null;
	const usable = energy && o.usable ? energy * o.usable : null;
	const hover = weight && supported ? weight / p.n : null;
	const curve =
		p.dataset && p.scenario?.aux != null
			? propulsionAt(p, p.dataset, hover, area).watts
			: null;
	const power =
		o.power ??
		(curve != null && p.scenario?.aux != null
			? curve + p.scenario.aux
			: p.connections?.length
				? null
				: a.watts);
	const drag =
		rho && o.speed !== undefined && o.dragArea !== undefined
			? 0.5 * rho * o.speed ** 2 * o.dragArea
			: null;
	const tip = props.map((v) =>
		v.diameter && v.spec?.rpm
			? ((v.diameter * units.mm) / 2) * v.spec.rpm * units.rpm
			: null,
	);
	const re =
		rho && o.length && o.viscosity && o.speed !== undefined
			? finite((rho * o.speed * o.length) / o.viscosity)
			: null;
	return {
		kg,
		weight,
		rho,
		hover,
		ratio: supported ? a.ratio : null,
		area,
		loading,
		vi,
		ideal: vi && weight ? vi * weight : null,
		energy,
		usable,
		power,
		minutes: usable && power ? endurance(usable, power) : null,
		drag,
		dragPower: drag !== null && o.speed !== undefined ? drag * o.speed : null,
		tip: tip.length && tip.every((v) => v !== null) ? Math.max(...tip) : null,
		re,
	};
}
export const metrics = {
	kg: ["Loaded mass", "kg", "Sum of instance masses or recorded kit total"],
	weight: ["Weight", "N", "W = mg"],
	rho: [
		"Air density",
		"kg/m³",
		"Direct input or dry air p / (287.05 T), absolute pressure and kelvin",
	],
	hover: [
		"Hover thrust per rotor",
		"N",
		"W / N, equal loading and centered CG assumed",
	],
	ratio: [
		"Static thrust / weight",
		"×",
		"Sum of entered motor thrusts in gf divided by mass in g. Recheck propeller and voltage.",
	],
	area: ["Rotor area", "m²", "Sum of πR² for separated projected disks"],
	loading: ["Disk loading", "N/m²", "W / A"],
	vi: ["Ideal induced velocity", "m/s", "√(W / (2ρA))"],
	ideal: [
		"Ideal induced power",
		"W",
		"W × induced velocity. Steady hover without interaction or profile losses. Excludes electrical losses.",
	],
	energy: ["Nominal energy", "Wh", "One battery, nominal voltage × capacity"],
	usable: ["Usable energy", "Wh", "Nominal energy × usable fraction"],
	power: [
		"Average electrical power",
		"W",
		"User total, matched hover curve plus other loads, or complete direct DC demand",
	],
	minutes: [
		"Estimated duration",
		"min",
		"60 × usable Wh / average W. Constant demand, excludes sag.",
	],
	drag: ["Drag", "N", "½ρV² × drag area"],
	dragPower: ["Drag power", "W", "Drag × airspeed, aerodynamic only"],
	tip: [
		"Maximum rotational tip speed",
		"m/s",
		"2π × RPM × radius / 60 for all propellers",
	],
	re: [
		"Reynolds number",
		"1",
		"ρVL / dynamic viscosity, single reference length",
	],
} as const;
export type Metric = keyof typeof metrics;
export function sensitivity(
	p: Project,
	key: keyof NonNullable<Project["options"]> | "payload",
	max: number,
	metric: Metric,
) {
	return Array.from({ length: 21 }, (_, i) => {
		const x = (max * (i + 1)) / 21;
		const q =
			key === "payload" ? p : { ...p, options: { ...p.options, [key]: x } };
		return { x, y: flight(q, key === "payload" ? x : 0)[metric] };
	});
}

// Axis-aligned cuboids about the combined mass center. No products of inertia.
export function inertia(p: Project) {
	const cg = analyze(p).cg;
	if (!cg) return null;
	const diagonal = [0, 0, 0];
	for (const v of p.parts) {
		const s = v.spec;
		if (
			!v.mass ||
			!s?.length ||
			!s.width ||
			!s.height ||
			v.rotation?.some(Boolean)
		)
			return null;
		const sides = [s.width, s.length, s.height].map((n) => n * units.mm);
		const delta = [v.x, v.y, v.z].map((n, i) => (n - cg[i]) * units.mm);
		for (let i = 0; i < 3; i++)
			for (let j = 0; j < 3; j++)
				if (j !== i)
					diagonal[i] +=
						v.mass * units.g * (sides[j] ** 2 / 12 + delta[j] ** 2);
	}
	return diagonal;
}

export function experimental(type: string) {
	return scheme(type) !== "rotor" || /Coaxial|Custom|Helicopter/i.test(type);
}
export function reason(p: Project, k: Metric, f: ReturnType<typeof flight>) {
	const mass = `Missing mass for ${p.parts
		.filter((v) => v.mass === null)
		.map((v) => v.name)
		.filter((x, i, a) => a.indexOf(x) === i)
		.slice(0, 3)
		.join(", ")}`;
	if (
		["hover", "ratio", "loading", "area", "ideal", "vi"].includes(k) &&
		experimental(family(p))
	)
		return "Unsupported geometry";
	if (
		["kg", "weight", "hover", "ratio", "loading", "ideal", "vi"].includes(k) &&
		!f.kg
	)
		return p.parts.length ? mass : "Add hardware";
	if (["area", "loading", "ideal", "vi"].includes(k) && !f.area)
		return "Check rotor layout, diameters and positive clearance";
	const missing: Partial<Record<Metric, string>> = {
		rho: "pressure or temperature",
		hover: "aligned level rotor pairs",
		ratio: "matched motor thrust or rotor pairs",
		energy: "single battery voltage and capacity",
		usable: f.energy ? "usable fraction" : "battery energy",
		power: "total average input power",
		minutes: [
			!f.energy && "battery energy",
			!p.options?.usable && "usable fraction",
			!f.power && "average input power",
		]
			.filter(Boolean)
			.join(", "),
		tip: "propeller diameter and RPM",
		drag: "density, drag area or speed",
		dragPower: "density, drag area or speed",
		re: "density, speed, length or viscosity",
	};
	return `Missing: ${missing[k] || "air density"}`;
}
