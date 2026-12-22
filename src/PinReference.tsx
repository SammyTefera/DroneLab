import type { Part } from "./model";
export const ports6C = {
	POWER1: [
		"5 V input",
		"5 V input",
		"Current sense",
		"Voltage sense",
		"Ground",
		"Ground",
	],
	TELEM1: ["5 V", "UART7 TX", "UART7 RX", "CTS", "RTS", "Ground"],
	TELEM2: ["5 V", "UART5 TX", "UART5 RX", "CTS", "RTS", "Ground"],
	GPS1: [
		"5 V",
		"TX1",
		"RX1",
		"SCL1",
		"SDA1",
		"Safety switch",
		"Safety LED",
		"IO 3.3 V",
		"Buzzer −",
		"Ground",
	],
};
export function controllerPorts(v: Part): NonNullable<Part["terminals"]> {
	if (v.origin !== "Holybro" || !/^Pixhawk 6C (Plastic|Aluminum)$/.test(v.name))
		return [];
	const list: NonNullable<Part["terminals"]> = [];
	for (const [name, pins] of Object.entries(ports6C)) {
		const map = pins.map((x, i) => `${String(i + 1)} ${x}`);
		if (name === "POWER1")
			list.push({ id: name, type: "power", direction: "input", pins: map });
		else
			list.push({
				id: `${name} UART`,
				type: "uart",
				direction: "bidirectional",
				logic: 3.3,
				pins: [map[1], map[2]],
			});
		list.push({
			id: `${name} GND`,
			type: "ground",
			direction: "passive",
			pins: map.filter((x) => x.endsWith("Ground")),
		});
	}
	return list;
}
export function PinReference({ v }: { v: Part }) {
	if (v.origin !== "Holybro" || !/^Pixhawk 6C (Plastic|Aluminum)$/.test(v.name))
		return null;
	return (
		<details>
			<summary>Pixhawk 6C · port reference</summary>
			<p>
				Controller side only. Verify pin 1 orientation, revision and the other
				endpoint using the{" "}
				<a
					href="https://docs.holybro.com/autopilot/pixhawk-6c/pixhawk-6c-ports"
					target="_blank"
					rel="noreferrer"
				>
					Holybro drawing
				</a>
				. No cable mapping implied.
			</p>
			{Object.entries(ports6C).map(([name, pins]) => (
				<div key={name}>
					<strong>{name}</strong>
					<ol>
						{pins.map((label, i) => (
							<li key={name + String(i)}>{label}</li>
						))}
					</ol>
				</div>
			))}
		</details>
	);
}
