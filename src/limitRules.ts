import { roleOf } from "./directory.ts";
import type { Part, Project } from "./model.ts";

export type Limit = NonNullable<Project["requirements"]>[number];
export const metrics = {
	capacity: ["Battery capacity", "mAh", "Battery"],
	cells: ["Battery series cells", "S", "Battery"],
	voltage: ["Battery nominal voltage", "V", "Battery"],
	energy: ["Battery nominal energy", "Wh", "Battery"],
	kv: ["Motor speed constant", "KV", "Motor"],
	cost: ["Build cost", "USD", "Build"],
	duration: ["Flight time", "min", "Build"],
	range: ["Range", "m", "Build"],
	payload: ["Payload capacity", "g", "Build"],
	esc: ["ESC marked current", "A", "ESC"],
} as const;
export const comparisons = {
	gt: "Above",
	gte: "At least",
	lt: "Below",
	lte: "At most",
	eq: "Exactly",
};

export function valueFor(part: Part, metric: Limit["metric"]) {
	if (roleOf(part) !== metrics[metric][2]) return null;
	const name = part.name;
	switch (metric) {
		case "capacity":
			return part.ah ? Number((part.ah * 1000).toFixed(6)) : null;
		case "energy":
			return part.ah && part.volts
				? Number((part.ah * part.volts).toFixed(6))
				: null;
		case "voltage":
			return part.volts;
		case "cells":
			return (
				part.spec?.cells ??
				(name.match(/\b\d{1,2}S\b/gi)?.length === 1
					? Number(name.match(/\b(\d{1,2})S\b/i)?.[1])
					: null)
			);
		case "kv": {
			const kv = name.match(/\b(?:kv\s*(\d{2,6})|(\d{2,6})\s*kv)\b/i);
			return part.spec?.kv ?? (kv ? Number(kv[1] || kv[2]) : null);
		}
		case "esc": {
			const amps = name.match(/\b(\d+(?:\.\d+)?)\s*A\b/i);
			return amps ? Number(amps[1]) : null;
		}
	}
	return null;
}
export function meets(v: Part, limit: Limit) {
	const x = valueFor(v, limit.metric);
	return compare(x, limit);
}
export function compare(x: number | null, limit: Limit) {
	if (x === null) return null;
	const y = limit.value;
	return { gt: x > y, gte: x >= y, lt: x < y, lte: x <= y, eq: x === y }[
		limit.op
	];
}
export function applicable(v: Part, p: Project) {
	return (p.requirements ?? []).filter(
		(l) => metrics[l.metric][2] === roleOf(v),
	);
}

export function rank(v: Part, p: Project) {
	const checks = applicable(v, p).map((l) => meets(v, l));
	return checks.includes(false) ? 2 : checks.includes(null) ? 1 : 0;
}

export function costs(p: Project) {
	let cents = 0,
		missing = 0;
	for (const v of p.parts)
		if (v.price == null || v.currency !== "USD") missing++;
		else cents += Math.round(v.price * 100);
	return { total: cents / 100, missing };
}
export function assessment(p: Project, l: Limit, minutes: number | null) {
	if (l.metric === "duration") {
		const meets = compare(minutes, l);
		return {
			meets,
			message:
				minutes === null
					? "Missing endurance inputs"
					: `${minutes.toFixed(2)} min - ${meets ? "Meets limit" : "Outside limit"}`,
		};
	}
	if (l.metric !== "cost")
		return {
			meets: null,
			message: "Capacity model unavailable. Review manually.",
		};
	const { total, missing } = costs(p);
	const over = (l.op === "lte" || l.op === "lt") && !compare(total, l);
	const meets = over
		? false
		: missing || !p.parts.length
			? null
			: compare(total, l);
	return {
		meets,
		message: `USD ${total.toFixed(2)} known - ${over ? "Over budget" : meets === null ? "Incomplete pricing" : meets ? "Meets limit" : "Outside limit"}`,
	};
}
