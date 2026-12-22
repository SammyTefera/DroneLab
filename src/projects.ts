import { type Part, type Project, project } from "./model.ts";
export function migrate(input: unknown): Project {
	const p = project.parse(input);
	return { ...p, schemaVersion: 2 };
}
export function duplicate(
	p: Project,
	uuid = () => crypto.randomUUID(),
): Project {
	const ids = new Map(p.parts.map((v) => [v.id, uuid()]));
	const ref = (id: string) => ids.get(id) ?? id;
	return migrate({
		...p,
		name: `${p.name.slice(0, 74)} copy`,
		createdAt: undefined,
		updatedAt: undefined,
		parts: p.parts.map((v) => ({
			...v,
			id: ref(v.id),
			from: v.from ? ref(v.from) : null,
			signal: v.signal ? ref(v.signal) : null,
		})),
		connections: p.connections?.map((e) => ({
			...e,
			id: uuid(),
			a: ref(e.a),
			b: ref(e.b),
		})),
	});
}
export function disconnect(p: Project, v: Part, replacement?: Part): Project {
	return {
		...p,
		parts: p.parts.flatMap((c) =>
			c.id === v.id
				? replacement
					? [{ ...replacement, from: null, signal: null }]
					: []
				: [
						{
							...c,
							from: c.from === v.id ? null : c.from,
							signal: c.signal === v.id ? null : c.signal,
						},
					],
		),
		connections: p.connections?.filter((e) => e.a !== v.id && e.b !== v.id),
	};
}
export function stamp(p: Project, time = Date.now()): Project {
	return {
		...p,
		schemaVersion: 2,
		createdAt: p.createdAt ?? time,
		updatedAt: time,
	};
}

const missions: [RegExp, string][] = [
	[/\binspect(?:ion|ions|ing|s)?\b/, "Inspection"],
	[/\bsearch (?:and |& )?rescue\b|\brescue\b/, "Search and rescue"],
	[/\bmap(?:ping|s)?\b|photogrammetry/, "Mapping"],
	[/survey/, "Survey"],
	[/deliver|cargo/, "Delivery"],
	[/agricultur|crop|farming/, "Agricultural"],
	[/rac(?:ing|e)\b/, "Racing"],
	[/cinem|video|film/, "Cinema"],
	[/photograph|photos/, "Photography"],
	[/monitor|surveillance/, "Monitoring"],
	[/freestyle/, "Freestyle"],
	[/long[ -]range/, "Long-range"],
	[/\bfpv\b/, "FPV"],
];

export function promptName(brief: string, projects: Project[]) {
	const text = brief.toLowerCase();
	const mission = missions.find(([test]) => test.test(text))?.[1];
	const type = /underwater|\brov\b/.test(text)
		? "ROV"
		: /fixed[ -]wing/.test(text)
			? "fixed wing"
			: (text.match(
					/\b(?:helicopter|tricopter|hexacopter|octocopter|quadcopter)\b/,
				)?.[0] ?? "drone");
	const words = text
		.match(/[\p{L}\p{N}]+/gu)
		?.filter(
			(w) =>
				w.length > 2 &&
				!/^(?:want|need|like|with|can|for|that|the|and|this|build|design|make|please|would|should|could|create|myself|fly|flying|drone|uav|aircraft|able|which|have|has|some|very|help)$/.test(
					w,
				),
		)
		.slice(0, 2)
		.join(" ");
	const raw = mission
		? `${mission} ${type}`
		: type === "drone" && words
			? `${words.slice(0, 32)} drone`
			: type === "ROV"
				? "Underwater ROV"
				: type;
	const base = raw[0].toUpperCase() + raw.slice(1);
	const taken = new Set(projects.map((p) => p.name.toLowerCase()));
	let name = base;
	for (let i = 2; taken.has(name.toLowerCase()); i++)
		name = `${base} (${i})`;
	return name;
}
