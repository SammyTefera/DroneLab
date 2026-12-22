import { displayScale } from "./bay.ts";
import { family, roleOf } from "./directory.ts";
import { displayParts, type Part, type Project } from "./model.ts";
import { mounts } from "./mounts.ts";
import { paths } from "./wires.ts";
export const phases = [
	["Frame", "Check frame drawings, mounting hardware and fastener clearance."],
	["Propulsion", "Review motor mounts and clearance with propellers removed."],
	[
		"Equipment",
		"Compare each envelope with its mounting location. Leave the battery disconnected.",
	],
	[
		"Harness",
		"Trace each route against both endpoint drawings. Check isolation, strain relief, polarity and current limits.",
	],
	[
		"Clearance review",
		"Review rotor disks, fasteners and center of gravity. Resolve open issues before proceeding.",
	],
];
export function phase(v: Part) {
	if (v.kind === "Frame") return 0;
	if (v.kind === "Motor" || roleOf(v) === "ESC") return 1;
	if (v.kind === "Propeller") return 4;
	if (roleOf(v) === "Harness") return 3;
	return 2;
}
export function routes(p: Project) {
	const shown = displayParts(p.parts),
		scale = displayScale(p.parts, shown);
	const layout = mounts(shown, family(p), p.connections, scale);
	return paths(p).links.map((edge) => {
		const cable = layout.cables.find((t) => t.edge.id === edge.id);
		const length = cable?.path.reduce((sum, b, i, path) => {
			const a = path[i - 1];
			return i ? sum + Math.hypot(b.x - a.x, b.y - a.y, b.h - a.h) : sum;
		}, 0);
		return {
			edge,
			mm:
				layout.frame && length && scale > 0 ? Math.round(length / scale) : null,
			points: cable?.path,
		};
	});
}
export function supplies(p: Project) {
	const kinds = new Set(p.parts.map(roleOf));
	return [
		kinds.has("Airframe") && "Mounting screws, spacers and vibration isolation",
		kinds.has("Battery") &&
			"Battery restraint, compatible charger and mating connector",
		kinds.has("Propeller") && "Matching rotor retention hardware",
		paths(p).links.length > 0 &&
			"Rated conductors, connector contacts, insulation and strain relief",
		kinds.has("Receiver") && "Compatible transmitter and antenna mounts",
	].filter((s): s is string => !!s);
}
