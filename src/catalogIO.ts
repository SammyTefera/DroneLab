import { kinds, make, type Part, part } from "./model.ts";
export function asCustom(v: Part): Part {
	return part.parse({
		...v,
		id: crypto.randomUUID(),
		origin: "User",
		name: `${v.name.slice(0, 69)} (custom)`,
		from: null,
		signal: null,
		x: 0,
		y: 0,
		z: 0,
		alias: undefined,
	});
}
export function previewCatalog(text: string, csv: boolean, existing: Part[]) {
	let rows: unknown[];
	let columns = 5;
	if (csv) {
		const [header, ...lines] = text.trim().split(/\r?\n/);
		if (header === "name,kind,mass_g,volts,amps,price,currency") columns = 7;
		else if (header !== "name,kind,mass_g,volts,amps")
			throw Error(
				"Expected name,kind,mass_g,volts,amps with optional ,price,currency",
			);
		rows = lines.map((line) => line.split(","));
	} else {
		rows = JSON.parse(text);
		if (!Array.isArray(rows))
			throw Error("Expected a JSON array of custom components.");
	}
	if (rows.length > 128 || !rows.length)
		throw Error("Import between 1 and 128 models.");
	const ids = new Set(existing.map((v) => v.id)),
		names = new Set(existing.map((v) => v.name.toLowerCase()));
	const accepted: Part[] = [],
		errors: string[] = [];
	for (const [i, row] of rows.entries()) {
		try {
			let v: Part;
			if (csv && Array.isArray(row)) {
				const [name, kind, mass, volts, amps] = row;
				if (row.length !== columns || !kinds.includes(kind))
					throw Error("Invalid category or column count");
				const n = (x: string) => (x.trim() ? Number(x) : null);
				v = make(kind, name, {
					mass: n(mass),
					volts: n(volts),
					amps: n(amps),
					...(columns === 7
						? { price: n(row[5]), currency: row[6] || null }
						: {}),
				});
			} else v = part.parse(row);
			if (v.origin !== "User" || v.from || v.signal)
				throw Error("Expected a detached User definition");
			if (ids.has(v.id) || names.has(v.name.toLowerCase()))
				throw Error("Duplicate ID or model");
			accepted.push(v);
			ids.add(v.id);
			names.add(v.name.toLowerCase());
		} catch (err) {
			errors.push(
				`Row ${i + 1} · ${err instanceof Error ? err.message.slice(0, 140) : "Invalid record"}`,
			);
		}
	}
	return { accepted, errors };
}
