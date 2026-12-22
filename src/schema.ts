import { z } from "zod";
import { dataset } from "./dataset.ts";

const number = z.number().nonnegative().max(1e8);
const positive = number.min(1e-12);
const text = z.string().trim().max(500);
export const protocol = z.enum([
	"power",
	"ground",
	"uart",
	"can",
	"i2c",
	"pwm",
	"usb",
	"csi",
	"ethernet",
	"motor_phase",
	"mechanical",
	"other",
]);
export const terminal = z.strictObject({
	id: z.string().trim().min(1).max(48),
	type: protocol,
	direction: z.enum(["input", "output", "bidirectional", "passive"]),
	connector: text.optional(),
	logic: positive.optional(),
	required: z.boolean().optional(),
	pins: z.array(text).max(64).optional(),
});
export const connection = z.strictObject({
	id: z.uuid(),
	a: z.uuid(),
	b: z.uuid(),
	out: text,
	input: text,
	label: text,
	notes: text,
	mapping: text,
	resistance: number.optional(),
	current: number.optional(),
});
export const instance = {
	quotedAt: z.number().int().nonnegative().max(8640000000000000).optional(),
	price: z
		.number()
		.nonnegative()
		.max(1e7)
		.multipleOf(0.01)
		.nullable()
		.optional(),
	currency: z.enum(["USD", "EUR", "GBP"]).nullable().optional(),
	alias: z.string().trim().max(80).optional(),
	notes: text.optional(),
	rotation: z.tuple([z.number(), z.number(), z.number()]).optional(),
	layout: z
		.tuple([z.number().min(0).max(10000), z.number().min(0).max(10000)])
		.optional(),
	terminals: z
		.array(terminal)
		.max(32)
		.refine((a) => new Set(a.map((v) => v.id)).size === a.length)
		.optional(),
	spec: z
		.strictObject({
			bay: z.strictObject({
				width: positive.max(5000),
				length: positive.max(5000),
				height: positive.max(5000),
				gap: number.max(500),
				internalBattery: z.boolean().optional(),
			}),
			length: positive,
			width: positive,
			height: positive,
			mount: positive,
			hole: positive,
			shaft: positive,
			bore: positive,
			cells: z.number().int().min(1).max(100),
			cellFull: positive,
			cellMin: positive,
			output: positive,
			limit: positive,
			efficiency: positive.max(1),
			rpm: positive,
			kv: positive,
			pitch: positive,
			blades: z.number().int().positive().max(20),
			source: text,
			revision: text,
		})
		.partial()
		.optional(),
};
export const options = z
	.strictObject({
		density: positive,
		temperature: z.number().gt(-273.15).max(2000),
		pressure: positive,
		speed: number,
		dragArea: number,
		viscosity: positive,
		length: positive,
		usable: positive.max(1),
		power: positive,
		clearance: number,
		gravity: positive,
	})
	.partial();
export const observation = z.strictObject({
	id: z.uuid(),
	date: text,
	title: text.min(1),
	revision: text,
	category: text,
	objective: text,
	configuration: text,
	environment: text,
	method: text,
	instrument: text,
	notes: text,
	status: text,
	followUp: text,
	unit: text.min(1),
	predicted: z.number().min(-1e10).max(1e10),
	measured: z.number().min(-1e10).max(1e10),
});
export const metadata = {
	scenario: z
		.strictObject({
			payload: number.max(1e6),
			aux: number,
			wind: z.number().min(-200).max(200),
			arm: positive.max(10000),
			factor: positive.max(100),
			motorLoss: number,
			motorR: number,
			escLoss: number,
			escR: number,
			packR: number,
		})
		.partial()
		.optional(),
	designNotes: z.array(text).max(20).optional(),
	requirements: z
		.array(
			z.strictObject({
				metric: z.enum([
					"capacity",
					"cells",
					"voltage",
					"kv",
					"esc",
					"energy",
					"cost",
					"duration",
					"range",
					"payload",
				]),
				op: z.enum(["gt", "gte", "lt", "lte", "eq"]),
				value: number,
			}),
		)
		.max(32)
		.optional(),
	dataset: dataset.optional(),
	schemaVersion: z.literal(2).optional(),
	description: text.optional(),
	createdAt: z.number().int().nonnegative().optional(),
	updatedAt: z.number().int().nonnegative().optional(),
	options: options.optional(),
	connections: z.array(connection).max(512).optional(),
	observations: z.array(observation).max(100).optional(),
	review: z.array(text).max(40).optional(),
};
export function validGraph(p: {
	parts: {
		id: string;
		from?: string | null;
		terminals?: z.infer<typeof terminal>[];
	}[];
	connections?: z.infer<typeof connection>[];
}) {
	const edges = p.connections ?? [];
	const port = (id: string, name: string) =>
		p.parts.find((v) => v.id === id)?.terminals?.find((t) => t.id === name);
	const sources = new Map<string, Set<string>>();
	for (const v of p.parts) sources.set(v.id, new Set(v.from ? [v.from] : []));
	for (const e of edges)
		if (port(e.a, e.out)?.type === "power") sources.get(e.b)?.add(e.a);
	const seen = new Set<string>(),
		active = new Set<string>();
	function cycle(id: string): boolean {
		if (active.has(id)) return true;
		if (seen.has(id)) return false;
		seen.add(id);
		active.add(id);
		for (const parent of sources.get(id) ?? []) if (cycle(parent)) return true;
		active.delete(id);
		return false;
	}
	if (p.parts.some((v) => cycle(v.id))) return false;
	if (
		new Set(edges.map((e) => JSON.stringify([e.a, e.out, e.b, e.input])))
			.size !== edges.length
	)
		return false;
	return (
		new Set(edges.map((e) => e.id)).size === edges.length &&
		edges.every((e) => {
			const a = port(e.a, e.out),
				b = port(e.b, e.input);
			return (
				a &&
				b &&
				e.a !== e.b &&
				a.direction !== "input" &&
				b.direction !== "output" &&
				a.type === b.type
			);
		})
	);
}
