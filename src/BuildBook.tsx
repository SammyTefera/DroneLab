import { useState } from "react";
import { phase, phases, routes, supplies } from "./assemblyPlan";
import { link, vendor } from "./Inventory";
import { fmt, type Project } from "./model";
import { Plate } from "./Plate";
import { bom, csv, download, money, summary } from "./report";
import { conditionLabels, Drawing } from "./Studies";
import { selection } from "./selection";
import { scenario } from "./study";
import { nameOf } from "./wires";
export function Shopping({ p }: { p: Project }) {
	function exportList() {
		const rows = bom(p).map(({ v, qty, cost }) => [
			vendor(v),
			v.name,
			v.spec?.revision,
			v.quotedAt ? new Date(v.quotedAt).toISOString() : "",
			qty,
			selection(v, p.brief),
			money(v.price, v.currency),
			money(cost, v.currency),
			link(v) ?? v.spec?.source,
			v.origin,
		]);
		download(
			"shopping-list.csv",
			csv([
				[
					"Supplier",
					"Product",
					"Revision",
					"Unit price entered",
					"Qty",
					"Selection",
					"Each",
					"Total",
					"Source",
					"Evidence",
				],
				...rows,
				[summary(p)],
				["Confirm separately"],
				...supplies(p).map((s) => [s]),
				["Illustrative harness", "Destination", "Route mm", "Evidence"],
				...routes(p).map(({ edge, mm }) => [
					nameOf(edge.from, p.parts),
					nameOf(edge.to, p.parts),
					mm,
					"Schematic only. Measure actual cable run.",
				]),
			]),
			"text/csv",
		);
	}
	return (
		<details className="study">
			<summary>Shopping list and assembly guide</summary>
			<button type="button" onClick={exportList}>
				Download shopping list
			</button>
			<p>
				Confirm these supplies separately against kit contents. Quantities,
				cable gauges and prices require supplier confirmation.
			</p>
			<ul>
				{supplies(p).map((x) => (
					<li key={x}>{x}</li>
				))}
			</ul>
			<Guide p={p} />
		</details>
	);
}
function Guide({ p }: { p: Project }) {
	const [step, set] = useState(0);
	return (
		<div>
			<h4>
				Assembly review · {step + 1} / 5 · {phases[step][0]}
			</h4>
			<Drawing p={p} stage={step} />
			<p>{phases[step][1]}</p>
			{bom(p)
				.filter((r) => phase(r.v) === step)
				.map(({ v, qty }) => (
					<div key={v.id}>
						{qty} × {v.name}{" "}
						{link(v) && (
							<a href={link(v)} target="_blank" rel="noreferrer">
								Reference
							</a>
						)}
					</div>
				))}
			{step === 3 && <Harness p={p} />}
			<div className="row">
				{step > 0 && (
					<button type="button" onClick={() => set(step - 1)}>
						Previous
					</button>
				)}
				<button type="button" onClick={() => set((step + 1) % 5)}>
					{step === 4 ? "Start again" : "Next step"}
				</button>
			</div>
		</div>
	);
}
function Harness({ p }: { p: Project }) {
	const wires = routes(p);
	const span =
		Math.max(
			40,
			...wires.flatMap(
				(w) =>
					w.points?.map((pt) => Math.max(Math.abs(pt.x), Math.abs(pt.y))) ?? [],
			),
		) * 1.1;
	return (
		<>
			{wires.some((w) => w.mm) && (
				<svg
					role="img"
					aria-label="Harness layout"
					viewBox={[-span, -span, span * 2, span * 2].join(" ")}
					className="projectSketch"
				>
					{wires.map(({ edge, points }) => (
						<polyline
							key={edge.id}
							points={points?.map((v) => [v.x, -v.y].join(",")).join(" ")}
							fill="none"
							stroke={edge.signal ? "#4187ba" : "#cf594b"}
							strokeWidth={span * 0.022}
							strokeDasharray={edge.signal ? span * 0.04 : undefined}
						>
							<title>
								{edge.from.name} to {edge.to.name}
							</title>
						</polyline>
					))}
				</svg>
			)}
			<h4>Connection diagram · logical endpoints</h4>
			<p>
				Solid lines represent power and dashed lines represent signals. Lengths
				follow illustrative centerlines. Measure the physical run and service
				loops. Verify all manufacturer pinouts before wiring.
			</p>
			{!wires.length && <p>No connections recorded.</p>}
			{wires.map(({ edge: e, mm }) => (
				<div className="bookRoute" key={e.id}>
					<strong>
						{nameOf(e.from, p.parts)} → {nameOf(e.to, p.parts)}
					</strong>{" "}
					· {e.label} · {mm ? `${mm} mm estimated` : "Route unresolved"}
					<br />
					{e.detail}
				</div>
			))}
		</>
	);
}
export function Plates({ p }: { p: Project }) {
	const s = scenario(p, p.scenario ?? {});
	return (
		<div className="plates">
			<h2>{p.name}</h2>
			<Plate p={p} />
			<p>
				Conceptual plan · recorded XY placements · circles show available rotor
				diameters. No fit certification.
			</p>
			<h3>Assembly review</h3>
			{phases.map(([title, note], i) => (
				<div key={title}>
					<strong>
						{i + 1}. {title}
					</strong>{" "}
					{note}{" "}
					{bom(p)
						.filter((r) => phase(r.v) === i)
						.map((r) => `${r.qty} × ${r.v.name}`)
						.join(", ")}
				</div>
			))}
			<Harness p={p} />
			<h3>Sources and costs</h3>
			{bom(p).map(({ v, qty, cost }) => (
				<div key={v.id}>
					{qty} × {v.name} · {money(cost, v.currency)} ·{" "}
					{link(v) ?? v.spec?.source ?? v.origin}
				</div>
			))}
			{p.scenario && (
				<>
					<h3>Scenario (user assumptions)</h3>
					{Object.entries(p.scenario).map(([key, v]) => (
						<div key={key}>
							{conditionLabels[key as keyof typeof conditionLabels]} / {v}
						</div>
					))}
					<p>
						{[
							s.electrical != null && `Propulsion ${fmt(s.electrical)} W`,
							s.minutes != null && `Endurance ${fmt(s.minutes)} min`,
							s.moment != null && `Arm moment ${fmt(s.moment)} N m`,
						]
							.filter(Boolean)
							.join(" · ")}
					</p>
				</>
			)}
		</div>
	);
}
