import { z } from "zod";
import { assessment } from "./limitRules.ts";
export const severity = z.enum(["error", "warning", "info", "data-missing"]);

import { roleOf } from "./directory.ts";
import { analyze, load, type Part, type Project } from "./model.ts";
import { packaging } from "./mounts.ts";
import { converter, flight, wire } from "./physics.ts";
export type Status =
	"Pass" | "Fail" | "Warning" | "Data missing" | "Not applicable";
export type Finding = {
	severity: z.infer<typeof severity>;
	rule: string;
	status: Status;
	ids: string[];
	message: string;
};
export function rail(currents: (number | null)[], limit: number | null) {
	const unknown = currents.filter((v) => v === null).length;
	const known = currents.reduce<number>((s, i) => s + (i ?? 0), 0);
	return {
		known,
		unknown,
		over: !!limit && known > limit,
		margin: limit && !unknown ? limit - known : null,
		percent: limit && !unknown ? (100 * known) / limit : null,
	};
}
export function distribution(p: Project) {
	const byId = new Map(p.parts.map((v) => [v.id, v]));
	const upstream = new Map(
		p.parts.map((v) => [v.id, new Set(v.from ? [v.from] : [])]),
	);
	for (const edge of p.connections ?? []) {
		if (
			byId
				.get(edge.a)
				?.terminals?.some((t) => t.id === edge.out && t.type === "power")
		)
			upstream.get(edge.b)?.add(edge.a);
	}
	const sources = (v: Part) => upstream.get(v.id) ?? new Set<string>();
	const downstream = new Map<string, Part[]>();
	for (const v of p.parts)
		for (const id of sources(v)) {
			const list = downstream.get(id) ?? [];
			list.push(v);
			downstream.set(id, list);
		}
	const kids = (v: Part) => downstream.get(v.id) ?? [];
	const visited = new Set<string>();
	const memo = new Map<string, number | null>();
	function demand(v: Part): number | null {
		if (visited.has(v.id) || sources(v).size > 1) return null;
		if (memo.has(v.id)) return memo.get(v.id) ?? null;
		visited.add(v.id);
		const parent =
			byId.get(v.from ?? "") ?? p.parts.find((t) => sources(v).has(t.id));
		const children = kids(v);
		const budget = rail(children.map(demand), null);
		let amps = v.amps;
		if (children.length) {
			const input = parent?.volts ?? parent?.spec?.output;
			const output = v.spec?.output;
			const converted =
				input && output && v.spec?.efficiency
					? converter(output * budget.known, v.spec.efficiency, input)
					: null;
			amps = budget.unknown
				? null
				: roleOf(v) === "Distributor"
					? budget.known
					: (converted?.amps ?? null);
		}
		visited.delete(v.id);
		memo.set(v.id, amps);
		return amps;
	}
	return p.parts
		.filter((v) => v.kind === "Battery" || kids(v).length)
		.map((source) => {
			const children = kids(source),
				s = source.spec;
			const voltage =
				source.kind === "Battery" ? source.volts : (s?.output ?? null);
			const full =
				s?.cells && s.cellFull ? s.cells * s.cellFull : (s?.output ?? null);
			const minimum =
				s?.cells && s.cellMin ? s.cells * s.cellMin : (s?.output ?? null);
			const limit =
				source.kind === "Battery" ? source.amps : (s?.limit ?? null);
			const result = rail(children.map(demand), limit);
			return {
				source,
				children,
				voltage,
				full,
				minimum,
				limit,
				...result,
				watts: voltage && !result.unknown ? voltage * result.known : null,
			};
		});
}
export function validate(p: Project) {
	const findings: Finding[] = [];
	const check = (
		rule: string,
		status: Status,
		message: string,
		...parts: Part[]
	) =>
		findings.push({
			severity:
				status === "Fail"
					? "error"
					: status === "Warning"
						? "warning"
						: status === "Data missing"
							? "data-missing"
							: "info",
			rule,
			status,
			message,
			ids: parts.map((v) => v.id),
		});
	const bay = packaging(p);
	for (const part of p.parts) {
		const issue = bay.unplaced.get(part.id);
		if (issue)
			check(
				"Mechanical.bay",
				bay.measured &&
					!bay.waiting.has(part.id) &&
					issue.startsWith("Envelope")
					? "Fail"
					: "Warning",
				`${part.name} - ${issue}`,
				part,
			);
		else if (bay.placed.has(part.id))
			check(
				"Mechanical.bay",
				!bay.measured || bay.waiting.has(part.id) ? "Data missing" : "Pass",
				part.name +
					" - " +
					(!bay.measured
						? "Usable bay dimensions missing."
						: bay.waiting.has(part.id)
							? "Illustrative footprint only."
							: "Within the proposed rectangular bay layout."),
				part,
			);
	}
	const a = analyze(p),
		f = flight(p);
	const props = p.parts.filter((v) => v.kind === "Propeller");
	const tol = 0.001;
	check(
		"Mechanical.clearance",
		a.gap === null
			? "Data missing"
			: a.gap <= 0 || a.gap + tol < (p.options?.clearance ?? 0)
				? "Fail"
				: "Pass",
		a.gap === null
			? "Check rotor diameters and supported configuration."
			: `XY gap ${a.gap.toFixed(2)} mm. Required ${p.options?.clearance ?? 0} mm. Check flex separately.`,
		...props,
	);
	for (const [i, v] of p.parts.entries()) {
		check(
			"Data.mass",
			v.mass ? "Pass" : "Data missing",
			v.mass ? `${v.mass} g` : "Supply component mass.",
			v,
		);
		if (v.origin !== "Holybro")
			check(
				"Data.source",
				"Data missing",
				`${v.origin} snapshot. Confirm source and hardware revision.`,
				v,
			);
		const s = v.spec;
		if (!s?.length || !s.width || !s.height)
			check(
				"Mechanical.bounds",
				"Data missing",
				"Envelope dimensions incomplete.",
				v,
			);
		else
			for (const other of p.parts.slice(i + 1)) {
				const t = other.spec;
				if (!t?.length || !t.width || !t.height) continue;
				if (v.rotation?.some(Boolean) || other.rotation?.some(Boolean)) {
					check(
						"Mechanical.envelope",
						"Data missing",
						"Rotated boxes need separate review.",
						v,
						other,
					);
					continue;
				}
				const overlap =
					Math.abs(v.x - other.x) * 2 < s.width + t.width - tol &&
					Math.abs(v.y - other.y) * 2 < s.length + t.length - tol &&
					Math.abs(v.z - other.z) * 2 < s.height + t.height - tol;
				check(
					"Mechanical.envelope",
					overlap ? "Warning" : "Pass",
					overlap
						? "Axis-aligned boxes intersect. Check mounting."
						: "Boxes separated.",
					v,
					other,
				);
			}
		if (v.kind === "Motor") {
			const prop = props.find((t) => t.x === v.x && t.y === v.y);
			const frame = p.parts.find((t) => t.kind === "Frame");
			for (const [key, left, right, target] of [
				["shaft", s?.shaft, prop?.spec?.bore, prop],
				["mount", s?.mount, frame?.spec?.mount, frame],
				["hole", s?.hole, frame?.spec?.hole, frame],
			] as const)
				check(
					`Mechanical.${key}`,
					!left || !right
						? "Data missing"
						: Math.abs(left - right) > tol
							? "Fail"
							: "Pass",
					`Compare ${left ?? "?"} and ${right ?? "?"} mm. Check pattern and tolerances.`,
					v,
					...(target ? [target] : []),
				);
		}
		const incoming = (p.connections ?? []).filter(
			(e) =>
				e.b === v.id &&
				v.terminals?.some((t) => t.id === e.input && t.type === "power"),
		);
		if (load(v) && !v.from && !incoming.length)
			check(
				"Electrical.source",
				"Data missing",
				"Input unconnected. Check external supply.",
				v,
			);
		if (new Set([v.from, ...incoming.map((e) => e.a)].filter(Boolean)).size > 1)
			check(
				"Electrical.multiple",
				"Fail",
				"Multiple supplies require an explicit isolation model.",
				v,
			);
		for (const t of v.terminals ?? []) {
			const links =
				p.connections?.filter(
					(e) =>
						(e.a === v.id && e.out === t.id) ||
						(e.b === v.id && e.input === t.id),
				) ?? [];
			if (t.required && !links.length)
				check(
					"Electrical.required",
					"Fail",
					`Connect required ${t.type} port ${t.id}.`,
					v,
				);
			if (t.direction === "input" && links.length > 1)
				check("Electrical.conflict", "Fail", `Multiple drivers at ${t.id}.`, v);
			if (t.type === "can")
				check("Electrical.can", "Data missing", "Verify bus termination.", v);
		}
	}
	for (const r of distribution(p)) {
		check(
			"Electrical.current",
			r.over
				? "Fail"
				: !r.limit || r.unknown || !r.children.length
					? "Data missing"
					: "Pass",
			[
				(!r.unknown || r.known > 0) &&
					`${r.known.toFixed(3)} A ${r.unknown ? "subtotal" : "demand"}`,
				r.limit != null && `${r.limit} A limit`,
			]
				.filter(Boolean)
				.join(" / "),
			r.source,
			...r.children,
		);
		for (const v of r.children) {
			const bad = [r.voltage, r.full, r.minimum].some(
				(x) =>
					x !== null &&
					((v.max !== null && x > v.max + 1e-8) ||
						(v.min !== null && x < v.min - 1e-8)),
			);
			check(
				"Electrical.voltage",
				bad
					? "Fail"
					: !v.min || !v.max || !r.full || !r.minimum
						? "Data missing"
						: "Pass",
				[
					r.minimum != null && `Supply minimum ${r.minimum} V`,
					r.full != null && `Full ${r.full} V`,
					r.voltage != null && `Nominal ${r.voltage} V`,
					v.min != null && `Input minimum ${v.min} V`,
					v.max != null && `Input maximum ${v.max} V`,
				]
					.filter(Boolean)
					.join(" / "),
				r.source,
				v,
			);
		}
	}
	for (const e of p.connections ?? []) {
		const v = p.parts.find((t) => t.id === e.a),
			w = p.parts.find((t) => t.id === e.b);
		const x = v?.terminals?.find((t) => t.id === e.out),
			y = w?.terminals?.find((t) => t.id === e.input);
		if (!v || !w || !x || !y) continue;
		for (const key of ["connector", "logic"] as const)
			check(
				`Electrical.${key}`,
				!x[key] || !y[key]
					? "Data missing"
					: x[key] === y[key]
						? "Pass"
						: "Fail",
				`${x.id} / ${y.id} compare ${x[key] ?? "?"} and ${y[key] ?? "?"}.`,
				v,
				w,
			);
		check(
			"Electrical.pinout",
			e.mapping ? "Warning" : "Data missing",
			e.mapping || "Verify pin mapping.",
			v,
			w,
		);
		const loss =
			e.resistance !== undefined && e.current !== undefined
				? wire(e.resistance, e.current)
				: null;
		if (loss)
			check(
				"Electrical.wire",
				"Warning",
				`Round trip drop ${loss.drop} V, loss ${loss.loss} W. Fixed resistance only.`,
				v,
				w,
			);
	}
	for (const key of [
		"hover",
		"area",
		"ratio",
		"energy",
		"power",
		"ideal",
	] as const)
		if (f[key] === null)
			check(
				`Performance.${key}`,
				"Data missing",
				`Check inputs for ${key} in Performance.`,
			);
	for (const l of p.requirements ?? [])
		if (l.metric === "cost" || l.metric === "duration") {
			const { message: msg, meets } = assessment(p, l, f.minutes);
			check(
				`Requirements.${l.metric}`,
				meets === null ? "Data missing" : meets ? "Pass" : "Warning",
				`${msg} (${l.op} ${l.value})`,
			);
		}
	return findings.sort(
		(a, b) =>
			severity.options.indexOf(a.severity) -
			severity.options.indexOf(b.severity),
	);
}
