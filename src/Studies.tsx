import { useMemo, useState } from "react";
import { inventory } from "./design";
import { family, scheme } from "./directory";
import type { StudioProps } from "./Hardware";
import { costs } from "./limitRules";
import { analyze, fmt, type Project } from "./model";
import { flight } from "./physics";
import { csv, download } from "./report";
import {
	type Conditions,
	evaluate,
	optimize,
	scenario,
	withQuotes,
} from "./study";

export function Drawing({ p, stage = 5 }: { p: Project; stage?: number }) {
	const points = p.parts.filter((v) => v.kind === "Motor");
	const span =
		Math.max(
			50,
			...p.parts.map(
				(v) => Math.max(Math.abs(v.x), Math.abs(v.y)) + (v.diameter ?? 0) / 2,
			),
		) * 1.1;
	const wing = scheme(family(p)) === "wing";
	const cg = analyze(p).cg;
	return (
		<svg
			className="projectSketch"
			viewBox={[-span, -span, span * 2, span * 2].join(" ")}
			aria-label={`${family(p)} layout`}
			role="img"
			fill="none"
			stroke="currentColor"
			strokeWidth={span * 0.014}
		>
			{p.parts.some((v) => v.kind === "Frame") && (
				<g fill="currentColor" fillOpacity=".15">
					{wing && (
						<path
							transform={`scale(${span})`}
							strokeWidth=".017"
							d="M-.96 -.03 L0 -.32 .96 -.03 .96 .11 0 .04 -.96 .11Z M0 -.75 L.07 .6 .31 .72 .31 .79 -.31 .79 -.31 .72 -.07 .6Z"
						/>
					)}
					{points.map((m) => (
						<path
							key={m.id}
							strokeWidth={span * 0.05}
							d={`M0 0 L${m.x} ${-m.y}`}
						/>
					))}
					<rect
						x={-span * 0.14}
						y={-span * 0.22}
						width={span * 0.28}
						height={span * 0.44}
						rx={span * 0.05}
					/>
				</g>
			)}
			{stage >= 1 &&
				points.map((m) => (
					<circle
						key={m.id}
						cx={m.x}
						cy={-m.y}
						r={span * 0.07}
						fill="currentColor"
					/>
				))}
			{stage >= 2 &&
				p.parts
					.filter(
						(v) =>
							v.kind !== "Frame" &&
							v.kind !== "Motor" &&
							v.kind !== "Propeller",
					)
					.map((v) => (
						<rect
							key={v.id}
							x={v.x - (v.spec?.width ?? span * 0.1) / 2}
							y={-v.y - (v.spec?.length ?? span * 0.15) / 2}
							width={v.spec?.width ?? span * 0.1}
							height={v.spec?.length ?? span * 0.15}
							fill="currentColor"
							fillOpacity=".15"
						/>
					))}
			{stage >= 4 &&
				p.parts
					.filter((v) => v.kind === "Propeller" && v.diameter)
					.map((v) => (
						<circle
							key={v.id}
							cx={v.x}
							cy={-v.y}
							r={Number(v.diameter) / 2}
							strokeDasharray={span * 0.05}
						/>
					))}
			{stage === 5 && cg && (
				<circle cx={cg[0]} cy={-cg[1]} r={span * 0.04} fill="currentColor" />
			)}
		</svg>
	);
}
export function Snapshot({ p }: { p: Project }) {
	const r = useMemo(() => evaluate(p), [p]);
	return (
		<div className="studySnapshot">
			<Drawing p={p} />
			<div>
				{r.budget.missing < p.parts.length && (
					<>
						<b>
							{r.budget.missing ? "Subtotal" : "Build cost"} USD{" "}
							{r.budget.total.toFixed(2)}
						</b>
						<br />
					</>
				)}
				{r.f.kg != null && `${fmt(r.f.kg * 1000)} g · `}
				{r.f.minutes != null && `${fmt(r.f.minutes)} min · `}
				{r.errors} {r.errors === 1 ? "error" : "errors"} · {r.warnings}{" "}
				{r.warnings === 1 ? "warning" : "warnings"}
				<br />
				{r.goals.length > 0 && (
					<span>
						{r.met} met / {r.goals.filter((x) => x === false).length} outside /{" "}
						{r.goals.filter((x) => x === null).length} unresolved ·{" "}
					</span>
				)}
				{p.updatedAt ? new Date(p.updatedAt).toLocaleString() : family(p)}
			</div>
		</div>
	);
}
export function Choices({
	savedProjects,
	p: original,
	apply,
}: {
	p: Project;
	savedProjects: Record<string, Project>;
	apply: (next: Project) => void;
}) {
	const [source, selectSource] = useState("");
	const reference = savedProjects[source];
	const p = reference
		? { ...original, parts: withQuotes(original.parts, reference) }
		: original;
	const [run, set] = useState<ReturnType<typeof optimize>>();
	const [selected, pick] = useState(-1);
	const next = run?.options[selected];
	return (
		<details className="study">
			<summary>Preview and compare builds</summary>
			{Object.values(savedProjects).some((v) =>
				v.parts.some((x) => x.quotedAt),
			) && (
				<label>
					Reuse unit quotes from
					<select
						value={source}
						onChange={(e) => {
							selectSource(e.target.value);
							pick(-1);
							set(undefined);
						}}
					>
						<option value="">Catalog prices only</option>
						{Object.entries(savedProjects)
							.filter(([, v]) => v.parts.some((x) => x.quotedAt))
							.map(([k, v]) => (
								<option key={k} value={k}>
									{v.name}
								</option>
							))}
					</select>
				</label>
			)}
			{reference && (
				<>
					<p>
						Review saved quotes before buying. Only unambiguous catalog matches
						transfer.
					</p>
					<button type="button" onClick={() => apply(p)}>
						Apply quotes to draft
					</button>
				</>
			)}
			<Snapshot p={p} />
			{!run ? (
				<button
					type="button"
					onClick={() =>
						set(
							optimize(
								p,
								reference ? withQuotes(inventory, reference) : inventory,
							),
						)
					}
				>
					Search alternatives
				</button>
			) : (
				<>
					<p>
						{run.count} combinations screened. Shortlist uses conflicts, goals
						and data coverage. Verify mounting, wiring, ratings and quotes
						before purchase.
					</p>
					{run.options.length === 0 && (
						<p>
							No comparable alternative found with current catalog evidence.
							Adjust requirements or select parts individually.
						</p>
					)}
					{run.options.map((x, i) => (
						<button
							type="button"
							className="candidate"
							key={x.label}
							aria-pressed={selected === i}
							onClick={() => pick(i)}
						>
							<strong>{x.label}</strong> · {x.changes.join(" / ")}
							<Snapshot p={x.p} />
						</button>
					))}
					{next && (
						<button type="button" onClick={() => apply(next.p)}>
							Use selected build
						</button>
					)}
				</>
			)}
		</details>
	);
}
export function Trade({
	p,
	list,
	id,
}: {
	p: Project;
	list: Record<string, Project>;
	id: string;
}) {
	const [key, set] = useState("");
	const candidate = list[key];
	const count = (x: Project, name: string) =>
		x.parts.filter((v) => v.name === name).length;
	const models = candidate
		? Array.from(
				new Set([...p.parts, ...candidate.parts].map((v) => v.name)),
			).filter((n) => count(p, n) !== count(candidate, n))
		: [];
	if (!Object.keys(list).some((k) => k !== id)) return null;
	return (
		<details className="study">
			<summary>Compare projects</summary>
			<label>
				Compare {p.name} with{" "}
				<select value={key} onChange={(e) => set(e.target.value)}>
					<option value="">Choose another saved project</option>
					{Object.entries(list)
						.filter(([k]) => k !== id)
						.map(([k, v]) => (
							<option key={k} value={k}>
								{v.name}
							</option>
						))}
				</select>
			</label>
			{candidate && key !== id && (
				<>
					<div className="compareGrid">
						{[p, candidate].map((v, i) => (
							<div key={String(i)}>
								<h4>{v.name}</h4>
								<Snapshot p={v} />
								<p>
									{family(v)}
									{flight(v).ideal != null &&
										` / Ideal hover ${fmt(flight(v).ideal)} W`}
									{flight(v).loading != null &&
										` / Disk loading ${fmt(flight(v).loading)} N/m²`}
								</p>
							</div>
						))}
					</div>
					{!models.length ? (
						<p>Same model quantities.</p>
					) : (
						<table>
							<thead>
								<tr>
									<th>Changes</th>
									<th>{p.name}</th>
									<th>{candidate.name}</th>
								</tr>
							</thead>
							<tbody>
								{models.map((n) => (
									<tr key={n}>
										<td>{n}</td>
										<td>{count(p, n)}</td>
										<td>{count(candidate, n)}</td>
									</tr>
								))}
							</tbody>
						</table>
					)}
				</>
			)}
		</details>
	);
}
export const conditionLabels = {
	payload: "Additional payload (g)",
	wind: "Headwind (m/s, negative for tailwind)",
	aux: "Other electrical demand (W)",
	arm: "Rotor arm (mm)",
	factor: "Static load multiplier",
	motorLoss: "Motor dissipation (W)",
	motorR: "Motor thermal resistance (K/W)",
	escLoss: "ESC dissipation (W)",
	escR: "ESC thermal resistance (K/W)",
	packR: "Pack resistance (ohm)",
};
export function Experiments({ p, change }: StudioProps) {
	const s = p.scenario ?? {};
	const r = scenario(p, s);
	const minutes = r.minutes ?? (!s.payload ? r.f.minutes : null),
		usable = r.f.usable;
	const values = [
		["Ideal hover with payload (W)", r.f.ideal],
		["Headwind drag (N)", r.drag],
		["Arm root moment (N m)", r.moment],
		["Motor temperature (°C)", r.motor],
		["ESC temperature (°C)", r.esc],
		["Hover propulsion from test curve (W)", r.electrical],
		["Total electrical (W)", r.input],
		["Pack current (A)", r.amps],
		["Internal heating (W)", r.loss],
		["Hover endurance (min)", r.minutes],
	] as const;
	const series = Array.from({ length: 11 }, (_, i) => {
		const payload = ((s.payload || 1000) * i) / 10;
		const t = scenario(p, { ...s, payload });
		return [payload, t.f.ideal, t.minutes];
	});
	return (
		<details className="study" id="payloadStudy">
			<summary>Payload, wind, battery and thermal study</summary>
			<p>
				Use measured losses and thermal resistances. Temperatures are ambient
				plus loss × resistance at equilibrium. Arm moment assumes equal vertical
				loads and a cantilever. Wind uses aligned airspeed and drag area. No
				structural or thermal rating is inferred.
			</p>
			<form
				className="fields"
				onSubmit={(e) => {
					e.preventDefault();
					const scenario: Conditions = Object.fromEntries(
						Array.from(new FormData(e.currentTarget))
							.filter(([, v]) => v !== "")
							.map(([k, v]) => [k, Number(v)]),
					);
					change({ ...p, scenario });
				}}
			>
				{(Object.keys(conditionLabels) as (keyof Conditions)[]).map((k) => (
					<label key={k}>
						{conditionLabels[k]}
						<input
							key={String(s[k])}
							name={k}
							type="number"
							min={
								k === "wind"
									? -200
									: ["arm", "factor"].includes(k)
										? 0.000001
										: 0
							}
							step="any"
							defaultValue={s[k]}
						/>
					</label>
				))}
				<button type="submit">Apply study</button>
			</form>
			<p>
				Use Conditions for air density, speed, drag area, ambient temperature
				and usable energy. A matching motor test series and other load input are
				required for electrical hover. Pack current assumes constant nominal
				voltage.
			</p>
			<table>
				<tbody>
					{values
						.filter(([, x]) => Number.isFinite(x))
						.map(([label, x]) => (
							<tr key={label}>
								<th>{label}</th>
								<td>{x == null ? null : fmt(x)}</td>
							</tr>
						))}
				</tbody>
			</table>
			{r.f.ideal != null && (
				<>
					<h4>Additional payload vs ideal hover power</h4>
					{series.map(([x, y]) => (
						<div key={x}>
							{x} g{" "}
							<meter min={0} max={Number(series[10][1])} value={Number(y)} />{" "}
							{fmt(y)} W
						</div>
					))}
					<button
						type="button"
						onClick={() =>
							download(
								"payload.csv",
								csv([["Added g", "Ideal W", "Estimated min"], ...series]),
								"text/csv",
							)
						}
					>
						Export payload study
					</button>
				</>
			)}
			{usable && minutes && (
				<>
					<h4>Usable energy remaining at constant demand</h4>
					{[0, 0.25, 0.5, 0.75, 1].map((t) => (
						<div key={t}>
							{fmt(t * minutes)} min <meter min="0" max="1" value={1 - t} />{" "}
							{fmt((1 - t) * usable)} Wh
						</div>
					))}
				</>
			)}
		</details>
	);
}

export function StatusStrip({
	p,
	nav,
}: {
	p: Project;
	nav: (page: string) => void;
}) {
	const f = useMemo(() => flight(p), [p]),
		b = costs(p);
	return (
		<div className="statusStrip">
			<button type="button" onClick={() => nav("Documentation")}>
				{b.missing < p.parts.length
					? `${b.missing ? "Subtotal" : "Cost"} USD ${b.total.toFixed(2)}`
					: "Parts list"}
			</button>
			<button type="button" onClick={() => nav("Performance")}>
				{f.minutes ? `${fmt(f.minutes)} min` : "Performance"}
			</button>
			<button
				type="button"
				onClick={() => {
					nav("Performance");
					requestAnimationFrame(() => {
						const study =
							document.querySelector<HTMLDetailsElement>("#payloadStudy");
						if (study) {
							study.open = true;
							study.scrollIntoView({ block: "start" });
						}
					});
				}}
			>
				{p.scenario?.payload != null
					? `Study payload ${p.scenario.payload} g`
					: "Payload study"}
			</button>
			<button type="button" onClick={() => nav("Verify")}>
				Review checks
			</button>
		</div>
	);
}
