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
