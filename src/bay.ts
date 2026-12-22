import { productFacts, roleOf, scheme } from "./directory.ts";
import type { Part } from "./model.ts";

type Size = { width: number; length: number; height: number };
export type Slot = Size & {
	x: number;
	y: number;
	h: number;
	estimated: boolean;
};
const size = (width: number, length: number, height: number) => ({
	width,
	length,
	height,
});
export function envelope(v: Part) {
	const s = v.spec;
	if (s?.width && s.length && s.height)
		return size(s.width, s.length, s.height);
	if (v.origin === "Holybro" && /^Pixhawk 6C (Plastic|Aluminum)$/.test(v.name))
		return size(44, 84.8, 12.4);
	// Only unambiguous, single rectangular dimensions, never an antenna or mounting pattern.
	const dims = (productFacts(v)?.facts ?? []).filter((f) =>
		/^(dimensions?|size)\s*[:-]/i.test(f),
	);
	if (dims.length !== 1) return;
	const m = dims[0].match(
		/^(?:dimensions?|size)\s*[:-]\s*([\d.]+)\s*(?:mm)?\s*[x×*]\s*([\d.]+)\s*(?:mm)?\s*[x×*]\s*([\d.]+)\s*mm\s*$/i,
	);
	if (m?.slice(1).every((x) => Number(x) > 0)) return size(+m[2], +m[1], +m[3]);
}

