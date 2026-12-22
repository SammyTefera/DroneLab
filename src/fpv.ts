import type { Kit } from "./kits.ts";

const shop = "https://shop.iflight.com/";
const product = (id: number) =>
	`${shop}index.php?product_id=${id}&route=product%2Fproduct`;
const base = `${shop}Nazgul-XL5-ECO-6S-Pro2193`;
const stack = product(1695);
export const xl5: Kit = {
	id: "XL5",
	name: "iFlight Nazgul ECO XL5 V1.1 Analog 6S",
	base,
	span: 245,
	purpose: "Five-inch analog freestyle, BLITZ F7 / E55 revision.",
	// Complete PNP mass covers installed wiring and hardware. Never add included items twice.
	total: 427 + 222 + 2.2,
	notes:
		"Estimated loaded mass uses the published 427 g PNP assembly, 222 g Tattu pack and 2.2 g RP1 receiver. Installation hardware and options may differ.",
	extras: "Check radio compatibility and verify the exact stack revision.",
	items: [
		{
			kind: "Frame",
			name: "iFlight Nazgul ECO XL5 V1.1 frame kit",
			mass: 233,
			url: `${shop}Nazgul-XL5-ECO-Frame-Kit-Pro2197`,
			price: 66.99,
			currency: "USD",
		},
		{
			kind: "Battery",
			name: "Tattu R-Line V5 6S 1400 mAh XT60",
			mass: 222,
			ah: 1.4,
			volts: 22.2,
			spec: { width: 38, length: 76, height: 40, cells: 6 },
			url: "https://gensace.de/products/tattu-r-line-version-5-0-1400mah-22-2v-150c-6s1p-lipo-battery-pack-with-xt60-plug",
		},
		{
			kind: "Controller",
			name: "iFlight BLITZ F7",
			mass: 7.8,
			url: stack,
			spec: { length: 36.5, width: 35, mount: 30.5, hole: 4 },
		},
		{
			kind: "Load",
			role: "ESC",
			name: "iFlight BLITZ E55 4-in-1 55A ESC",
			mass: 15.3,
			url: stack,
			spec: { mount: 30.5, hole: 4 },
		},
		{
			kind: "Motor",
			name: "iFlight XING-E Pro 2207 1800 KV",
			mass: 33.8,
			price: 13.19,
			currency: "USD",
			url: product(3191),
			spec: { kv: 1800, shaft: 5, width: 28.5, length: 28.5, height: 33.1 },
		},
		{
			kind: "Propeller",
			name: "iFlight Nazgul F5 5.1 inch tri-blade",
			mass: 3.9,
			diameter: 129.54,
			url: product(3196),
			spec: { blades: 3 },
		},
		{
			kind: "Load",
			role: "Receiver",
			name: "RadioMaster RP1 V2 ELRS 2.4 GHz",
			mass: 2.2,
			price: 18.99,
			currency: "USD",
			spec: { length: 13, width: 11, height: 3 },
			url: "https://radiomasterrc.com/products/rp1-expresslrs-2-4ghz-nano-receiver",
		},
		{ kind: "Camera", name: "Nazgul ECO XL5 bundled analog camera" },
		{ kind: "Load", role: "Video transmitter", name: "iFlight BLITZ 1.6W VTX" },
		{
			kind: "Load",
			role: "Antenna",
			name: "Nazgul ECO XL5 bundled video antenna",
		},
	],
};

export const lightXL5: Kit = {
	...xl5,
	id: "XL5-1200",
	name: `${xl5.name} / 1200 mAh`,
	total: 427 + 194 + 2.2,
	notes:
		"Estimated loaded mass uses the published 427 g PNP assembly, 194 g Tattu pack and 2.2 g RP1 receiver. Confirm fit and pack current before purchasing.",
	items: xl5.items.map((v) =>
		v.kind !== "Battery"
			? v
			: {
					...v,
					name: "Tattu R-Line V5 6S 1200 mAh XT60",
					mass: 194,
					ah: 1.2,
					spec: { cells: 6, length: 78, width: 39, height: 35 },
					url: "https://gensace.de/collections/tattu-r-line-series/products/tattu-r-line-version-5-0-1200mah-22-2v-150c-6s1p-lipo-battery-pack-with-xt60-plug",
				},
	),
};
