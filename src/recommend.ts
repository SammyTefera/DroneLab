import type { Line } from "./design.ts";
import { roleOf } from "./directory.ts";
import { make, type Part } from "./model.ts";

type Match = {
	name: string;
	url: string;
	cells: number;
	mah: number;
	plug?: string;
	motor: string;
	kv?: number;
	prop?: string;
	esc?: string;
	distribution?: string;
	chemistry?: string;
};
function match(text: string, type: string, n: number): Match | undefined {
	const q = text.toLowerCase();
	const size = Number(q.match(/\b(\d+(?:\.\d+)?)\s*-?\s*(?:inch|in\b|")/)?.[1]);
	const endurance =
		/long.range|endurance|mapping|survey|inspection|long flight/.test(q);
	if (n === 4 && ["Cinewhoop", "FPV quad", "Quadcopter"].includes(type)) {
		if (size === 2.5 || (/cinewhoop|fpv/.test(q) && !size && /\b4s\b/.test(q)))
			return {
				name: "BETAFPV 2.5-inch",
				url: "https://betafpv.com/products/1505-4600kv-brushless-motor",
				cells: 4,
				mah: 850,
				motor: "BETAFPV 1505",
				kv: 4600,
				prop: "GF D63 3-blade",
				plug: "LAVA",
			};
		if (
			size === 2.2 ||
			/pavo20 pro/.test(q) ||
			(!size && (/cinewhoop/.test(q) || (/fpv/.test(q) && /\b3s\b/.test(q))))
		)
			return {
				name: "BETAFPV Pavo20 Pro",
				url: "https://betafpv.com/products/pavo20-pro-brushless-whoop-quadcopter",
				cells: 3,
				mah: 550,
				motor: "LAVA 1104",
				kv: 7200,
				prop: "Gemfan 2218 3-blade",
				plug: "LAVA 75C",
			};
	}
	if (type === "Underwater ROV" && n === 6)
		return {
			name: "BlueROV2",
			url: "https://bluerobotics.com/store/comm-control-power/powersupplies-batteries/battery-li-4s-18ah-r3/",
			cells: 4,
			mah: 18000,
			chemistry: "Li-ion",
			motor: "Blue Robotics T200 thruster",
			esc: "Reversible thruster ESC",
		};
	if (type === "Fixed wing" && n === 1 && !/heavy|long.range|cargo/.test(q))
		return {
			name: "FT Simple Scout MKR2",
			url: "https://store.flitetest.com/ft-simple-scout-mkr2/",
			cells: 3,
			mah: 1300,
			plug: "XT60",
			motor: "FT 2212B",
			prop: "9x4.5 CCW",
			esc: "FT 25A XT60 ESC",
		};
	if (type === "Hexacopter" && n === 6 && (!size || size === 13))
		return {
			name: "Tarot 680 Pro",
			url: "https://alpha-rc-heli.com/shop/tarot-drone-680-pro-hexacopter-kit-and-6s-power-package/",
			cells: 6,
			mah: endurance ? 10000 : 5000,
			motor: "4108",
			kv: 380,
			prop: "13x5",
			esc: "Hobbywing 40A ESC",
		};
	if (
		n !== 4 ||
		!["FPV quad", "Quadcopter"].includes(type) ||
		/indoor|whoop|air65|air75|micro/.test(q)
	)
		return;
	if (
		!/heavy.lift|cinelifter/.test(q) &&
		(type === "FPV quad" || size === 5 || size === 7)
	) {
		if (size === 7 || (!size && /long.range|cinelr/.test(q))) {
			const ion = /li.?ion|slow cruis/.test(q);
			return {
				name: "iFlight CineLR 7",
				url: "https://shop.iflight.com/index.php?product_id=2480&route=product%2Fproduct",
				cells: 6,
				mah: ion ? 4000 : 3300,
				chemistry: ion ? "Li-ion" : "LiPo",
				motor: "XING2 2809",
				kv: 1250,
				prop: "HQ 7.5x3x3",
				esc: "BLITZ E55 4in1 55A ESC",
			};
		}
		if (!size || size === 5)
			return {
				name: "iFlight Nazgul ECO XL5",
				url: "https://shop.iflight.com/Nazgul-XL5-ECO-6S-Pro2193",
				cells: 6,
				mah: 1400,
				plug: "XT60",
				motor: "XING-E Pro 2207",
				kv: 1800,
				prop: "Nazgul F5",
				esc: "BLITZ E55 4in1 55A ESC",
			};
		return;
	}
	if (
		size === 15 ||
		/x650|\b6s\b|650\s*mm|heavy|lidar|cargo|long.range/.test(q)
	)
		return {
			name: "Holybro X650",
			url: "https://holybro.com/products/x650-kits",
			cells: 6,
			mah: endurance ? 10000 : 5200,
			plug: "XT60",
			motor: "T-Motor MN4014",
			kv: 330,
			prop: "Gemfan 1555",
			esc: "Tekko32 F4 45A ESC",
			distribution: "XT60 input / XT30 branch PDB",
		};
	if ((!size || size === 10) && !/\d+\s*mm/.test(q.replace(/500\s*mm/g, "")))
		return {
			name: "Holybro X500 V2",
			url: "https://holybro.com/products/x500-v2-kits",
			cells: 4,
			mah: endurance ? 5000 : 3000,
			plug: "20C+ XT60",
			motor: "Holybro 2216",
			kv: 920,
			prop: "1045",
			esc: "BLHeli S 20A ESC",
			distribution: "XT60 input / XT30 branch PDB",
		};
}

export function recommend(
	lines: Line[],
	text: string,
	type: string,
	n: number,
	explicit: Part[],
) {
	const row = (role: string) => lines.find((l) => roleOf(l.part) === role);
	const pack = row("Battery"),
		motor = row("Motor");
	const source = match(text, type, n);
	const cells = Number(text.match(/\b(\d{1,2})s\b/i)?.[1]);
	const mah = Number(text.match(/\b(\d{2,5})\s*mah/i)?.[1]);
	const speed = text.match(/\b(?:kv\s*(\d{2,6})|(\d{2,6})\s*kv)\b/i);
	const kv = Number(speed?.[1] || speed?.[2]);
	const compatible =
		source &&
		(!cells || cells === source.cells) &&
		(!kv || kv === source.kv) &&
		(!/li.?ion/i.test(text) || source.chemistry === "Li-ion") &&
		(!/li.?po/i.test(text) || source.chemistry !== "Li-ion") &&
		!explicit.some((v) =>
			["Motor", "Airframe", "Battery", "Propeller"].includes(roleOf(v)),
		);
	const target = compatible ? source : undefined;
	if (pack?.part.origin === "Concept" && (target || mah || cells)) {
		const series = cells || target?.cells,
			capacity = mah || target?.mah;
		const chemistry =
			target?.chemistry ?? (/li.?ion/i.test(text) ? "Li-ion" : "LiPo");
		const voltage =
			series && (chemistry === "LiPo" || target?.name === "BlueROV2")
				? Number((series * 3.7).toFixed(2))
				: null;
		pack.part = make(
			"Battery",
			[
				series && `${series}S`,
				capacity && `${capacity} mAh`,
				chemistry,
				target?.plug,
			]
				.filter(Boolean)
				.join(" "),
			{
				origin: "Concept",
				ah: capacity ? capacity / 1000 : null,
				volts: voltage,
				spec: { cells: series || undefined, source: target?.url ?? "Prompt" },
				notes:
					"Design target. LiPo assumes 3.7 V nominal per cell. Verify exact pack, current rating and connectors before purchase.",
			},
		);
	}
	if (target) {
		const set = (role: string, name?: string) => {
			const r = row(role);
			if (
				!r ||
				!name ||
				explicit.includes(r.part) ||
				r.part.name.startsWith(name)
			)
				return;
			r.part = make(r.part.kind, name, {
				origin: "Concept",
				role,
				spec: { source: target.url },
			});
		};
		set("Airframe", `${target.name} frame`);
		set("Distributor", target.distribution);
		set("ESC", target.esc);
		const esc = row("ESC");
		if (esc && /4in1/i.test(esc.part.name)) esc.count = 1;
		if (target.prop) set("Propeller", `${target.prop} propeller`);
		set("Motor", target.motor + (target.kv ? ` ${target.kv} KV` : ""));
	}
	if (
		motor &&
		!explicit.includes(motor.part) &&
		(kv || target?.kv) &&
		(motor.part.origin === "Concept" || kv)
	) {
		motor.part = {
			...(target
				? motor.part
				: make("Motor", "Brushless motor", { origin: "Concept" })),
			name: target ? motor.part.name : `${kv} KV brushless motor`,
			spec: { kv: kv || target?.kv, source: target?.url ?? "Prompt" },
		};
	}
	for (const line of lines) {
		const { part } = line;
		const speed = part.name.match(/\b(?:kv\s*(\d{2,6})|(\d{2,6})\s*kv)\b/i);
		const count = part.name.match(/\b(\d{1,2})s\b/i);

		if (part.kind === "Motor" && speed && !part.spec?.kv)
			line.part = {
				...part,
				spec: { ...part.spec, kv: Number(speed[1] || speed[2]) },
			};
		if (
			part.kind === "Battery" &&
			count &&
			!part.spec?.cells &&
			!/\dS\s*\/\s*\dS/i.test(part.name)
		)
			line.part = { ...part, spec: { ...part.spec, cells: Number(count[1]) } };
	}
}
