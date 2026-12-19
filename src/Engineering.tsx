import { useMemo, useState } from "react";
import { Bench } from "./BenchPanel";
import { distribution, validate } from "./checks";
import { roleOf } from "./directory";
import type { StudioProps } from "./Hardware";
import { link, vendor } from "./Inventory";
import { analyze, fmt, type Project } from "./model";
import { flight, inertia, type Metric, metrics, sensitivity } from "./physics";
import { bom, breakdown, csv, download, reportText, residual } from "./report";

const labels = {
	gravity: "Gravity m/s²",
	density: "Direct density kg/m³",
	pressure: "Absolute pressure Pa",
	temperature: "Temperature °C",
	speed: "Airspeed m/s",
	dragArea: "Drag area m²",
	viscosity: "Viscosity Pa·s",
	length: "Reference length m",
	usable: "Usable fraction (0–1)",
	power: "Total average input W",
	clearance: "Minimum rotor gap mm",
};
const keys = Object.keys(metrics) as Metric[];
const options = [
	"power",
	"usable",
	"density",
	"speed",
	"dragArea",
	"payload",
] as const;
const titles = { ...labels, payload: "Extra payload kg" };
const outputs: Record<(typeof options)[number], Metric> = {
	power: "minutes",
	usable: "minutes",
	density: "ideal",
	speed: "drag",
	dragArea: "dragPower",
	payload: "loading",
};
export function Performance({ p, change }: StudioProps) {
	const [variable, select] = useState<(typeof options)[number]>("power");
	const [max, setMax] = useState(500);
	const f = useMemo(() => flight(p), [p]);
	const output = outputs[variable];
	const data = useMemo(
		() => sensitivity(p, variable, max, output),
		[p, variable, max, output],
	);
	const peak = Math.max(0.000001, ...data.map((v) => v.y ?? 0));
	return (
		<div className="engineering">
			<p>
				{p.n} configured rotors · {p.options?.gravity ?? 9.80665} m/s² gravity ·
				Preliminary estimates. A dash means missing inputs or unsupported
				geometry.
			</p>
			<details open>
				<summary>Conditions and assumptions</summary>
				<form
					className="fields"
					onSubmit={(e) => {
						e.preventDefault();
						const values = Object.fromEntries(
							Array.from(new FormData(e.currentTarget))
								.filter(([, v]) => v !== "")
								.map(([k, v]) => [k, Number(v)]),
						);
						change({ ...p, options: values });
					}}
				>
					{Object.entries(labels).map(([key, name]) => (
						<label key={key}>
							{name}
							<input
								type="number"
								step="any"
								min={key === "temperature" ? -273.149 : 0}
								max={key === "usable" ? 1 : 1e8}
								name={key}
								defaultValue={p.options?.[key as keyof typeof labels]}
							/>
						</label>
					))}
					<button className="primary" type="submit">
						Apply assumptions
					</button>
				</form>
			</details>
			<div className="sheet">
				<table>
					<thead>
						<tr>
							<th>Metric and method</th>
							<th>Value</th>
							<th>Unit</th>
						</tr>
					</thead>
					<tbody>
						{keys.map((k) => (
							<tr key={k}>
								<td>
									<details>
										<summary>{metrics[k][0]}</summary>
										{metrics[k][2]}
									</details>
								</td>
								<td>{fmt(f[k])}</td>
								<td>{metrics[k][1]}</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<Bench p={p} change={change} />
			<h3>Parameter sweep</h3>
			<p>
				21 deterministic scenarios from the active project. The saved design
				stays unchanged.
			</p>
			<div className="row">
				<select
					aria-label="Sweep variable"
					value={variable}
					onChange={(e) => {
						const key = e.target.value as typeof variable;
						select(key);
						setMax(
							{
								power: 500,
								usable: 1,
								density: 2,
								speed: 30,
								dragArea: 1,
								payload: 2,
							}[key],
						);
					}}
				>
					{options.map((k) => (
						<option key={k} value={k}>
							{titles[k]}
						</option>
					))}
				</select>
				<label>
					Upper bound{" "}
					<input
						type="range"
						min=".01"
						step=".01"
						max={variable === "usable" ? 1 : variable === "power" ? 5000 : 100}
						value={max}
						onChange={(e) => setMax(Number(e.target.value))}
					/>
					{max}
				</label>
			</div>
			{data.every((v) => v.y !== null) ? (
				<>
					<svg
						width="100%"
						viewBox="0 0 640 230"
						role="img"
						aria-label={metrics[output][0]}
					>
						<text x="12" y="17" fill="currentColor">
							{metrics[output][0]} ({metrics[output][1]})
						</text>
						{data.map(({ x, y }, i) => (
							<rect
								key={x}
								x={60 + i * 27}
								y={186 - (150 * (y ?? 0)) / peak}
								width="18"
								height={(150 * (y ?? 0)) / peak}
								fill="currentColor"
							>
								<title>
									{fmt(x)} → {fmt(y)} {metrics[output][1]}
								</title>
							</rect>
						))}
						<text x="0" y="40" fill="currentColor">
							{fmt(peak)}
						</text>
						<text x="38" y="186" fill="currentColor">
							0
						</text>
						<text x="60" y="216" fill="currentColor">
							{fmt(data[0].x)} — {titles[variable]} — {max}
						</text>
					</svg>
					<button
						type="button"
						onClick={() =>
							download(
								"sweep.csv",
								csv([
									[titles[variable], metrics[output].slice(0, 2).join(" ")],
									...data.map((v) => [v.x, v.y]),
								]),
							)
						}
					>
						Export sweep CSV
					</button>
				</>
			) : (
				<p>Complete inputs for {metrics[output][0]} to plot this sweep.</p>
			)}
		</div>
	);
}
export function Checks({
	p,
	pick,
}: {
	p: Project;
	pick: (id: string) => void;
}) {
	const [status, filter] = useState(""),
		[query, search] = useState("");
	const all = useMemo(() => validate(p), [p]);
	const rows = all.filter(
		(r) =>
			(!status || status === r.status) &&
			[
				r.rule,
				r.message,
				...p.parts.filter((v) => r.ids.includes(v.id)).map((v) => v.name),
			]
				.join(" ")
				.toLowerCase()
				.includes(query.toLowerCase()),
	);
	return (
		<div className="engineering">
			<h3>Engineering checks · {all.length}</h3>
			<div className="row">
				<select
					aria-label="Check status"
					value={status}
					onChange={(e) => filter(e.target.value)}
				>
					<option value="">All checks</option>
					{["Fail", "Unknown", "Warning", "Pass"].map((s) => (
						<option key={s} value={s}>
							{s} ({all.filter((v) => v.status === s).length})
						</option>
					))}
				</select>
				<input
					type="search"
					placeholder="Rule or component"
					aria-label="Filter checks"
					value={query}
					onChange={(e) => search(e.target.value)}
				/>
			</div>
			{!rows.length && <p>No matching checks.</p>}
			{rows.map((r) => (
				<section key={JSON.stringify(r)}>
					<div>
						<b>
							{r.status} · {r.rule}
						</b>
						<p>{r.message}</p>
						<div className="row">
							{p.parts
								.filter((v) => r.ids.includes(v.id))
								.map((v) => (
									<button key={v.id} type="button" onClick={() => pick(v.id)}>
										{v.alias || v.name}
									</button>
								))}
						</div>
					</div>
				</section>
			))}
		</div>
	);
}
export function Budget({ p }: { p: Project }) {
	const rails = distribution(p);
	return (
		<details>
			<summary>Rail budgets ({rails.length})</summary>
			<p>
				Supply tree only. Conversion requires an explicit regulated output,
				input voltage and efficiency. Check operating currents and pass-through
				paths.
			</p>
			{rails.map((r) => (
				<section key={r.source.id}>
					<div>
						{r.source.name} · {fmt(r.voltage)} V · {fmt(r.known)} A known ·{" "}
						{r.unknown} unknown · {fmt(r.watts)} W
						<p>
							{r.over
								? "Over limit"
								: r.margin === null
									? "Headroom unknown"
									: `${fmt(r.margin)} A remaining · ${fmt(r.percent)}%`}
						</p>
						{r.percent !== null && (
							<meter
								aria-label="Current utilization"
								min={0}
								max={100}
								value={r.percent}
							/>
						)}
					</div>
				</section>
			))}
		</details>
	);
}
export function Records({ p, change }: StudioProps) {
	return (
		<div className="engineering">
			<details>
				<summary>Test records ({p.observations?.length ?? 0})</summary>
				<form
					className="fields"
					onSubmit={(e) => {
						e.preventDefault();
						const d = Object.fromEntries(new FormData(e.currentTarget));
						const record = {
							...d,
							id: crypto.randomUUID(),
							predicted: Number(d.predicted),
							measured: Number(d.measured),
						} as NonNullable<Project["observations"]>[number];
						change({ ...p, observations: [...(p.observations ?? []), record] });
					}}
				>
					{[
						"title",
						"date",
						"category",
						"revision",
						"objective",
						"configuration",
						"environment",
						"instrument",
						"method",
						"unit",
						"predicted",
						"measured",
						"notes",
						"status",
						"followUp",
					].map((k) => (
						<label key={k}>
							{k}
							<input
								name={k}
								required={[
									"title",
									"date",
									"unit",
									"predicted",
									"measured",
								].includes(k)}
								maxLength={500}
								step="any"
								type={
									k === "date"
										? "date"
										: ["predicted", "measured"].includes(k)
											? "number"
											: "text"
								}
							/>
						</label>
					))}
					<button type="submit">Record observation</button>
				</form>
				{p.observations?.map((o) => {
					const r = residual(o.measured, o.predicted);
					return (
						<section key={o.id}>
							<div>
								{o.title} · {o.date} · {o.predicted} predicted / {o.measured}{" "}
								measured {o.unit}
								<p>
									Measured minus predicted {fmt(r.error)} {o.unit} · absolute
									error relative to measured {fmt(r.ape)}%
								</p>
								{o.notes}
							</div>
							<button
								type="button"
								onClick={() => {
									if (confirm("Delete observation?"))
										change({
											...p,
											observations: p.observations?.filter((t) => t !== o),
										});
								}}
							>
								Delete observation
							</button>
						</section>
					);
				})}
			</details>
		</div>
	);
}
export function Documentation({
	p,
	change,
	pick,
}: StudioProps & { pick: (id: string) => void }) {
	const [q, search] = useState("");
	const rows = bom(p).filter((r) =>
		r.v.name.toLowerCase().includes(q.toLowerCase()),
	);
	const text = reportText(p),
		a = analyze(p);
	return (
		<div className="engineering">
			<h3>Bill of materials</h3>
			<div className="row">
				<input
					type="search"
					aria-label="Search BOM"
					value={q}
					onChange={(e) => search(e.target.value)}
				/>
				<button
					type="button"
					onClick={() =>
						download(
							"parts.csv",
							csv([
								[
									"Maker",
									"Model",
									"Role",
									"Count",
									"Each g",
									"Combined g",
									"Origin",
								],
								...rows.map(({ v, qty, total }) => [
									vendor(v),
									v.name,
									roleOf(v),
									qty,
									v.mass,
									total,
									v.origin,
								]),
							]),
						)
					}
				>
					Grouped CSV
				</button>
			</div>
			<div className="sheet">
				<table>
					<thead>
						<tr>
							<th>Model</th>
							<th>Source</th>
							<th>Qty</th>
							<th>Each g</th>
							<th>Total g</th>
						</tr>
					</thead>
					<tbody>
						{rows.map(({ v, qty, total }) => (
							<tr key={v.id}>
								<td>
									<button type="button" onClick={() => pick(v.id)}>
										{v.name}
									</button>
								</td>
								<td>
									{link(v) ? (
										<a target="_blank" rel="noreferrer" href={link(v)}>
											{vendor(v)}
										</a>
									) : (
										v.origin
									)}
								</td>
								<td>{qty}</td>
								<td>{fmt(v.mass)}</td>
								<td>{fmt(total)}</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<details>
				<summary>Estimated diagonal inertia</summary>
				<p>
					Diagonal inertia about CG, kg m<sup>2</sup> (X / Y / Z). Uniform
					axis-aligned boxes plus parallel-axis correction.
				</p>
				{inertia(p)
					?.map((n) => n.toPrecision(5))
					.join(" / ") ??
					"Enter each component mass and box dimensions. Rotated solids are unsupported."}
			</details>
			<h3>Mass by category · known grams</h3>
			<p>CG mm {a.cg?.map(fmt).join(" / ") ?? "unavailable"}</p>
			{breakdown(p).map(([name, r]) => (
				<div key={name}>
					{name} · {fmt(r.mass)} g known · {r.unknown} missing
					<meter
						aria-label={name}
						min={0}
						max={Math.max(
							1,
							p.parts.reduce((n, v) => n + (v.mass ?? 0), 0),
						)}
						value={r.mass}
					/>
				</div>
			))}
			<details>
				<summary>Review checklist</summary>
				{[
					"Mechanical layout",
					"Electrical references",
					"Catalog data",
					"Assumptions",
					"Open findings",
					"Tests",
					"Revisions",
				].map((k) => (
					<p key={k}>
						<label>
							<input
								type="checkbox"
								checked={p.review?.includes(k) ?? false}
								onChange={(e) =>
									change({
										...p,
										review: e.target.checked
											? [...(p.review ?? []), k]
											: p.review?.filter((v) => v !== k),
									})
								}
							/>
							{k}
						</label>
					</p>
				))}
			</details>
			<div className="row">
				<button
					type="button"
					onClick={() => download("engineering.md", text, "text/markdown")}
				>
					Markdown report
				</button>
				<button type="button" onClick={() => window.print()}>
					Print report
				</button>
			</div>
			<details className="preview">
				<summary>Report preview</summary>
				<div style={{ whiteSpace: "pre-wrap" }}>{text}</div>
			</details>
			<div className="printReport">{text}</div>
		</div>
	);
}
