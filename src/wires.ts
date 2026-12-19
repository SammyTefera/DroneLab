import { roleOf } from "./directory.ts";
import { load, type Part, type Project } from "./model.ts";

export function nameOf(v: Part, parts: Part[]) {
	if (v.alias) return v.alias;
	const group = parts.filter((s) => roleOf(s) === roleOf(v));
	return roleOf(v) + (group.length > 1 ? ` ${group.indexOf(v) + 1}` : "");
}
export function port(a: Part, b: Part, signal: boolean) {
	const source = roleOf(a),
		target = roleOf(b);
	const pix =
		/^Pixhawk 6C (Plastic|Aluminum)$/.test(a.name) && a.origin === "Holybro";
	if (signal) {
		if (pix && target === "ESC")
			return [
				"MAIN",
				"I/O PWM OUT → ESC signal and ground. Match channel order to the configured airframe. The signal lead does not supply motor power.",
			];
		if (pix && b.origin === "Directory" && b.name === "SiK Telemetry Radio V3")
			return [
				"TELEM1",
				"TELEM1 ↔ air radio. Use the matching telemetry harness and verify connector orientation.",
			];
		if (pix && b.origin === "Directory" && b.name === "M9N GPS")
			return [
				"GPS1",
				"GPS1 ↔ primary M9N 10-pin plug. Confirm the module variant.",
			];
		if (target === "ESC")
			return [
				"Control",
				"Controller motor output → ESC control input. Check signal protocol, channel mapping and ground reference.",
			];
		if (target === "Receiver")
			return [
				"RC data",
				"Receiver output → compatible controller input. Verify protocol and supply separately.",
			];
		if (target === "Navigation")
			return [
				"GNSS",
				"Check GPS, UART or CAN interface and pinout on both devices. No port assigned.",
			];
		return [
			"Data",
			"Confirm the interface, signal levels and pin mapping in both manuals. No pin assignment verified.",
		];
	}
	if (
		a.name === "PM02 V3 Power Module (12S)" &&
		a.origin === "Directory" &&
		/^Pixhawk 6C (Plastic|Aluminum)$/.test(b.name) &&
		b.origin === "Holybro"
	)
		return [
			"POWER",
			"PM02 V3 regulated 5.2 V and analog sensing → Pixhawk POWER via the six-pin JST-GH harness. Keep separate from the main battery pass-through.",
		];
	if (
		source === "Battery" &&
		b.name === "PM02 V3 Power Module (12S)" &&
		b.origin === "Directory"
	)
		return [
			"XT60",
			"PM02 V3 battery input · pre-soldered XT60. Verify pack connector, polarity, voltage and current limits before mating.",
		];
	if (
		a.origin === "Reference" &&
		a.name.startsWith("Air Brushless FC 5IN1") &&
		b.kind === "Motor"
	)
		return [
			"Onboard ESC",
			"The 5IN1 board incorporates the ESCs. Confirm the three motor phases and motor group against the exact board drawing. No separate ESC signal harness.",
		];
	if (
		b.origin === "Reference" &&
		b.name.startsWith("Air Brushless FC 5IN1") &&
		source === "Battery"
	)
		return [
			"1S input",
			"Verify 1S supply, polarity and pigtail before connecting. This is the integrated board input.",
		];
	if (source === "ESC" && b.kind === "Motor")
		return [
			"Motor",
			"ESC output → matching motor. For a three-phase brushless pair, identify the three phase leads or pads from the ESC diagram. Check plug versus solder pads.",
		];
	if (source === "Battery" && b.kind === "Motor")
		return [
			"Check ESC",
			"Direct motor assignment is a budget assumption only. A brushless motor needs a compatible ESC.",
		];
	if (
		source === "Distributor" &&
		b.name === "Tekko32 F4 45A ESC (AM32)" &&
		b.origin === "Directory"
	)
		return [
			"ESC IN",
			"Tekko32 F4 45A · 2–6S LiPo input. Confirm + and − solder pads on the board drawing. The kit includes separate 16 AWG power leads. Never use the flight controller supply for this path.",
		];
	if (target === "ESC" || target === "Distributor")
		return [
			"Pack bus",
			"Main power path → rated power input. Confirm battery voltage, positive and negative pads, conductor rating and plug style. Do not use the controller supply.",
		];
	if (target === "Flight controller")
		return [
			"Check V",
			"Verify the regulated output and controller input voltage. Never assume a flight controller accepts raw battery voltage.",
		];
	return [
		"Supply",
		"Confirm regulated voltage, current, polarity and plug or solder pad labels. No pinout verified.",
	];
}

export function paths(p: Pick<Project, "parts" | "connections">) {
	const nodes = p.parts.filter(
		(v) => v.kind === "Battery" || load(v) || v.terminals?.length,
	);
	const links = nodes.flatMap((to) =>
		[to.from, to.signal].flatMap((id, index) => {
			const from = nodes.find((v) => v.id === id);
			if (!from) return [];
			const signal = index === 1;
			const [label, detail] = port(from, to, signal);
			return [{ id: to.id + String(signal), from, to, signal, label, detail }];
		}),
	);
	for (const e of p.connections ?? []) {
		const from = nodes.find((v) => v.id === e.a),
			to = nodes.find((v) => v.id === e.b);
		if (!from || !to) continue;
		const type = from.terminals?.find((t) => t.id === e.out)?.type ?? "other";
		links.push({
			id: e.id,
			from,
			to,
			signal: !["power", "ground", "motor_phase"].includes(type),
			label: `${type} ${e.label}`.trim(),
			detail: `${e.out} to ${e.input}. User mapping: ${e.mapping || "unverified"}. ${e.notes}`,
		});
	}
	return { nodes, links };
}
