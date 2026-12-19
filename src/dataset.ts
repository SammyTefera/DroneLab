import { z } from "zod";

const name = z.string().trim().min(1).max(160);
const positive = z.number().positive().max(1e8);
export const dataset = z
	.strictObject({
		motor: name,
		propeller: name,
		voltageV: positive,
		esc: name.optional(),
		conditions: name,
		source: name,
		points: z
			.array(
				z.strictObject({
					thrustN: positive,
					electricalPowerW: positive,
					rpm: positive.optional(),
					currentA: positive.optional(),
					torqueNm: positive.optional(),
					throttlePercent: positive.max(100).optional(),
				}),
			)
			.min(2)
			.max(500),
	})
	.refine(
		(v) => new Set(v.points.map((t) => t.thrustN)).size === v.points.length,
		"Duplicate thrust points",
	);
export type Dataset = z.infer<typeof dataset>;
