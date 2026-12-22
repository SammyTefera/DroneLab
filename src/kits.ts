import { lightXL5, xl5 } from "./fpv.ts";
import type { Part } from "./model.ts";

export type Item = Pick<Part, "kind" | "name"> &
	Partial<
		Pick<
			Part,
			| "mass"
			| "diameter"
			| "volts"
			| "ah"
			| "role"
			| "spec"
			| "price"
			| "currency"
		>
	> & { url?: string };
export type Kit = {
	id: string;
	name: string;
	purpose: string;
	base: string;
	total: number;
	span: number;
	items: Item[];
	notes: string;
	extras: string;
};
const beta = "https://betafpv.com/products/";
const bit = "https://www.bitcraze.io/products/";
function air(version: "Racing" | "Freestyle" | "Air75"): Kit {
	const large = version === "Air75",
		race = version === "Racing";
	const model = large ? "Air75" : "Air65";
	const motor = large ? 1.8 : race ? 1.47 : 1.45;
	const prop = (large ? 1.02 : race ? 0.74 : 0.67) / 4;
	const dry = large ? 21 : 17.3;
	const battery = large ? 12.2 : 8.3;
	// Account for the canopy, leads and hardware without adding them twice.
	const structure = Number((dry - 4 * (motor + prop) - 3.6 - 1.45).toFixed(3));
	return {
		id: version,
		name: large ? "BETAFPV Air75 5IN1" : `BETAFPV Air65 ${version}`,
		purpose: large
			? "75 mm analog FPV with a larger 450 mAh pack."
			: race
				? "Indoor racing with 27,000 KV motors."
				: "Indoor freestyle with 23,000 KV motors.",
		base: `${beta + model.toLowerCase()}-brushless-whoop-quadcopter`,
		total: dry + battery,
		span: large ? 75 : 65,
		items: [
			{
				kind: "Frame",
				name: `${model} frame, Air canopy & hardware`,
				mass: structure,
			},
			{
				kind: "Battery",
				name: `LAVA 1S ${large ? 450 : 300} mAh 75C BT2.0`,
				mass: battery,
				volts: 3.8,
				ah: large ? 0.45 : 0.3,
				url: large
					? `${beta}lava-1s-450mah-75c-battery-4pcs`
					: `${beta}lava-1s-300mah-75c-battery-5pcs`,
			},
			{
				kind: "Controller",
				name: "Air Brushless FC 5IN1 · ELRS 2.4 GHz",
				mass: 3.6,
				url: `${beta}air-brushless-flight-controller`,
			},
			{
				kind: "Camera",
				name: "BETAFPV C03",
				mass: 1.45,
				url: `${beta}c03-fpv-micro-camera`,
			},
			{
				kind: "Motor",
				name: large
					? "0802SE 23000KV"
					: race
						? "0702SE II 27000KV"
						: "0702SE II 23000KV",
				mass: motor,
				url:
					beta +
					(large
						? "0802se-22000kv-brushless-motors"
						: "0702-ii-brushless-motors"),
			},
			{
				kind: "Propeller",
				name: large
					? "Gemfan 40 mm 2-blade white"
					: race
						? "Gemfan 1219S 3-blade"
						: "HQ 31 mm Ultralight 3-blade",
				diameter: large ? 40 : 31,
				mass: prop,
				url:
					beta +
					(large
						? "gemfan-40mm-2-blade-propellers-1-0mm-shaft-4pcs"
						: race
							? "gemfan-1219s-3-blade-propellers-1-0mm-shaft"
							: "hq-31mm-ultralight-3-blade-propellers-1-0mm-shaft"),
			},
		],
		notes: `${dry} g dry plus one pack. Frame group weight is the remainder after subtracting electronics, motors and props. Prop weights use one quarter of a set.`,
		extras:
			"The aircraft includes the listed onboard components except the battery. Also needed for FPV: a 2.4 GHz ELRS transmitter, analog 5.8 GHz goggles and a BT2.0 1S LiHV charger.",
	};
}
const decks: Record<string, Item> = {
	flow: {
		kind: "Load",
		name: "Flow deck v2",
		mass: 1.6,
		url: `${bit}flow-deck-v2/`,
	},
	range: {
		kind: "Load",
		name: "Multi-ranger deck",
		mass: 2.3,
		url: `${bit}multi-ranger-deck/`,
	},
	light: {
		kind: "Load",
		name: "LED-ring deck",
		mass: 3.3,
		url: `${bit}led-ring-deck/`,
	},
	vision: {
		kind: "Camera",
		name: "AI deck 1.1",
		mass: 4.4,
		url: `${bit}ai-deck/`,
	},
};
function nano(id: string, purpose: string, keys: string[]): Kit {
	const addons = keys.map((k) => decks[k]);
	return {
		id,
		name: "Bitcraze Crazyflie 2.1+",
		purpose,
		base: `${bit}crazyflie-2-1-plus/`,
		span: 92,
		total: 29 + addons.reduce((n, d) => n + (d.mass ?? 0), 0),
		items: [
			{
				kind: "Frame",
				name: "Crazyflie 2.1+ mounts & battery holder",
				url: "https://store.bitcraze.io/products/crazyflie-2-1-plus",
			},
			{ kind: "Controller", name: "Crazyflie 2.1 control board" },
			{
				kind: "Battery",
				name: "Bitcraze 250 mAh LiPo",
				ah: 0.25,
				volts: 3.7,
				mass: 7.1,
				url: "https://store.bitcraze.io/products/250mah-lipo-battery",
			},
			{ kind: "Motor", name: "Bitcraze 7 mm DC coreless", mass: 2.7 },
			{
				kind: "Propeller",
				name: "Bitcraze 47-17",
				diameter: 47,
				mass: 0.3,
				url: "https://store.bitcraze.io/products/propeller-47-17-black",
			},
			...addons,
		],
		notes:
			"29 g stock takeoff weight includes the battery and installed parts. Deck masses are added separately. Spare parts are excluded.",
		extras:
			"The base kit includes the board, mounts, battery, motors and props. Add the listed decks and a Crazyradio 2.0 for computer control. Programming is separate.",
	};
}
export const kits: Kit[] = [
	xl5,
	lightXL5,
	air("Racing"),
	air("Freestyle"),
	air("Air75"),
	nano("learn", "Optical flow and height sensing for indoor practice.", [
		"flow",
	]),
	nano("range", "Indoor optical flow and five-direction distance sensing.", [
		"flow",
		"range",
	]),
	nano("light", "Programmable lighting for indoor light painting.", ["light"]),
	nano("vision", "Onboard image processing for computer vision experiments.", [
		"vision",
	]),
	{
		id: "photo",
		name: "DJI Neo",
		purpose:
			"Compact 4K/30 video and everyday photos with an integrated camera.",
		base: "https://www.dji.com/neo/specs",
		total: 135,
		span: 100,
		items: [
			{ kind: "Frame", name: "DJI Neo airframe" },
			{ kind: "Controller", name: "DJI Neo integrated electronics" },
			{ kind: "Camera", name: "DJI Neo 4K camera & gimbal" },
			{
				kind: "Battery",
				name: "DJI Neo Intelligent Flight Battery",
				mass: 45,
				volts: 7.3,
				ah: 1.435,
			},
			{ kind: "Motor", name: "DJI Neo integrated motor" },
			{ kind: "Propeller", name: "DJI Neo propeller" },
		],
		notes:
			"Approximate stock takeoff weight, including one battery. Placement is illustrative. Rotor spacing is not verified.",
		extras:
			"Complete aircraft, not a DIY kit. Integrated components are listed for reference. Use DJI Fly on a compatible phone and a USB-C charging source.",
	},
];

