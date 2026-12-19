import { empirical } from "./bench.ts";
import { distribution, validate } from "./checks.ts";
import { family, roleOf } from "./directory.ts";
import { analyze, fmt, type Project } from "./model.ts";
import { flight, type Metric, metrics } from "./physics.ts";
import { paths } from "./wires.ts";
export function csv(rows: unknown[][]) {
	return rows
		.map((row) =>
			row
				.map(
					(cell) =>
						'"' +
						String(cell ?? "")
							.replace(/^[\s]*[=+@-]/, "'$&")
							.replaceAll('"', '""') +
						'"',
				)
				.join(","),
		)
		.join("\r\n");
}
export function download(name: string, data: string, type = "text/plain") {
	const anchor = document.createElement("a");
	anchor.href = URL.createObjectURL(new Blob([data], { type }));
	anchor.download = name;
	anchor.click();
	setTimeout(() => URL.revokeObjectURL(anchor.href), 5000);
}
export function table(p: Project) {
	return [
		["Source", "Destination", "Type", "Label", "Notes"],
		...paths(p).links.map((e) => [
			e.from.alias || e.from.name,
			e.to.alias || e.to.name,
			e.signal ? "Signal" : "Power",
			e.label,
			e.detail,
		]),
	];
}
export function bom(p: Project) {
	const groups = new Map<string, Project["parts"]>();
	for (const v of p.parts) {
		const k = JSON.stringify([
			v.name,
			v.kind,
			v.role,
			v.origin,
			v.mass,
			v.spec,
			v.volts,
			v.amps,
			v.diameter,
		]);
		const rows = groups.get(k) ?? [];
		rows.push(v);
		groups.set(k, rows);
	}
	return Array.from(groups.values(), (group) => ({
		v: group[0],
		qty: group.length,
		total: group[0].mass === null ? null : group[0].mass * group.length,
	}));
}
export function breakdown(p: Project) {
	const result = new Map<string, { mass: number; unknown: number }>();
	for (const v of p.parts) {
		const key = roleOf(v);
		const row = result.get(key) ?? { mass: 0, unknown: 0 };
		if (v.mass === null) row.unknown++;
		else row.mass += v.mass;
		result.set(key, row);
	}
	return [...result.entries()];
}
export function difference(a: Project, b: Project) {
	const old = analyze(a),
		current = analyze(b);
	const added = b.parts.filter((v) => !a.parts.some((t) => t.id === v.id));
	const removed = a.parts.filter((v) => !b.parts.some((t) => t.id === v.id));
	const changed = a.parts.filter((v) =>
		b.parts.some(
			(t) => t.id === v.id && JSON.stringify(t) !== JSON.stringify(v),
		),
	);
	return [
		`Added ${added.length}, removed ${removed.length}, changed ${changed.length}`,
		`Mass g ${fmt(old.mass)} → ${fmt(current.mass)} · CG mm ${old.cg?.map(fmt) ?? "?"} → ${current.cg?.map(fmt) ?? "?"}`,
		`Links ${paths(a).links.length} → ${paths(b).links.length} · ideal W ${fmt(flight(a).ideal)} → ${fmt(flight(b).ideal)}`,
		`Failed checks ${validate(a).filter((x) => x.status === "Fail").length} → ${validate(b).filter((x) => x.status === "Fail").length}`,
	].join("\n");
}
export function residual(m: number, p: number) {
	return { error: m - p, ape: m ? Math.abs((m - p) / m) * 100 : null };
}
export function reportText(p: Project) {
	const a = analyze(p),
		f = flight(p);
	return [
		`# ${p.name}`,
		p.description ?? p.brief ?? "",
		family(p),
		`CG mm ${a.cg?.map(fmt) ?? "unknown"}`,
		"## Parts and placement (mm)",
		...p.parts.map(
			(v) =>
				`- ${v.origin} / ${v.alias ?? ""} ${v.name} / ${fmt(v.mass)} g / [${v.x}, ${v.y}, ${v.z}] ${v.spec?.source ?? ""}`,
		),
		"## Connections",
		...table(p)
			.slice(1)
			.map((r) => r.join(" / ")),
		"## Rail budgets",
		...distribution(p).map(
			(r) =>
				`${r.source.name} · ${r.known} A known · ${r.unknown} unknown · ${fmt(r.watts)} W`,
		),
		"## Preliminary performance",
		JSON.stringify(p.options ?? {}),
		p.dataset
			? JSON.stringify({
					source: p.dataset.source,
					conditions: p.dataset.conditions,
					...empirical(p, p.dataset),
				})
			: "No empirical series",
		...Object.entries(metrics).map(
			([key, [title, unit, method]]) =>
				`- ${title} ${fmt(f[key as Metric])} ${unit} (${method})`,
		),
		"## Review",
		...a.issues,
		...validate(p)
			.filter((x) => x.status !== "Pass")
			.map((x) => `- ${x.status} ${x.rule} ${x.message}`),
		...(p.review ?? []),
		"## Observations",
		...(p.observations ?? []).map(
			(o) =>
				`${o.title} · ${o.date} · predicted ${o.predicted}, measured ${o.measured} ${o.unit}, error ${fmt(o.measured - o.predicted)}`,
		),
		...(p.data?.rows.map(
			([x, y]) => `${p.data?.label} · ${x} predicted / ${y} measured W`,
		) ?? []),
		"Preliminary estimates only. Missing values are unavailable. No flight certification.",
	].join("\n\n");
}