// Illustration bounds only. These must never become catalog ratings or physical measurements.
function illustration(v: Part) {
	switch (roleOf(v)) {
		case "Battery":
			return size(44, 100, 29);
		case "Flight controller":
			return size(36, 40, 12);
		case "ESC":
			return size(40, 40, 10);
		case "Power module":
		case "Distributor":
			return size(28, 46, 12);
		case "Compute":
			return size(65, 85, 24);
		case "Receiver":
			return size(18, 31, 8);
		case "Navigation":
			return size(38, 38, 16);
		default:
			return size(25, 32, 14);
	}
}
function template(platform: string, name: string) {
	if (/X500 V2/i.test(name)) return size(132, 132, 28);
	if (/X650/i.test(name)) return size(148, 148, 32);
	if (scheme(platform) === "wing") return size(52, 268, 42);
	if (/FPV|cinewhoop/i.test(platform)) return size(90, 145, 27);
	if (scheme(platform) === "special") return size(104, 180, 48);
	return size(124, 154, 32);
}
export function packBay(
	parts: Part[],
	platform: string,
	pads: Map<string, unknown>,
	scale = 1,
) {
	const frame = parts.find((v) => v.kind === "Frame");
	const input = frame?.spec?.bay;
	const target = template(platform, frame?.name ?? "");
	const bounds = input
		? size(input.width * scale, input.length * scale, input.height * scale)
		: target;
	for (const axis of ["width", "length", "height"] as const) {
		const outer = frame?.spec?.[axis];
		if (outer) bounds[axis] = Math.min(bounds[axis], outer * scale);
	}
	// Published outer plate dimensions bound the usable space, but do not
	// account for fasteners or cable routing. https://holybro.com/products/x500-v2-kits
	if (frame?.name === "Holybro X500 V2 frame") {
		bounds.width = Math.min(bounds.width, 144 * scale);
		bounds.length = Math.min(bounds.length, 144 * scale);
		bounds.height = Math.min(bounds.height, 28 * scale);
	}
	if (frame?.name === "Holybro X650 frame") {
		bounds.width = Math.min(bounds.width, 160 * scale);
		bounds.length = Math.min(bounds.length, 160 * scale);
	}
	const gap = input ? input.gap * scale : 3;
	const placed = new Map<string, Slot>();
	const unplaced = new Map<string, string>();
	const external = new Set<string>();
	const outside = new Map<string, { x: number; y: number; h: number }>();
	let servo = 0,
		antenna = 0,
		pack = 0;
	const internalBattery =
		input?.internalBattery ?? scheme(platform) !== "rotor";
	const waiting = new Set<string>();
	const fixedPosition = (v: Part) =>
		Boolean(v.x || v.y || v.z) && !(roleOf(v) === "ESC" && !v.spec?.width);
	const candidates = parts.flatMap((v) => {
		const role = roleOf(v);
		if (["Ground equipment", "Charger", "Radio spares"].includes(role)) {
			external.add(v.id);
			return [];
		}
		if (v.kind === "Frame") return [];
		if (!frame) {
			unplaced.set(v.id, "No frame selected");
			return [];
		}
		if (
			scheme(platform) === "wing" &&
			role === "Actuator" &&
			/control surface/i.test(v.name)
		) {
			if (servo >= 4) unplaced.set(v.id, "Additional servo mount required");
			else {
				external.add(v.id);
				outside.set(v.id, {
					x: (servo % 2 ? 1 : -1) * (servo < 2 ? 210 : 112),
					y: -18,
					h: 18,
				});
				servo++;
			}
			return [];
		}
		if (role === "Antenna") {
			if (antenna >= 2) unplaced.set(v.id, "Additional antenna mount required");
			else {
				external.add(v.id);
				outside.set(v.id, {
					x: (antenna++ ? 1 : -1) * bounds.width * 0.35,
					y: -bounds.length / 2 - 9,
					h: 29,
				});
			}
			return [];
		}
		if (v.kind === "Battery" && !internalBattery) {
			if (pack++ > 0) unplaced.set(v.id, "Separate battery tray required");
			else if (
				(v.spec?.width ?? 0) * scale > bounds.width ||
				(v.spec?.length ?? 0) * scale > Math.max(166, bounds.length)
			)
				unplaced.set(v.id, "Pack exceeds illustrative tray");
			else external.add(v.id);
			return [];
		}
		if (
			v.kind === "Motor" ||
			v.kind === "Propeller" ||
			pads.has(v.id) ||
			v.kind === "Camera"
		) {
			external.add(v.id);
			return [];
		}
		const exact = envelope(v);
		const box = exact
			? size(exact.width * scale, exact.length * scale, exact.height * scale)
			: illustration(v);
		for (const key of ["width", "length", "height"] as const) {
			const measure = v.spec?.[key];
			if (measure) box[key] = measure * scale;
		}
		if (!exact) waiting.add(v.id);
		if (v.rotation?.some(Boolean)) {
			unplaced.set(v.id, "Review rotated envelope");
			return [];
		}
		return [{ v, ...box, estimated: !exact }];
	});
	// Largest footprints first, then test the free corners along each occupied edge.
	candidates.sort(
		(a, b) =>
			Number(fixedPosition(b.v)) - Number(fixedPosition(a.v)) ||
			Number(a.estimated) - Number(b.estimated) ||
			b.width * b.length - a.width * a.length,
	);
	for (const { v, width, length, height, estimated } of candidates) {
		const w = bounds.width / 2,
			l = bounds.length / 2;
		if (
			width + 2 * gap > bounds.width ||
			length + 2 * gap > bounds.length ||
			height + 2 * gap > bounds.height
		) {
			unplaced.set(v.id, "Envelope exceeds compartment or clearance");
			continue;
		}
		const existing = [...placed.values()];
		const xs = [
			-w + gap + width / 2,
			...existing.map((r) => r.x + (r.width + width) / 2 + gap),
		];
		const ys = [
			-l + gap + length / 2,
			...existing.map((r) => r.y + (r.length + length) / 2 + gap),
		];
		let slot: Slot | undefined;
		const fixed = fixedPosition(v);
		const h = fixed ? v.z : 0;
		outer: for (const y of fixed ? [v.y] : ys)
			for (const x of fixed ? [v.x] : xs) {
				if (
					Math.abs(x) + width / 2 + gap > w + 1e-6 ||
					Math.abs(y) + length / 2 + gap > l + 1e-6 ||
					Math.abs(h) + height / 2 + gap > bounds.height / 2 + 1e-6
				)
					continue;
				if (
					existing.some(
						(r) =>
							Math.abs(x - r.x) < (width + r.width) / 2 + gap - 1e-6 &&
							Math.abs(y - r.y) < (length + r.length) / 2 + gap - 1e-6 &&
							Math.abs(h - r.h) < (height + r.height) / 2 + gap - 1e-6,
					)
				)
					continue;
				slot = { x, y, h, width, length, height, estimated };
				break outer;
			}
		if (slot) placed.set(v.id, slot);
		else
			unplaced.set(
				v.id,
				fixed
					? "Position conflicts with bay or another component"
					: "No free mounting footprint found",
			);
	}
	return {
		placed,
		outside,
		internalBattery,
		unplaced,
		waiting,
		external,
		bounds,
		gap,
		measured: !!input,
	};
}

export function displayScale(parts: Part[], shown: Part[]) {
	const i = parts.findIndex(
		(v) => v.kind === "Motor" && Math.hypot(v.x, v.y) > 0,
	);
	return i < 0
		? 1
		: Math.hypot(shown[i].x, shown[i].y) / Math.hypot(parts[i].x, parts[i].y);
}