export function suggest(text: string) {
	const q = text.toLowerCase();
	const choices: string[] = [];
	if (
		/\b(weapon|explosive|bomb|attack|surveillance|payload|delivery|cargo|agricultur\w*|spray\w*|hex\w*|octo\w*|mapping|lidar|thermal|survey\w*|long[ -]?range|heavy|cinelifter|gopro|8k|inspection|underwater|waterproof|fixed[ -]?wing|vtol)\b/.test(
			q,
		)
	)
		return [];
	if (/\b(race|racer|races|racing|fast|speed|racing drone)\b/.test(q))
		choices.push("Racing");
	if (/air65|65\s*mm|freestyle|acrobat|tricks|flips|stunt/.test(q))
		choices.push("Freestyle");
	if (/air75|75\s*mm|tiny\s*whoop|\bfpv\b|whoop/.test(q)) choices.push("Air75");
	if (/obstacle|proximity|ranging|avoidance|distance sens/.test(q))
		choices.push("range");
	if (/light painting|\bleds?\b|light show/.test(q)) choices.push("light");
	if (
		/computer vision|image processing|machine learning|\bai\b|object recognition/.test(
			q,
		)
	)
		choices.push("vision");
	if (
		/photo|picture|selfies?|follow me|film|cinema|video|record|camera|vlog|selfie|4k|footage|travel/.test(
			q,
		)
	)
		choices.push("photo");
	if (
		/indoor|learn|beginner|crazyflie|novice|education|classroom|program|coding|python|hover|robot|practice|first drone|starter|micro drone/.test(
			q,
		)
	)
		choices.push("learn");
	return kits
		.filter((k) => choices.includes(k.id))
		.sort((a, b) => choices.indexOf(a.id) - choices.indexOf(b.id));
}
