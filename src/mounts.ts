import { displayScale, packBay } from "./bay.ts";
import { family, roleOf, scheme } from "./directory.ts";
import type { Part, Project } from "./model.ts";
import { displayParts } from "./model.ts";
import { paths } from "./wires.ts";

// Illustration coordinates only. X and Y follow the plan, H is height above the arm.
type Point = { x: number; y: number; h: number };
const hub: Point = { x: 0, y: 0, h: 14 };
const length = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function along(path: Point[], fraction: number) {
	const distances = path.slice(1).map((p, i) => length(path[i], p));
	let left = distances.reduce((a, b) => a + b, 0) * fraction;
	for (const [i, d] of distances.entries()) {
		if (d > 0 && left <= d) {
			const a = path[i],
				b = path[i + 1],
				t = left / d;
			return {
				x: a.x + (b.x - a.x) * t,
				y: a.y + (b.y - a.y) * t,
				h: a.h + (b.h - a.h) * t,
				angle: Math.atan2(b.y - a.y, b.x - a.x),
				segment: i,
			};
		}
		left -= d;
	}
	return {
		...path[path.length - 1],
		angle: 0,
		segment: Math.max(0, path.length - 2),
	};
}

export const sharedEsc = (name: string) => /4[ -]?in[ -]?1/i.test(name);
export function spar(x: number, y: number, z: number, wing: boolean) {
	const path = [hub];
	if (wing && x && y) path.push({ ...hub, x });
	path.push({ x, y, h: 14 + z });
	return path;
}
export function mounts(
	parts: Part[],
	platform: string,
	connections?: Project["connections"],
	scale = 1,
) {
	const motors = parts.filter((v) => v.kind === "Motor");
	const frame = parts.find((v) => v.kind === "Frame");
	const routes = frame ? paths({ parts, connections }).links : [];
	const arms = new Map<string, Point[]>();
	const branches = new Map<string, Point[]>();
	const pads = new Map<string, ReturnType<typeof along>>();
	const deck = new Map<string, Point>();
	const wing = scheme(platform) === "wing";
	for (const m of motors) {
		const path = spar(m.x, m.y, m.z, wing);
		arms.set(m.id, path);
		const lengthToMotor = path
			.slice(1)
			.reduce((d, p, i) => d + length(path[i], p), 0);
		const foot = along(
			path,
			1 - Math.min(0.15, 22 / Math.max(1, lengthToMotor)),
		);
		// End at the motor mounting shoe, below the spinning bell.
		branches.set(m.id, [
			...path.slice(0, foot.segment + 1),
			{ ...foot, h: foot.h - 4 },
		]);
	}

	const assigned = new Set<string>();
	const motorByEsc = new Map<string, Part[]>();
	for (const { from, to } of routes) {
		if (to.kind !== "Motor" || roleOf(from) !== "ESC") continue;
		const list = motorByEsc.get(from.id) ?? [];
		if (!list.includes(to)) list.push(to);
		motorByEsc.set(from.id, list);
	}
	for (const v of parts) {
		if (v.kind !== "Load") continue;
		if (roleOf(v) === "ESC" && !sharedEsc(v.name)) {
			const driven = motorByEsc.get(v.id) ?? [];
			const motor = driven.length === 1 ? driven[0] : undefined;
			const path = motor && arms.get(motor.id);
			if (
				motor &&
				path &&
				!assigned.has(motor.id) &&
				Math.hypot(motor.x, motor.y) > 135
			) {
				const pad = along(path, 0.65);
				assigned.add(motor.id);
				pads.set(v.id, pad);
				branches.set(v.id, [...path.slice(0, pad.segment + 1), pad]);
			}
		}
	}
	const bay = packBay(parts, platform, pads, scale);
	for (const [id, mount] of bay.outside) deck.set(id, mount);
	for (const [id, slot] of bay.placed)
		deck.set(id, {
			x: slot.x,
			y: slot.y,
			h: 25 + bay.bounds.height / 2 + slot.h,
		});
	const cables = routes
		.filter(
			({ from, to }) => !bay.unplaced.has(from.id) && !bay.unplaced.has(to.id),
		)
		.map((edge) => {
			const a = branches.get(edge.from.id),
				b = branches.get(edge.to.id);
			const direct =
				a &&
				b &&
				pads.has(edge.from.id) &&
				arms.has(edge.to.id) &&
				motorByEsc.get(edge.from.id)?.[0]?.id === edge.to.id;
			const path = direct
				? [a[a.length - 1], ...b.slice(a.length - 1)]
				: [...(a ?? [hub]).slice().reverse(), ...(b ?? []).slice(1)];
			const start = deck.get(edge.from.id),
				end = deck.get(edge.to.id);
			if (start) path.unshift({ ...start, h: start.h - 3 });
			if (end) path.push({ ...end, h: end.h - 3 });
			const phase =
				edge.to.kind === "Motor" &&
				!edge.signal &&
				!/coreless|brushed/i.test(edge.to.name) &&
				!edge.to.terminals?.length;
			const lanes = phase ? [-5, 0, 5] : [edge.signal ? 5 : -4];
			const axis = b ?? a;
			const tracks = lanes.map((offset) =>
				path.map((point, i) => {
					if (!axis || Math.hypot(point.x, point.y) < 75) return point;
					const prev = path[i - 1] ?? point,
						next = path[i + 1] ?? point;
					const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
					return {
						...point,
						x: point.x - Math.sin(angle) * offset,
						y: point.y + Math.cos(angle) * offset,
					};
				}),
			);
			return { edge, path, tracks, phase };
		});
	return { frame, arms, branches, pads, deck, cables, bay };
}

export function packaging(
	p: Pick<Project, "parts" | "connections" | "n" | "airframe">,
) {
	const shown = displayParts(p.parts);
	const scale = displayScale(p.parts, shown);
	const { bay } = mounts(shown, family(p), p.connections, scale);
	return { ...bay, scale };
}
