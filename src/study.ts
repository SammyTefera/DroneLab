import { empirical } from "./bench.ts";
import { validate } from "./checks.ts";
import { roleOf } from "./directory.ts";
import { assessment, costs, meets, metrics, valueFor } from "./limitRules.ts";
import { type Part, type Project, project } from "./model.ts";
import { flight } from "./physics.ts";
import { disconnect } from "./projects.ts";
import { paths } from "./wires.ts";

export function evaluate(p: Project) {
	const f = flight(p),
		budget = costs(p),
		checks = validate(p);
	const goals = (p.requirements ?? []).map((l) => {
		const role = metrics[l.metric][2];
		if (role === "Build") return assessment(p, l, f.minutes).meets;
		const results = p.parts
			.filter((v) => roleOf(v) === role)
			.map((v) => (v.origin === "Concept" ? null : meets(v, l)));
		return results.includes(false)
			? false
			: results.length && !results.includes(null)
				? true
				: null;
	});
	return {
		f,
		budget,
		checks,
		errors: checks.filter((x) => x.severity === "error").length,
		warnings: checks.filter((x) => x.severity === "warning").length,
		gaps: checks.filter((x) => x.severity === "data-missing").length,
		goals,
		met: goals.filter(Boolean).length,
	};
}
export function swapPreview(p: Project, old: Part, item: Part) {
	const replacement = {
		...item,
		id: old.id,
		x: old.x,
		y: old.y,
		z: old.z,
		rotation: old.rotation,
		alias: old.alias,
		layout: old.layout,
		notes: old.notes,
	};
	const next = disconnect(p, old, replacement);
	const lost = paths(p).links.filter(
		(x) => x.from.id === old.id || x.to.id === old.id,
	);
	return { next, replacement, lost };
}
// Rank a bounded product of equivalent-role candidates. Full validation is reserved for the shortlist.
export function optimize(p: Project, catalog: Part[]) {
	const text = p.brief?.toLowerCase() ?? "";
	const groups = new Map<string, Part[]>();
	for (const v of p.parts) {
		const key = roleOf(v);
		groups.set(key, [...(groups.get(key) ?? []), v]);
	}
	const variables = [] as { parts: Part[]; options: Part[] }[];
	const roles = [
		"Battery",
		"Motor",
		"ESC",
		"Propeller",
		"Flight controller",
		"Receiver",
		"Navigation",
		"Camera",
		"Telemetry",
	];
	for (const role of roles) {
		const parts = groups.get(role),
			v = parts?.[0];
		if (
			!parts ||
			!v ||
			parts.some((x) => x.name !== v.name) ||
			text.includes(v.name.toLowerCase()) ||
			v.terminals?.length
		)
			continue;
		const candidates = catalog
			.filter((w) => {
				if (
					w.name === v.name ||
					w.origin === "Synthetic" ||
					w.origin === "Concept" ||
					w.kind !== v.kind ||
					roleOf(w) !== role ||
					w.terminals?.length
				)
					return false;
				if (
					/adapter|mount|housing|spare|cable|filter|antenna|grommet|case|cover|module bay|wire|accessor|bundle|stack|bracket|adapter|replacement|screw|shell|holder|components for|spacer/i.test(
						w.name,
					)
				)
					return false;
				if (v.origin === "Reference" && role !== "Battery") return false;
				if (role === "Camera") return false;
				if (
					role === "Navigation" &&
					(!/gps|rtk|f9p/i.test(w.name) ||
						/rtk|f9p/i.test(v.name) !== /rtk|f9p/i.test(w.name))
				)
					return false;
				if (
					role === "Flight controller" &&
					(!/^Pixhawk/.test(v.name) || !/^Pixhawk/.test(w.name))
				)
					return false;
				if (
					role === "Receiver" &&
					(!/receiver/i.test(w.name) ||
						/elrs|expresslrs/i.test(v.name) !== /elrs|expresslrs/i.test(w.name))
				)
					return false;
				if (
					role === "Telemetry" &&
					(!/telemetry radio/i.test(w.name) || /ground/i.test(w.name))
				)
					return false;
				if (role === "Battery") {
					if (v.ah && w.ah && (w.ah < 0.75 * v.ah || w.ah > v.ah * 1.3))
						return false;
					if (/XT60/i.test(v.name) && !/XT60/i.test(w.name)) return false;
					if (
						v.origin === "Reference" &&
						!w.name.startsWith("Tattu R-Line V5 6S")
					)
						return false;
					const cells = valueFor(v, "cells");
					if (!cells || valueFor(w, "cells") !== cells || !w.ah || !w.volts)
						return false;
					if (/mah/.test(text) && w.ah !== v.ah) return false;
				}
				if (
					role === "Motor" &&
					(!valueFor(v, "kv") || valueFor(v, "kv") !== valueFor(w, "kv"))
				)
					return false;
				if (role === "Propeller" && (!v.diameter || w.diameter !== v.diameter))
					return false;
				if (
					role === "ESC" &&
					(!valueFor(w, "esc") ||
						Number(valueFor(w, "esc")) < Number(valueFor(v, "esc")) ||
						/4.?in.?1/i.test(v.name) !== /4.?in.?1/i.test(w.name))
				)
					return false;

				if (v.mass && (!w.mass || w.mass > v.mass * 2)) return false;
				if (v.volts && w.volts && role !== "Battery" && v.volts !== w.volts)
					return false;
				if (v.spec?.mount && w.spec?.mount && v.spec.mount !== w.spec.mount)
					return false;
				return !(p.requirements ?? []).some(
					(l) => metrics[l.metric][2] === role && meets(w, l) === false,
				);
			})
			.sort(
				(a, b) =>
					Number(!a.mass) - Number(!b.mass) ||
					Number(a.price == null) - Number(b.price == null) ||
					(a.mass ?? 0) - (b.mass ?? 0),
			);
		if (candidates.length)
			variables.push({ parts, options: [v, ...candidates.slice(0, 6)] });
	}
	let count = 0;
	const choices: {
		p: Project;
		changes: string[];
		mass: number;
		cost: number;
		missing: number;
	}[] = [];
	const chosen = new Map<string, Part>();
	function visit(i: number, changes: string[]) {
		if (count >= 4096) return;
		if (i < variables.length) {
			const { parts, options } = variables[i];
			for (const w of options) {
				for (const old of parts) chosen.set(old.id, w);
				visit(
					i + 1,
					w === options[0] ? changes : [...changes, `${roleOf(w)} → ${w.name}`],
				);
			}
			return;
		}
		count++;
		if (!changes.length) return;
		let mass = 0,
			cost = 0,
			missing = 0;
		const parts = p.parts.map((v) => {
			const w = chosen.get(v.id) ?? v;
			if (w.mass == null) missing++;
			else mass += w.mass;
			if (w.price == null || w.currency !== "USD") missing++;
			else cost += w.price;
			if (w.name === v.name) return v;
			return {
				...w,
				id: v.id,
				x: v.x,
				y: v.y,
				z: v.z,
				from: v.from,
				signal: v.signal,
			};
		});
		choices.push({ p: { ...p, parts }, changes, mass, cost, missing });
	}
	visit(0, []);
	const pool = new Set<(typeof choices)[number]>();
	for (const metric of ["mass", "cost"] as const) {
		choices.sort(
			(a, b) =>
				a.missing - b.missing ||
				a.changes.length - b.changes.length ||
				a[metric] - b[metric],
		);
		for (const x of choices.slice(0, 10)) pool.add(x);
	}
	const baseline = evaluate(p);
	const valid = Array.from(pool)
		.filter((x) => !p.connections?.length && project.safeParse(x.p).success)
		.map((x) => ({ ...x, result: evaluate(x.p) }))
		.filter((x) => x.result.errors <= baseline.errors);
	const score = (v: (typeof valid)[number]) =>
		v.result.errors * 1000 -
		v.result.met * 100 +
		v.result.warnings * 10 +
		v.result.gaps +
		v.changes.length;
	const balanced = valid.sort((a, b) => score(a) - score(b))[0];
	const priced = valid
		.filter((x) => !x.result.budget.missing && x !== balanced)
		.sort((a, b) => a.cost - b.cost)[0];
	const light = valid
		.filter((x) => x !== balanced && x !== priced && x.result.f.kg !== null)
		.sort((a, b) => Number(a.result.f.kg) - Number(b.result.f.kg))[0];
	const other = valid.find(
		(x) => x !== balanced && x !== priced && x !== light,
	);
	return {
		count,
		options: [balanced, priced, light, other]
			.flatMap((x, i) =>
				x
					? [
							{
								...x,
								label: [
									"Best screened alternative",
									"Budget",
									"Lightweight",
									"Alternative",
								][i],
							},
						]
					: [],
			)
			.slice(0, 3),
	};
}
export type Conditions = NonNullable<Project["scenario"]>;
export function scenario(p: Project, s: Conditions) {
	const f = flight(p, (s.payload ?? 0) / 1000);
	const density = f.rho,
		speed = p.options?.speed,
		dragArea = p.options?.dragArea;
	const relative =
		speed != null && s.wind != null ? Math.abs(speed + s.wind) : null;
	const drag =
		relative != null && density && dragArea != null
			? 0.5 * density * relative ** 2 * dragArea
			: null;
	const w = f.weight;
	const moment =
		w && s.arm && s.factor && f.hover
			? (f.hover * s.factor * s.arm) / 1000
			: null;
	const electrical =
		p.dataset && f.hover
			? empirical(p, p.dataset, (s.payload ?? 0) / 1000).watts
			: null;
	const input = electrical != null && s.aux != null ? electrical + s.aux : null;
	const pack = p.parts.filter((v) => v.kind === "Battery");
	const amps =
		input && pack.length === 1 && pack[0].volts ? input / pack[0].volts : null;
	const temp = p.options?.temperature;
	const rise = (loss?: number, r?: number) =>
		temp != null && loss != null && r != null ? temp + loss * r : null;
	return {
		f,
		drag,
		moment,
		electrical,
		input,
		amps,
		minutes: input && f.usable ? (60 * f.usable) / input : null,
		motor: rise(s.motorLoss, s.motorR),
		esc: rise(s.escLoss, s.escR),
		loss: amps != null && s.packR != null ? amps ** 2 * s.packR : null,
	};
}

