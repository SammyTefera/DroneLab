import type { Part } from "./model.ts";
import evidence from "./productFacts.json" with { type: "json" };
import records from "./products.json" with { type: "json" };

const references = new Map<string, { facts: string[]; mass?: number }>(
	Object.entries(evidence),
);
export function productFacts(part: Part) {
	return part.origin === "Directory" ? references.get(part.name) : undefined;
}
export const platforms: Record<string, number> = {
	Quadcopter: 4,
	Tricopter: 3,
	Hexacopter: 6,
	Octocopter: 8,
	Bicopter: 2,
	"Coaxial X8": 8,
	"Coaxial Y6": 6,
	Dodecacopter: 12,
	Cinewhoop: 4,
	"FPV quad": 4,
	"Fixed wing": 1,
	"Twin-engine wing": 2,
	"Flying wing": 1,
	Glider: 0,
	"Quadplane VTOL": 5,
	Tiltrotor: 2,
	Tailsitter: 2,
	Helicopter: 2,
	"Single rotor": 1,
	Airship: 2,
	"Surface vessel": 2,
	"Underwater ROV": 6,
	"Ground rover": 4,
	Custom: 4,
};
export function family(p: { airframe?: string; n: number }) {
	return (
		p.airframe ??
		{ 4: "Quadcopter", 6: "Hexacopter", 8: "Octocopter" }[p.n] ??
		"Custom"
	);
}
export function scheme(name: string) {
	if (/wing|quadplane|tiltrotor|tailsitter|glider/i.test(name)) return "wing";
	if (/rover|vessel|rov|airship|helicopter|single rotor|custom/i.test(name))
		return "special";
	return "rotor";
}
export function placement(
	name: string,
	count: number,
	i: number,
	radius: number,
) {
	const coax = name.includes("Coaxial");
	const arms = coax ? count / 2 : count;
	const j = coax ? Math.floor(i / 2) : i;
	const angle =
		(2 * j * Math.PI) / arms +
		(name === "Tricopter" && count === 3 ? Math.PI / 6 : Math.PI / arms);
	const z = coax && i % 2 ? -45 : 0;
	if (name === "Helicopter" && count === 2)
		return { x: 0, y: i ? -radius : 0, z };
	if (name === "Quadplane VTOL" && i === 4) return { x: 0, y: -radius, z };
	if (scheme(name) === "wing" && count < 4)
		return {
			x: count === 1 ? 0 : (i ? 1 : -1) * radius * 0.7,
			y: radius * (count === 1 ? 0.78 : 0.45),
			z,
		};
	const rad = name === "Quadplane VTOL" ? ((2 * i + 1) * Math.PI) / 4 : angle;
	return {
		x: Number((radius * Math.cos(rad)).toFixed(8)) || 0,
		y: Number((radius * Math.sin(rad)).toFixed(8)) || 0,
		z,
	};
}
export function category(role: string): Part["kind"] {
	switch (role) {
		case "Airframe":
			return "Frame";
		case "Flight controller":
			return "Controller";
		case "Motor":
		case "Propeller":
		case "Camera":
		case "Battery":
			return role;
		default:
			return "Load";
	}
}
export function roleOf(v: Part) {
	return (
		v.role ??
		(
			{ Frame: "Airframe", Controller: "Flight controller" } as Record<
				string,
				string
			>
		)[v.kind] ??
		v.kind
	);
}
export const products = new Map(
	records.map(([name, maker, role, url]) => [name, { name, maker, role, url }]),
);
function originalRatings(name: string, role: string) {
	const mass: Record<string, number> = {
		"PM02 V3 Power Module (12S)": 20,
		"Tekko32 F4 45A ESC (AM32)": 5.8,
		"Flow deck v2": 1.6,
		"Multi-ranger deck": 2.3,
		"LED-ring deck": 3.3,
		"AI-deck 1.1": 4.4,
		"250mAh LiPo battery": 7.1,
	};
	const mah = role === "Battery" ? name.match(/(\d+(?:\.\d+)?)\s*mAh/i) : null;
	const mm = role === "Propeller" ? name.match(/\b(\d{2,3})\s*mm\b/i) : null;
	return {
		mass: mass[name] ?? null,
		ah: mah ? Number(mah[1]) / 1000 : null,
		diameter: mm ? Number(mm[1]) : null,
	};
}
// Single product weights from the corresponding local productFacts rows.
// Includes TPU on the Volador, antenna on RP1 and short leads on Sword.
const listed: Record<string, number> = {
	"LAVA 4S 850mAh LiPo Battery": 98,
	"Volador VX5 FPV Freestyle T700 Frame Kit": 199.5,
	"RP1 V2 ExpressLRS 2.4ghz Nano Receiver": 2.2,
	"Sword 2207 6S FPV Motor": 38,
	"HQProp R38 HeadsUp Racing 5.1x3.8x3 Propeller (Set of 4 - Yellow)": 4.4,
	"Tekko32 F4 4in1 50A ESC(AM32)": 13.8,
};
export function ratings(name: string, role: string) {
	const previous = originalRatings(name, role);
	return {
		...previous,
		mass: previous.mass ?? references.get(name)?.mass ?? listed[name] ?? null,
	};
}
export function directoryMatch(c: Part) {
	const entry = products.get(c.name);
	if (!entry || entry.role !== c.role || c.kind !== category(entry.role))
		return false;
	const spec = ratings(entry.name, entry.role);
	return (
		c.ah === spec.ah &&
		c.diameter === spec.diameter &&
		(c.mass === spec.mass ||
			c.mass === originalRatings(entry.name, entry.role).mass) &&
		[c.thrust, c.volts, c.min, c.max, c.amps].every((v) => v === null)
	);
}
