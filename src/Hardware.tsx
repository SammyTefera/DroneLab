import { saveModels } from "./catalogTools";
import { type Part, type Project, part } from "./model";
import { controllerPorts } from "./PinReference";
import { protocol, terminal, validGraph } from "./schema";

export type StudioProps = { p: Project; change: (p: Project) => void };
const dimensions = {
	length: "Length mm",
	width: "Width mm",
	height: "Height mm",
	mount: "Mount spacing mm",
	hole: "Hole diameter mm",
	shaft: "Shaft mm",
	bore: "Bore mm",
	cells: "Series cells",
	cellFull: "Maximum cell V",
	cellMin: "Minimum cell V",
	output: "Regulated V",
	limit: "Output limit A",
	efficiency: "Conversion efficiency (0–1)",
	rpm: "Operating RPM",
	kv: "KV",
	pitch: "Pitch mm",
	blades: "Blade count",
};
export function Instance({
	p,
	v,
	change,
	pick,
}: StudioProps & { v: Part; pick: (id: string) => void }) {
	function update(next: Part) {
		const result = part.safeParse(next);
		if (!result.success)
			return alert(
				result.error.issues
					.map((i) => `${i.path.join(".")} ${i.message}`)
					.join("\n"),
			);
		change({ ...p, parts: p.parts.map((t) => (t === v ? result.data : t)) });
	}
	const ports = v.terminals ?? [];
	const presets = controllerPorts(v).filter(
		(t) => !ports.some((x) => x.id === t.id),
	);
	return (
		<div className="hardware">
			{v.origin === "User" && (
				<button
					type="button"
					onClick={async () => {
						const name = prompt("Local model name", v.name);
						if (!name?.trim()) return;
						try {
							await saveModels([
								{
									...v,
									id: crypto.randomUUID(),
									name,
									alias: undefined,
									x: 0,
									y: 0,
									z: 0,
									from: null,
									signal: null,
								},
							]);
							alert("Saved to local catalog.");
						} catch {
							alert("Could not save. Check the name and local storage.");
						}
					}}
				>
					Save to catalog
				</button>
			)}
			<details>
				<summary>Placement and specifications</summary>
				<form
					className="fields"
					onSubmit={(e) => {
						e.preventDefault();
						const d = new FormData(e.currentTarget);
						const num = (k: string) =>
							d.get(k) ? Number(d.get(k)) : undefined;
						const snap = num("snap");
						const coord = (k: string) =>
							snap
								? Math.round(Number(d.get(k)) / snap) * snap
								: Number(d.get(k));
						update({
							...v,
							alias: String(d.get("alias")),
							notes: String(d.get("notes")),
							x: coord("x"),
							y: coord("y"),
							z: coord("z"),
							rotation: [
								Number(d.get("rx")),
								Number(d.get("ry")),
								Number(d.get("rz")),
							],
							spec: {
								...v.spec,
								...Object.fromEntries(
									Object.keys(dimensions)
										.filter((k) => d.has(k))
										.map((k) => [k, num(k)]),
								),
								source: String(d.get("source")),
							},
							...(v.origin === "User"
								? Object.fromEntries(
										[
											"mass",
											"volts",
											"amps",
											"min",
											"max",
											"ah",
											"diameter",
											"thrust",
										]
											.filter((k) => d.has(k))
											.map((k) => [k, num(k) ?? null]),
									)
								: {}),
						});
					}}
				>
					<label>
						Instance name
						<input name="alias" maxLength={80} defaultValue={v.alias} />
					</label>
					<label>
						Notes
						<input name="notes" maxLength={500} defaultValue={v.notes} />
					</label>
					{(["x", "y", "z"] as const).map((k, i) => (
						<div key={k}>
							<label>
								{k} mm
								<input
									required
									type="number"
									step="any"
									name={k}
									defaultValue={v[k]}
								/>
							</label>
							<label>
								Rotate {k} °
								<input
									type="number"
									step="any"
									required
									min="-360"
									max="360"
									name={`r${k}`}
									defaultValue={v.rotation?.[i] ?? 0}
								/>
							</label>
						</div>
					))}
					<label>
						Snap mm
						<input type="number" min=".001" step="any" name="snap" />
					</label>

					{v.origin === "User" &&
						Object.entries({
							mass: "Mass g",
							volts: "Nominal V",
							amps: "Current or battery limit A",
							min: "Minimum V",
							max: "Maximum V",
							ah: "Capacity Ah",
							diameter: "Diameter mm",
							thrust: "Static thrust gf",
						})
							.filter(([k]) => v[k as "mass"] != null)
							.map(([k, label]) => (
								<label key={k}>
									{label}
									<input
										name={k}
										type="number"
										step="any"
										min="0"
										defaultValue={v[k as "mass"] ?? ""}
									/>
								</label>
							))}
					{Object.entries(dimensions)
						.filter(([k]) => v.spec?.[k as "length"] != null)
						.filter(
							([k]) =>
								!["cells", "cellFull", "cellMin"].includes(k) ||
								v.kind === "Battery",
						)
						.map(([k, label]) => (
							<label key={k}>
								{label}
								<input
									type="number"
									step="any"
									min="0"
									name={k}
									defaultValue={v.spec?.[k as "length"]}
								/>
							</label>
						))}
					<label>
						Source or method
						<input
							name="source"
							defaultValue={v.spec?.source}
							maxLength={500}
						/>
					</label>
					<button className="primary" type="submit">
						Apply changes
					</button>
					<button
						type="button"
						onClick={() => update({ ...v, x: 0, y: 0, z: 0 })}
					>
						Center at origin
					</button>
				</form>
			</details>
			<details>
				<summary>Ports ({ports.length})</summary>
				{presets.length > 0 && ports.length + presets.length <= 32 && (
					<button
						type="button"
						onClick={() => update({ ...v, terminals: [...ports, ...presets] })}
					>
						Add documented Pixhawk 6C interfaces
					</button>
				)}
				{ports.map((t) => (
					<p key={t.id}>
						{t.id} · {t.type} · {t.direction} {t.connector} {t.pins?.join(", ")}
						<button
							type="button"
							onClick={() => {
								if (
									p.connections?.some(
										(c) =>
											(c.a === v.id && c.out === t.id) ||
											(c.b === v.id && c.input === t.id),
									)
								)
									return alert("Disconnect this port in Wire first.");
								const next = ports.filter((a) => a !== t);

								update({ ...v, terminals: next });
							}}
						>
							Remove port
						</button>
					</p>
				))}
				<form
					className="fields"
					onSubmit={(e) => {
						e.preventDefault();
						const d = Object.fromEntries(new FormData(e.currentTarget));
						const t = terminal.safeParse({
							...d,
							logic: d.logic ? Number(d.logic) : undefined,
							required: !!d.required,
							pins: String(d.pins)
								.split(",")
								.map((x) => x.trim())
								.filter(Boolean),
						});
						if (
							!t.success ||
							ports.length >= 32 ||
							ports.some((a) => a.id === t.data.id)
						)
							return alert(
								"Use a unique port name, valid logic level and at most 32 ports.",
							);
						const next = [...ports, t.data];
						update({ ...v, terminals: next });

						e.currentTarget.reset();
					}}
				>
					<label>
						Port name
						<input required name="id" maxLength={48} />
					</label>
					<label>
						Interface
						<select name="type">
							{protocol.options.map((t) => (
								<option key={t}>{t}</option>
							))}
						</select>
					</label>
					<label>
						Direction
						<select name="direction">
							{["input", "output", "bidirectional", "passive"].map((t) => (
								<option key={t}>{t}</option>
							))}
						</select>
					</label>
					<label>
						Connector
						<input name="connector" />
					</label>
					<label>
						Pin names, comma separated
						<input name="pins" />
					</label>
					<label>
						Logic V<input type="number" step="any" name="logic" />
					</label>
					<label>
						<input type="checkbox" name="required" /> Required
					</label>
					<button type="submit">Add port</button>
				</form>
			</details>
			<button
				type="button"
				onClick={() => {
					if (p.parts.length >= 128) return alert("128 component limit");
					const copy = {
						...v,
						id: crypto.randomUUID(),
						from: null,
						signal: null,
					};
					change({ ...p, parts: [...p.parts, copy] });
					pick(copy.id);
				}}
			>
				Duplicate component
			</button>
		</div>
	);
}
export function PortLinks({ p, change }: StudioProps) {
	const ports = p.parts.flatMap(
		(v, i) =>
			v.terminals?.map((t) => ({
				v,
				t,
				label: `${i + 1}. ${v.alias || v.name} / ${t.id} · ${t.type}`,
			})) ?? [],
	);
	return (
		<details>
			<summary>Port connections ({p.connections?.length ?? 0})</summary>
			{!ports.length ? (
				<p>
					Select a part in Assembly and add its documented ports under Ports.
				</p>
			) : (
				<form
					className="fields"
					onSubmit={(e) => {
						e.preventDefault();
						const d = new FormData(e.currentTarget);
						const a = ports[Number(d.get("from"))],
							b = ports[Number(d.get("to"))];
						const value = (k: string) => String(d.get(k) ?? "");
						const edge = {
							id: crypto.randomUUID(),
							a: a.v.id,
							b: b.v.id,
							out: a.t.id,
							input: b.t.id,
							label: value("label"),
							mapping: value("mapping"),
							notes: value("notes"),
							resistance: value("r") ? Number(value("r")) : undefined,
							current: value("i") ? Number(value("i")) : undefined,
						};
						const next = {
							...p,
							connections: [...(p.connections ?? []), edge],
						};
						if (!validGraph(next))
							return alert(
								"Choose different components with matching interfaces and compatible directions.",
							);
						if (
							p.connections?.some(
								(c) =>
									c.a === edge.a &&
									c.b === edge.b &&
									c.out === edge.out &&
									c.input === edge.input,
							)
						)
							return alert("Connection already exists.");
						change(next);
					}}
				>
					{["from", "to"].map((k) => (
						<label key={k}>
							{k}
							<select name={k} required>
								<option value="">Select port</option>
								{ports.map(({ label, t }, i) =>
									t.direction === (k === "from" ? "input" : "output") ? null : (
										<option key={label} value={i}>
											{label}
										</option>
									),
								)}
							</select>
						</label>
					))}
					{["label", "mapping", "notes"].map((k) => (
						<label key={k}>
							{k}
							<input name={k} maxLength={500} />
						</label>
					))}
					<label>
						Round trip Ω<input type="number" step="any" min="0" name="r" />
					</label>
					<label>
						Operating A<input type="number" step="any" min="0" name="i" />
					</label>
					<button type="submit">Connect ports</button>
				</form>
			)}
			{p.connections?.map((c) => (
				<section key={c.id}>
					{c.label} · {c.out} → {c.input}
					<button
						type="button"
						onClick={() => {
							const label = prompt("Connection label", c.label);
							if (label !== null)
								change({
									...p,
									connections: p.connections?.map((e) =>
										e === c ? { ...e, label } : e,
									),
								});
						}}
					>
						Relabel
					</button>
					<button
						type="button"
						onClick={() =>
							change({
								...p,
								connections: p.connections?.filter((e) => e !== c),
							})
						}
					>
						Disconnect
					</button>
				</section>
			))}
		</details>
	);
}
