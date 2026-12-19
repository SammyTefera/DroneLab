import {
	category,
	placement,
	products,
	ratings,
	roleOf,
	scheme,
} from "./directory.ts";
import { catalog, make, type Part, project, referenceParts } from "./model.ts";

export const inventory = [
	...catalog,
	...referenceParts,
	...Array.from(products.values(), (d) =>
		make(category(d.role), d.name, {
			role: d.role,
			origin: "Directory",
			...ratings(d.name, d.role),
		}),
	),
];
const types: [RegExp, string][] = [
	[/underwater|submersible|\brov\b/, "Underwater ROV"],
	[/boat|surface vessel|catamaran/, "Surface vessel"],
	[/rover|ground vehicle/, "Ground rover"],
	[/tilt.?rotor/, "Tiltrotor"],
	[/tail.?sitter/, "Tailsitter"],
	[/vtol|quadplane/, "Quadplane VTOL"],
	[/glider|sailplane/, "Glider"],
	[/twin.?engine/, "Twin-engine wing"],
	[/flying wing/, "Flying wing"],
	[/fixed.?wing|airplane|aeroplane/, "Fixed wing"],
	[/helicopter/, "Helicopter"],
	[/blimp|airship/, "Airship"],
	[/\by6\b/, "Coaxial Y6"],
	[/\bx8\b/, "Coaxial X8"],
	[/dodeca|12.?rotor/, "Dodecacopter"],
	[/octo|eight.?rotor|8.?motor/, "Octocopter"],
	[/hexa|six.?rotor|6.?motor/, "Hexacopter"],
	[/tri.?copter/, "Tricopter"],
	[/bicopter/, "Bicopter"],
	[/cinewhoop|whoop/, "Cinewhoop"],
	[/fpv|freestyle|rac(e|ing)/, "FPV quad"],
];
export function infer(text: string) {
	const q = text.toLowerCase();
	return types.find(([r]) => r.test(q))?.[1] ?? "Quadcopter";
}
// Independently composable requirements, never a compatibility guarantee.
const features: [RegExp, string, string][] = [
	[
		/rtk|survey|precision|mapping|photogrammetr/,
		"Navigation",
		"H-RTK F9P Rover (IST8310 Compass)",
	],
	[/lidar|laser|terrain|altimeter/, "Sensor", "ST VL53L1X Lidar"],
	[/thermal|infrared|heat|night vision/, "Camera", "Thermal imaging module"],
	[/multispectral|crop|agricultur|ndvi/, "Camera", "Multispectral camera"],
	[
		/camera|video|photo|cinema|film|record|footage|picture|inspection|survey|mapping|photogrammetr|follow me/,
		"Camera",
		"Stabilized RGB camera",
	],
	[/gimbal|smooth|stabiliz|cinema/, "Actuator", "Three-axis camera gimbal"],
	[
		/vision|object detection|\bai\b|image processing/,
		"Compute",
		"Onboard vision computer",
	],
	[/sonar|bathymetr|depth sound/, "Sensor", "Acoustic depth sounder"],
	[/weather|humidity|climate/, "Sensor", "Temperature and humidity probe"],
	[
		/pollution|air quality|dust|particulate/,
		"Sensor",
		"Particulate matter sensor",
	],
	[/gas|methane|co2/, "Sensor", "Gas sampling sensor"],
	[/logg|record|data collection/, "Storage", "Removable data logger"],
	[/obstacle|avoidance|collision/, "Sensor", "Multidirectional range array"],
	[
		/\bleds?\b|light show|illumin|spotlight/,
		"Lighting",
		"Programmable lighting module",
	],
	[/parachute/, "Mechanical", "Recovery parachute"],
	[/remote id/, "Telemetry", "Remote identification module"],
	[/solar/, "Power module", "Solar array and charge controller"],
	[/radar/, "Sensor", "Radar altimeter"],
	[
		/waterproof|\brain\b|submersible|underwater/,
		"Mechanical",
		"Sealed electronics enclosure",
	],
	[/tether/, "Harness", "Tether and strain relief"],
	[/companion|raspberry|python|autonom|ros 2/, "Compute", "Companion computer"],
	[/redundan|backup battery/, "Power module", "Isolated backup supply"],
	[/loudspeaker|speaker|audio/, "Load", "Audio module"],
	[/payload|cargo|delivery/, "Mechanical", "Cargo enclosure"],
	[
		/compass|magnetometer/,
		"Sensor",
		"DroneCAN RM3100 Professional Grade Compass (IP66)",
	],
	[
		/optical flow|indoor|position hold/,
		"Sensor",
		"PMW3901 Optical Flow Sensor",
	],
	[
		/telemetry|ground station|autonom|mapping|survey/,
		"Telemetry",
		"SiK Telemetry Radio V3",
	],
];
const norm = (s: string) =>
	s
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
export type Line = { part: Part; count: number };
export function propose(text: string, type: string, n: number) {
	const q = text
			.toLowerCase()
			.replace(
				/\b(?:no|without) (?:a |an )?(gps|lidar|thermal|camera|telemetry|fpv|video|leds?|sonar|gimbal|radar)\b/g,
				"omit-$1",
			),
		normalized = ` ${norm(q.replace(/omit-\w+/g, ""))} `;
	const lines: Line[] = [];
	const fpv = /fpv|whoop|freestyle|racing/.test(q) || /FPV|whoop/.test(type);
	const wing = scheme(type) === "wing",
		rover = type === "Ground rover",
		sub = type === "Underwater ROV";
	const marine = sub || type === "Surface vessel";
	const explicit = inventory
		.filter(
			(v) =>
				v.origin !== "Synthetic" &&
				norm(v.name).length >= 4 &&
				normalized.includes(` ${norm(v.name)} `),
		)
		.sort((a, b) => b.name.length - a.name.length);
	function need(role: string, name: string, count = 1) {
		if (!count || lines.some((l) => l.part.name === name)) return;
		const candidate = inventory.find(
			(v) => v.name === name && roleOf(v) === role,
		);
		lines.push({
			part:
				candidate ?? make(category(role), name, { role, origin: "Concept" }),
			count,
		});
	}
	const size = q.match(/\b(\d{1,2}(?:\.\d)?)[ -]*(?:inches|inch|in\b|")/);
	const battery = q.match(/\b(\d{1,2})s\b/),
		capacity = q.match(/\b(\d{2,5})\s*mah/);
	const pack = [
		battery?.[0],
		capacity?.[0],
		/li.?ion/.test(q) ? "Li-ion" : "LiPo",
	]
		.filter(Boolean)
		.join(" ");
	const inches = size ? `${size[1]} inch ` : "";
	need("Airframe", `${inches + type} structure`);
	need("Battery", `${pack} battery`, /dual batter/.test(q) ? 2 : 1);
	need(
		"Flight controller",
		fpv
			? "Kakute H7"
			: sub || rover
				? "Vehicle control board"
				: "Pixhawk 6C Plastic",
	);
	need(
		"Power module",
		fpv || marine || rover
			? "Regulated control supply"
			: "PM02 V3 Power Module (12S)",
	);
	if (n > 1) need("Distributor", "Power distribution harness");
	const largeQuad =
		n === 4 &&
		!fpv &&
		!marine &&
		!rover &&
		!wing &&
		/650\s*mm|x650/i.test(text);
	if (largeQuad) {
		const frame = lines.find((r) => r.part.kind === "Frame");
		if (frame)
			frame.part = make("Frame", "Holybro X650 frame", { origin: "Concept" });
		const board = lines.find((r) => roleOf(r.part) === "Distributor");
		if (board)
			board.part = make("Load", "X650 XT60 / XT30 PDB", {
				role: "Distributor",
				origin: "Concept",
			});
	}
	if (n) {
		need(
			"ESC",
			marine || rover
				? "Reversible speed controller"
				: fpv
					? "Brushless ESC"
					: "Tekko32 F4 45A ESC (AM32)",
			n,
		);
		need(
			"Motor",
			marine
				? "Sealed thruster"
				: rover
					? "Drive motor"
					: largeQuad
						? "T-Motor MN4014 KV330"
						: `${inches}Brushless motor`,
			n,
		);
		if (!rover && !marine)
			need(
				"Propeller",
				largeQuad
					? "Gemfan 1555 carbon fiber"
					: inches +
							(type === "Helicopter" ? "Rotor blades" : "Matched propeller"),
				n,
			);
	}
	if (wing) {
		need("Actuator", "Control surface servo", type === "Flying wing" ? 2 : 4);
		need("Sensor", "High Precision DroneCAN Airspeed Sensor - DLVR");
		need("Regulator", "Dedicated servo supply");
	}
	if (!sub)
		need(
			"Receiver",
			fpv ? "RP1 V2 ExpressLRS 2.4ghz Nano Receiver" : "Radio receiver",
		);
	if (
		!sub &&
		!fpv &&
		!/indoor|omit-gps|no gps|gps.denied|rtk|mapping|survey/.test(q)
	)
		need("Navigation", "M10 GPS");
	if (fpv && !/omit-camera|omit-video/.test(q)) {
		need("Camera", "BETAFPV C03");
		need("Video transmitter", "Analog video transmitter");
		need("Antenna", "Video antenna");
	}
	for (const [pattern, role, name] of features)
		if (
			pattern.test(q.replace(/omit-\w+/g, "")) &&
			!(role === "Camera" && /no camera|without (a )?camera/.test(q))
		)
			need(role, name);
	// Size-specific candidates are chosen independently, before explicit model overrides.
	function candidate(role: string, model: string) {
		const row = lines.find((r) => roleOf(r.part) === role);
		const match = inventory.find((v) => v.name === model && roleOf(v) === role);
		if (row && match) row.part = match;
	}
	if (fpv && n === 4 && !wing && !marine && !rover) {
		if (Number(size?.[1]) === 5) {
			candidate("Airframe", "Volador VX5 FPV Freestyle T700 Frame Kit");
			candidate(
				"Motor",
				battery?.[1] === "6"
					? "Sword 2207 6S FPV Motor"
					: "Flash 2207 FPV Motor",
			);
			candidate(
				"Propeller",
				"HQProp R38 HeadsUp Racing 5.1x3.8x3 Propeller (Set of 4 - Yellow)",
			);
			candidate("ESC", "Tekko32 F4 45A ESC (AM32)");
		} else if (
			!size &&
			(!battery || battery[1] === "1") &&
			/indoor|whoop|air65|air75|65 ?mm|75 ?mm/.test(q)
		) {
			const big = /air75|75 ?mm/.test(q),
				race = /racing|race/.test(q);
			candidate(
				"Airframe",
				big ? "Air75 Brushless Whoop Frame" : "Air65 Brushless Whoop Frame",
			);
			candidate(
				"Motor",
				big
					? "0802SE 23000KV"
					: race
						? "0702SE II 27000KV"
						: "0702SE II 23000KV",
			);
			candidate(
				"Propeller",
				big
					? "Gemfan 40 mm 2-blade white"
					: race
						? "Gemfan 1219S 3-blade"
						: "HQ 31 mm Ultralight 3-blade",
			);
			if (!capacity)
				candidate(
					"Battery",
					big ? "LAVA 1S 450 mAh 75C BT2.0" : "LAVA 1S 300 mAh 75C BT2.0",
				);
			candidate(
				"Flight controller",
				"Air Brushless FC 5IN1 \u00b7 ELRS 2.4 GHz",
			);
			const integrated = lines
				.find((l) => l.part.kind === "Controller")
				?.part.name.startsWith("Air Brushless");
			if (
				integrated &&
				!explicit.some((v) => v.kind === "Controller" || roleOf(v) === "ESC")
			) {
				for (let i = lines.length - 1; i >= 0; i--)
					if (
						[
							"Distributor",
							"Power module",
							"ESC",
							"Receiver",
							"Video transmitter",
						].includes(roleOf(lines[i].part))
					)
						lines.splice(i, 1);
			}
		}
	}
	if (battery && capacity) {
		const exact = inventory.find(
			(v) =>
				v.origin === "Directory" &&
				v.kind === "Battery" &&
				v.ah === Number(capacity[1]) / 1000 &&
				v.name.toLowerCase().includes(battery[0]) &&
				(!/li.?ion/.test(q) || /li.?ion/i.test(v.name)),
		);
		const slot = lines.find((r) => r.part.kind === "Battery");
		if (slot && exact) slot.part = exact;
	}
	for (const v of explicit) {
		if (
			explicit.some(
				(longer) =>
					longer.name.length > v.name.length &&
					norm(longer.name).includes(norm(v.name)),
			)
		)
			continue;
		const existing = lines.find(
			(l) => roleOf(l.part) === roleOf(v) && !explicit.includes(l.part),
		);
		if (lines.some((l) => l.part.name === v.name)) continue;
		if (existing) {
			existing.part = v;
			if (/4in1/i.test(v.name) && roleOf(v) === "ESC")
				existing.count = Math.ceil(n / 4);
		} else lines.push({ part: v, count: 1 });
	}
	for (const phrase of text
		.replace(/\p{Cc}/gu, " ")
		.split(/[,;+]|\band\b|\bwith\b/i)
		.slice(1, 14)) {
		const name = phrase
			.trim()
			.replace(/^(?:an? |the )/i, "")
			.slice(0, 80);
		if (
			name.length > 2 &&
			!features.some(([r]) => r.test(name.toLowerCase())) &&
			!lines.some((l) => norm(l.part.name).includes(norm(name))) &&
			!/^(?:no |without |under |over |\d+ |for )/i.test(name)
		)
			need("Load", name);
	}
	return lines;
}
export function materialize(
	lines: Line[],
	type: string,
	n: number,
	text: string,
) {
	const parts: Part[] = [];
	const wheelbase = lines.some((l) => l.part.name.startsWith("Air65 "))
		? 65
		: lines.some((l) => l.part.name.startsWith("Air75 "))
			? 75
			: undefined;
	const radius = wheelbase
		? wheelbase / 2
		: Math.min(
				2500,
				Math.max(
					90,
					Number(
						text.match(/(\d+)\s*mm\s*(?:wheelbase|frame)/i)?.[1] ??
							(/x650/i.test(text) ? 650 : 500),
					) / 2,
				),
			);
	for (const { part, count } of lines) {
		for (let i = 0; i < count; i++) {
			const rotor = ["Motor", "Propeller", "ESC"].includes(roleOf(part));
			const pos = rotor
				? placement(type, Math.max(1, n), i, radius)
				: { x: 0, y: part.kind === "Camera" ? radius * 0.18 : 0, z: 0 };
			if (roleOf(part) === "ESC") {
				pos.x *= 0.65;
				pos.y *= 0.65;
			}
			parts.push({ ...part, ...pos, id: crypto.randomUUID(), from: null });
		}
	}
	const find = (role: string) => parts.filter((v) => roleOf(v) === role);
	const battery = find("Battery")[0],
		power = find("Power module")[0],
		dist = find("Distributor")[0],
		fc = find("Flight controller")[0],
		escs = find("ESC");
	for (const v of parts) {
		const role = roleOf(v);
		if (role === "Power module") v.from = battery?.id ?? null;
		if (role === "Distributor") v.from = power?.id ?? battery?.id ?? null;
		if (v === fc)
			v.from =
				power?.id ??
				(fc.name.startsWith("Air Brushless FC 5IN1") ? battery?.id : null);
		if (role === "ESC") {
			v.from = dist?.id ?? power?.id ?? battery?.id ?? null;
			v.signal = fc?.id ?? null;
		}
		if (role === "Motor") {
			const index = find("Motor").indexOf(v);
			const esc =
				escs[0] && /4in1/i.test(escs[0].name)
					? escs[Math.floor(index / 4)]
					: escs[index];
			v.from =
				esc?.id ??
				(fc?.name.startsWith("Air Brushless FC 5IN1") ? fc.id : null);
		}
		if (role === "Regulator") v.from = dist?.id ?? battery?.id ?? null;
		if (role === "Actuator") v.from = find("Regulator")[0]?.id ?? null;
		if (
			[
				"Navigation",
				"Telemetry",
				"Receiver",
				"Sensor",
				"Actuator",
				"Camera",
				"Compute",
			].includes(role)
		)
			v.signal = fc?.id ?? null;
	}
	return project.parse({
		version: 1,
		n,
		airframe: type,
		brief: text,
		name:
			text
				.replace(/\p{Cc}/gu, " ")
				.replace(/\s+/g, " ")
				.trim()
				.slice(0, 78) || type,
		parts,
	});
}
