import type { Line } from "./design.ts";
import { productFacts, roleOf } from "./directory.ts";
import type { Item } from "./kits.ts";
import type { Part } from "./model.ts";

const checks: Record<string, string> = {
	Airframe: "Match arm layout, prop clearance and controller mounting pattern",
	Battery: "Match cell count, capacity (mAh), discharge rating and power plug",
	Motor: "Choose KV from motor tests for your pack and prop; match the ESC",
	ESC: "Controller signal + ground, battery input and motor outputs; verify current rating",
	Distributor: "Match battery plug, branch connectors and total current rating",
	"Flight controller":
		"Reserve one output per ESC and a compatible receiver port",
	"Power module":
		"Match pack voltage, current rating and controller power cable",
	Propeller: "Match pitch, hub and rotation to the motor test data",
	Navigation: "Match the GPS port, protocol and compass interface",
	Receiver:
		"Choose a matched radio link, e.g. ELRS receiver with CRSF over UART",
	Camera:
		"Choose onboard recording or match the video link; check power and trigger input",
	"Video transmitter":
		"Match camera input, antenna connector and receiver band",
	Antenna: "Match frequency, polarization and connector",
	Sensor: "Check supply voltage, bus type and available controller ports",
	Regulator: "Check input range, output voltage and continuous load",
	Actuator: "Match servo supply, torque and control signal",
	Harness: "Size wire gauge and plugs for current, run length and voltage drop",
	Telemetry: "Match radio band, serial interface and ground station",
	Compute: "Check peak supply current, cooling and data link",
	Lighting: "Match supply voltage, peak current and switching method",
	Mechanical: "Check mounting pattern, attachment and load rating",
	Storage: "Check interface, sustained write speed and capacity",
	Charger: "Match chemistry, cell count, balance lead and connector",
	Interface: "Match connector pinouts and signal levels at both ends",
	"Ground equipment": "Check radio frequency, protocol and device support",
	Kit: "Check included hardware, battery and radio requirements",
	"Radio spares": "Match radio model, band and connector",
	"Propulsion hardware": "Check motor mount, prop hub and fasteners",
};

export function referenceFor(rows: Line[]) {
	const url = rows.find((r) => r.part.spec?.source?.startsWith("https://"))
		?.part.spec?.source;
	return url
		? {
				url,
				name:
					rows.find((r) => r.part.kind === "Frame")?.part.name ?? "Reference",
			}
		: undefined;
}
export function labelFor(name: string) {
	return (
		name
			.replace(/\b\d+(?:\.\d+)?\s*(?:mm|MM|grams?|g)\b/g, "")
			.replace(/\s+/g, " ")
			.trim() || name
	);
}

export function selection(part: Part | Item, idea = "") {
	const role =
		"origin" in part
			? roleOf(part)
			: part.kind === "Controller"
				? "Flight controller"
				: part.kind === "Frame"
					? "Airframe"
					: part.kind;
	const specs: string[] = [];
	if (part.ah && !/mah/i.test(part.name))
		specs.push(`${Math.round(part.ah * 1000)} mAh`);
	if (part.ah && part.volts)
		specs.push(`${Math.round(part.ah * part.volts * 100) / 100} Wh`);
	if (part.volts) specs.push(`${part.volts} V nominal`);
	const kv =
		role === "Motor" && idea.match(/\b(?:kv\s*(\d{2,6})|(\d{2,6})\s*kv)\b/i);
	if ("origin" in part) {
		if (part.origin === "Concept") {
			if (kv) specs.push(`Requested ${kv[1] || kv[2]} KV`);
		}
		if (part.min && part.max) specs.push(`${part.min}–${part.max} V input`);
		const facts = productFacts(part)?.facts ?? [];
		for (const fact of facts) {
			const gauge = fact.match(/\b\d+\s*AWG\b/i);
			if (gauge) {
				specs.push(`${gauge[0]} leads`);
				continue;
			}
			if (
				fact.length <= 68 &&
				!/weight|dimensions|size:|\d\s*(?:mm|g\b|kg|cm\b|inches)/i.test(fact) &&
				/input voltage|output voltage|protocol|connector|\d\s*(?:V\b|KV|mAh|mA\b|A\b|Hz|GHz|MHz|S\b)|UART|PWM|DShot|CAN\b|ELRS|XT\d/i.test(
					fact,
				)
			)
				specs.push(fact.replace(/^[- ]+/, ""));
		}
	}
	const name = part.name;
	const guide = /^DJI Neo/.test(name)
		? "Use matching Neo hardware and factory connectors"
		: /deck/i.test(name)
			? "Check deck connector and shared bus compatibility"
			: /coreless/i.test(name)
				? "Match brushed motor output and rotation"
				: /Brushless motor|2207|0702SE|0802SE|MN4014/i.test(name)
					? "Three motor leads per ESC channel · match KV to pack and prop"
					: /C03/.test(name)
						? "Analog video · match camera power and video input"
						: (checks[role] ?? "Check supply, connector and control interface");
	return [...new Set(specs)].slice(0, 2).concat(guide).join(" · ");
}