export function replacementRank(p: Project, old: Part, v: Part) {
	if (old.name === v.name || v.origin === "Synthetic") return 5;
	const source = p.parts.find((x) => x.id === old.from);
	const loads = p.parts.filter((x) => x.from === old.id);
	const conflict = (s: Part, t: Part) => {
		const volts = s.kind === "Battery" ? s.volts : s.spec?.output;
		const max =
			s.spec?.cells && s.spec.cellFull ? s.spec.cells * s.spec.cellFull : volts;
		const min =
			s.spec?.cells && s.spec.cellMin ? s.spec.cells * s.spec.cellMin : volts;
		return (
			(min != null && t.min != null && min < t.min - 1e-8) ||
			(max != null && t.max != null && max > t.max + 1e-8)
		);
	};
	if ((source && conflict(source, v)) || loads.some((x) => conflict(v, x)))
		return 4;
	if (
		v.kind === "Battery" &&
		v.amps &&
		loads.reduce((a, b) => a + (b.amps ?? 0), 0) > v.amps
	)
		return 4;
	if (
		(p.requirements ?? []).some(
			(l) => metrics[l.metric][2] === roleOf(v) && meets(v, l) === false,
		)
	)
		return 3;
	if (source && v.min && v.max) return 0;
	return v.mass ? 1 : 2;
}

export function withQuotes(items: Part[], source: Project) {
	const identity = (v: Part) =>
		JSON.stringify([v.origin, v.name, v.kind, v.role, v.spec?.revision]);
	const quotes = new Map<string, Part | null>();
	for (const part of source.parts) {
		if (
			part.price == null ||
			!part.currency ||
			!part.quotedAt ||
			["User", "Synthetic", "Concept"].includes(part.origin)
		)
			continue;
		const k = identity(part),
			old = quotes.get(k);
		quotes.set(
			k,
			old === undefined ||
				(old?.price === part.price && old.currency === part.currency)
				? part
				: null,
		);
	}
	return items.map((v) => {
		const match = quotes.get(identity(v));
		return match
			? {
					...v,
					price: match.price,
					currency: match.currency,
					quotedAt: match.quotedAt,
				}
			: v;
	});
}
