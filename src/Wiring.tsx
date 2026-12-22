import {
	ArrowRight,
	ChevronRight,
	List,
	Network,
	RotateCcw,
	ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { roleOf } from "./directory";
import { Budget } from "./Engineering";
import { PortLinks } from "./Hardware";
import { link } from "./Inventory";
import { load, type Part, type Project, supplies } from "./model";
import { PinReference } from "./PinReference";
import { csv, download, table } from "./report";
import { nameOf, paths } from "./wires";

const defaultZoom = 88;
const initialView = { scale: defaultZoom, x: 0, y: 0 };
function useMapView(enabled: boolean) {
	const graph = useRef<HTMLDivElement>(null);
	const [view, setView] = useState(initialView);
	const drag = useRef<{ x: number; y: number; active: boolean } | null>(null);
	const move = useCallback(function move(
		dx: number,
		dy: number,
		factor = 1,
		x = 0,
		y = 0,
	) {
		const el = graph.current;
		if (!el) return;
		const w = el.clientWidth / 2,
			h = el.clientHeight / 2;
		setView((old) => {
			const scale = Math.min(500, Math.max(65, old.scale * factor));
			const ratio = scale / old.scale;
			const limit = (size: number, value: number) => {
				const max = size * Math.max(0, scale / 100 - 0.5);
				return Math.min(max, Math.max(-max, value));
			};
			return {
				scale,
				x: limit(w, (old.x - x) * ratio + x + dx),
				y: limit(h, (old.y - y) * ratio + y + dy),
			};
		});
	}, []);
	useEffect(() => {
		const el = graph.current;
		if (!enabled || !el) return;
		function pinch(event: WheelEvent) {
			if (!event.ctrlKey || !el) return;
			event.preventDefault();
			const rect = el.getBoundingClientRect();
			move(
				0,
				0,
				Math.exp(-event.deltaY * 0.012),
				event.clientX - rect.left - rect.width / 2,
				event.clientY - rect.top - rect.height / 2,
			);
		}
		let previous = 1;
		function gesture(event: Event) {
			event.preventDefault();
			const scale = (event as Event & { scale: number }).scale;
			if (event.type === "gesturechange" && scale > 0)
				move(0, 0, scale / previous);
			previous = scale || 1;
		}
		el.addEventListener("wheel", pinch, { passive: false });
		el.addEventListener("gesturestart", gesture);
		el.addEventListener("gesturechange", gesture);
		return () => {
			el.removeEventListener("wheel", pinch);
			el.removeEventListener("gesturestart", gesture);
			el.removeEventListener("gesturechange", gesture);
		};
	}, [enabled, move]);
	return {
		view,
		reset: () => setView(initialView),
		zoom: (scale: number) => move(0, 0, scale / view.scale),
		bindings: {
			ref: graph,
			onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
				if (e.button === 0)
					drag.current = { x: e.clientX, y: e.clientY, active: false };
			},
			onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
				const start = drag.current;
				if (!start || !(e.buttons & 1)) return;
				const dx = e.clientX - start.x,
					dy = e.clientY - start.y;
				if (!start.active && Math.hypot(dx, dy) < 5) return;
				e.currentTarget.setPointerCapture(e.pointerId);
				drag.current = { x: e.clientX, y: e.clientY, active: true };
				move(dx, dy);
			},
			onPointerCancel() {
				drag.current = null;
			},
			onClickCapture(e: React.MouseEvent) {
				if (drag.current?.active && e.detail) e.stopPropagation();
				drag.current = null;
			},
		},
	};
}

function SafetyNotice({ dismiss }: { dismiss: () => void }) {
	const ref = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		ref.current?.showModal();
	}, []);
	return (
		<dialog
			ref={ref}
			className="detailSheet safety"
			aria-labelledby="safetyTitle"
			onClose={dismiss}
		>
			<ShieldCheck />
			<h2 id="safetyTitle">Before you wire</h2>
			<p>
				Planning view only. Disconnect the battery and remove propellers before
				wiring. Check the exact board revision, polarity and ratings against the
				manufacturer diagram before soldering or applying power.
			</p>
			<button
				type="button"
				className="primary"
				onClick={() => ref.current?.close()}
			>
				Got it
			</button>
		</dialog>
	);
}
type Props = {
	projectId: string;
	p: Project;
	power: boolean;
	pick: (id: string) => void;
	change: (p: Project) => void;
};
export function Wiring({ projectId, p, power, pick, change }: Props) {
	const [schedule, setSchedule] = useState(false);
	const noticeKey = `dronelab.wiringNotice.${projectId}`;
	const [notice, setNotice] = useState(() => !localStorage.getItem(noticeKey));
	const [focus, trace] = useState("");
	const [edge, inspect] = useState<Edge>();
	const { nodes, links } = paths(p);
	const { view, reset, zoom, bindings } = useMapView(
		!schedule && nodes.length > 0,
	);
	const scale = Math.round(view.scale);
	const edges = links.filter((e) => !power || !e.signal);
	const id = nodes.some((v) => v.id === focus) ? focus : "";

	const groups: Part[][] = [];
	function level(v: Part): number {
		const parent =
			nodes.find((b) => b.id === v.from) ??
			edges.find((e) => e.to === v && /^power( |$)/.test(e.label))?.from;
		if (parent) return level(parent) + 1;
		if (v.kind === "Battery") return 0;
		return v.signal ? 2 : 1;
	}
	const shown = nodes.filter(
		(v) =>
			v.kind === "Battery" ||
			edges.some((e) => e.to === v || e.from === v) ||
			id === v.id,
	);
	for (const v of edges.length ? shown : nodes) {
		const l = level(v);
		groups[l] ??= [];
		groups[l].push(v);
	}
	const layers = groups.filter(Boolean);
	const width = Math.max(720, layers.length * 230);
	const height = Math.max(
		310,
		Math.max(0, ...layers.map((g) => g.length)) * 82 + 40,
	);
	const [moving, setMoving] = useState<{ id: string; x: number; y: number }>();
	const blocked = useRef(false);
	const points = new Map(
		layers.flatMap((group, i) =>
			group.map(
				(v, j) =>
					[
						v,
						{
							x:
								moving?.id === v.id
									? moving.x
									: (v.layout?.[0] ?? ((i + 0.5) * width) / layers.length),
							y:
								moving?.id === v.id
									? moving.y
									: (v.layout?.[1] ?? ((j + 0.5) * height) / group.length),
						},
					] as const,
			),
		),
	);
	function assign(v: Part, key: "from" | "signal", value: string) {
		change({
			...p,
			parts: p.parts.map((c) => (c === v ? { ...c, [key]: value || null } : c)),
		});
	}
	function valid(b: Part, v: Part) {
		if (!supplies(b, v)) return false;
		let source: Part | undefined = b;
		while (source) {
			if (source === v) return false;
			const id: string | null = source.from;
			source = nodes.find((c) => c.id === id);
		}
		return true;
	}
	const top = 0,
		bottom = Math.max(
			height,
			...Array.from(points.keys(), (v) => (v.layout?.[1] ?? 0) + 40),
		);
	const span = Math.max(
		width,
		...Array.from(points.keys(), (v) => (v.layout?.[0] ?? 0) + 95),
	);
	function nodeDrag(node: Part) {
		return {
			onPointerDown(e: React.PointerEvent<SVGGElement>) {
				if (e.button !== 0) return;
				e.stopPropagation();
				const el = e.currentTarget;
				const matrix = el.ownerSVGElement?.getScreenCTM()?.inverse();
				const start = points.get(node);
				if (!matrix || !start) return;
				blocked.current = false;
				const origin = new DOMPoint(e.clientX, e.clientY).matrixTransform(
					matrix,
				);
				el.setPointerCapture(e.pointerId);
				let layout: [number, number] | undefined;
				el.onpointermove = (event) => {
					const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(
						matrix,
					);
					if (
						!layout &&
						Math.hypot(event.clientX - e.clientX, event.clientY - e.clientY) < 5
					)
						return;
					layout = [
						Math.max(85, Math.min(9900, span - 85, start.x + pt.x - origin.x)),
						Math.max(
							36,
							Math.min(9900, bottom - 36, start.y + pt.y - origin.y),
						),
					];
					blocked.current = true;
					setMoving({ id: node.id, x: layout[0], y: layout[1] });
				};
				el.onlostpointercapture = () => {
					el.onpointermove = null;
					el.onlostpointercapture = null;
					setMoving(undefined);
					if (layout)
						change({
							...p,
							parts: p.parts.map((t) => (t === node ? { ...t, layout } : t)),
						});
				};
			},
		};
	}
	const chosen = nodes.find((v) => v.id === id);
	const title = (v: Part) => nameOf(v, nodes);
	const rows = edges
		.map((edge, i) => ({ edge, number: i + 1 }))
		.filter(({ edge }) => !id || edge.from.id === id || edge.to.id === id);
	const inputs = nodes.filter(
		(v) => load(v) && (!power || !v.from) && (!id || v === chosen),
	);
	return (
		<div className={schedule ? "wiring" : "wiring mapView"}>
			{edge && <Connection edge={edge} close={() => inspect(undefined)} />}
			{notice && (
				<SafetyNotice
					dismiss={() => {
						localStorage.setItem(noticeKey, "seen");
						setNotice(false);
					}}
				/>
			)}
			{!nodes.length ? (
				<p>Add a battery and electrical parts from Catalog to start.</p>
			) : (
				<>
					<div className="mapbar">
						<div
							role="tablist"
							aria-label={power ? "Power views" : "Wiring views"}
							className="diagramTabs"
						>
							{[false, true].map((isList) => (
								<button
									key={String(isList)}
									type="button"
									role="tab"
									id={isList ? "scheduleTab" : "mapTab"}
									aria-controls="diagramPanel"
									aria-selected={schedule === isList}
									tabIndex={schedule === isList ? 0 : -1}
									onClick={() => setSchedule(isList)}
									onKeyDown={(e) => {
										if (
											!["ArrowLeft", "ArrowRight", "Home", "End"].includes(
												e.key,
											)
										)
											return;
										e.preventDefault();
										const next =
											e.key === "Home"
												? false
												: e.key === "End"
													? true
													: !schedule;
										setSchedule(next);
										document
											.getElementById(next ? "scheduleTab" : "mapTab")
											?.focus();
									}}
								>
									{isList ? <List /> : <Network />}
									{isList
										? "Connection schedule"
										: power
											? "Power map"
											: "Wiring map"}
								</button>
							))}
						</div>
						<select
							value={id}
							aria-label="Trace component"
							onChange={(e) => trace(e.target.value)}
						>
							<option value="">All connections</option>
							{nodes.map((v) => (
								<option key={v.id} value={v.id}>
									{title(v)} · {v.name}
								</option>
							))}
						</select>
						{!schedule && (
							<>
								<label>
									Zoom <output>{scale}%</output>
									<input
										type="range"
										min="65"
										max="500"
										value={scale}
										onChange={(e) => zoom(+e.target.value)}
									/>
								</label>
								<button
									type="button"
									title="Reset diagram"
									onClick={() => {
										trace("");

										reset();
									}}
								>
									<RotateCcw />
								</button>
							</>
						)}
						<button
							type="button"
							title="Safety reminder"
							aria-label="Safety reminder"
							onClick={() => setNotice(true)}
						>
							<ShieldCheck />
						</button>
					</div>
					<div
						id="diagramPanel"
						role="tabpanel"
						aria-labelledby={schedule ? "scheduleTab" : "mapTab"}
					>
						{!schedule ? (
							<>
								<div className="graph" {...bindings}>
									<svg
										aria-label="2D wiring diagram"
										viewBox={`-12 ${top} ${span + 24} ${bottom - top}`}
										style={{
											transform: `translate(${view.x}px,${view.y}px) scale(${view.scale / 100})`,
										}}
									>
										<title>
											Component relationships, not physical pad positions
										</title>
										{edges.map((e, i) => {
											const a = points.get(e.from),
												b = points.get(e.to);
											if (!a || !b) return null;
											const x = (a.x + b.x) / 2 + (e.signal ? 13 : -10),
												y = b.y + (e.signal ? -11 : 11),
												badge = b.x + (a.x < b.x ? -86 : 86);
											return (
												// biome-ignore lint/a11y/useSemanticElements: SVG group is the keyboard target for a wire path
												<g
													key={e.id}
													role="button"
													tabIndex={0}
													aria-label={`Connection ${i + 1} ${e.label}`}
													style={{ cursor: "pointer" }}
													onClick={() => inspect(e)}
													onKeyDown={(event) => {
														if (event.key === "Enter" || event.key === " ") {
															event.preventDefault();
															inspect(e);
														}
													}}
													opacity={
														id && id !== e.from.id && id !== e.to.id ? 0.12 : 1
													}
													className={e.signal ? "data-path" : "power-path"}
												>
													<path
														d={`M ${a.x},${a.y} H${x} V${y} H${b.x}`}
														stroke="transparent"
														strokeWidth="16"
														fill="none"
														pointerEvents="stroke"
													/>
													<title>
														{title(e.from)} → {title(e.to)} · {e.detail}
													</title>
													<path
														d={`M ${a.x},${a.y} H${x} V${y} H${b.x}`}
														stroke="currentColor"
														strokeDasharray={e.signal ? "6 4" : "none"}
														fill="none"
														strokeWidth="2.5"
													/>
													<circle
														cx={badge}
														cy={y}
														r="10"
														fill="currentColor"
													/>
													<text
														x={badge}
														y={y + 3.5}
														textAnchor="middle"
														fontSize="10"
														fill="var(--bg)"
													>
														{i + 1}
													</text>
												</g>
											);
										})}
										{Array.from(points, ([v, pos]) => {
											const color =
												v === chosen ? "var(--blue)" : "var(--line)";
											return (
												// biome-ignore lint/a11y/useSemanticElements: SVG groups support native SVG coordinate transforms and keyboard events.
												<g
													key={v.id}
													role="button"
													tabIndex={0}
													aria-label={`${title(v)} ${v.name}`}
													{...nodeDrag(v)}
													onClick={(e) => {
														if (!blocked.current || !e.detail)
															trace(v === chosen ? "" : v.id);
														blocked.current = false;
													}}
													onKeyDown={(e) => {
														if (e.key === "Enter" || e.key === " ") {
															e.preventDefault();
															trace(v === chosen ? "" : v.id);
														}
													}}
												>
													<title>{v.name}</title>
													<rect
														x={pos.x - 70}
														y={pos.y - 23}
														width={140}
														height={46}
														rx="7"
														fill="var(--bg)"
														stroke={color}
														strokeWidth="2"
													/>
													<text
														x={pos.x}
														y={pos.y - 3}
														textAnchor="middle"
														fontSize="11"
														fontWeight="700"
														fill="var(--ink)"
													>
														{title(v).slice(0, 22)}
													</text>
													<text
														x={pos.x}
														y={pos.y + 12}
														textAnchor="middle"
														fontSize="10"
														fill="var(--soft)"
													>
														{v.name.slice(0, 21)}
													</text>
												</g>
											);
										})}
									</svg>
								</div>
								<button
									type="button"
									className="diagramExport"
									onClick={() => {
										const svg = bindings.ref.current?.querySelector("svg");
										if (!svg) return;
										const clone = svg.cloneNode(true) as SVGSVGElement;
										clone.removeAttribute("style");
										clone.setAttribute("width", String(span + 24));
										clone.setAttribute("height", String(bottom - top));
										clone.style.cssText =
											"--ink:#111;--bg:white;--line:#888;--soft:#555;--blue:#038";
										for (const g of clone.querySelectorAll<SVGGElement>("g")) {
											g.setAttribute("opacity", "1");
											g.style.color = g.classList.contains("data-path")
												? "#14639b"
												: "#a65317";
										}
										download(
											"diagram.svg",
											new XMLSerializer().serializeToString(clone),
											"image/svg+xml",
										);
									}}
								>
									SVG
								</button>
								<small className="mapKey">
									Solid &middot; Supply or motor phases{" "}
									{!power && " / Dashed · Signal or data"}
								</small>
								{chosen && (
									<button
										type="button"
										className="outline"
										onClick={() => pick(chosen.id)}
									>
										Inspect {chosen.name}
									</button>
								)}
							</>
						) : (
							<>
								{!power && <PortLinks p={p} change={change} />}
								<Budget p={p} />
								<div className="row">
									<button
										type="button"
										onClick={() =>
											download(
												"connections.csv",
												csv(
													table(p).filter(
														(_, i) => i === 0 || !power || !links[i - 1].signal,
													),
												),
												"text/csv",
											)
										}
									>
										Export CSV
									</button>
									<button
										type="button"
										onClick={() =>
											download(
												"connections.json",
												JSON.stringify(edges, null, 2),
												"application/json",
											)
										}
									>
										Export JSON
									</button>
								</div>
								{p.parts.some((v) => v.layout) && (
									<button
										type="button"
										onClick={() =>
											change({
												...p,
												parts: p.parts.map((t) => ({
													...t,
													layout: undefined,
												})),
											})
										}
									>
										Restore automatic layout
									</button>
								)}
								<div className="scheduleList">
									{rows.map(({ edge: e, number }) => (
										<button
											className="routeRow"
											key={e.id}
											type="button"
											onClick={() => inspect(e)}
										>
											<span className={e.signal ? "data-path" : "power-path"}>
												{number}
											</span>
											<span title={e.from.name}>{title(e.from)}</span>
											<ArrowRight />
											<span title={e.to.name}>{title(e.to)}</span>
											<small className={e.signal ? "data-path" : "power-path"}>
												{e.label}
											</small>
											<ChevronRight />
										</button>
									))}
									{!rows.length && (
										<p>
											{id
												? "No matching connections."
												: power
													? "No power connections yet. Assign a source in Wire."
													: "No connections yet. Choose a source in Edit connections."}
										</p>
									)}
								</div>
								{inputs.length > 0 && (
									<details key={id}>
										<summary>
											{power ? "Inputs without a source" : "Edit connections"} (
											{inputs.length})
										</summary>
										{inputs.map((v) => (
											<section className="assign" key={v.id}>
												<div>
													<b>{title(v)}</b>
													<small>{v.name}</small>
													{link(v) && (
														<a href={link(v)} target="_blank" rel="noreferrer">
															Product reference
														</a>
													)}
												</div>
												{power ? (
													<small>Supply unassigned</small>
												) : (
													<>
														<label>
															Supply from
															<select
																aria-label={`${title(v)} source`}
																value={v.from ?? ""}
																onChange={(e) =>
																	assign(v, "from", e.target.value)
																}
															>
																<option value="">Unassigned</option>
																{nodes
																	.filter((b) => valid(b, v))
																	.map((b) => (
																		<option key={b.id} value={b.id}>
																			{title(b)} · {b.name}
																		</option>
																	))}
															</select>
														</label>
														{v.kind !== "Controller" &&
															v.kind !== "Motor" &&
															roleOf(v) !== "Distributor" && (
																<label>
																	Control / data
																	<select
																		aria-label={`${title(v)} control`}
																		value={v.signal ?? ""}
																		onChange={(e) =>
																			assign(v, "signal", e.target.value)
																		}
																	>
																		<option value="">Unassigned</option>
																		{nodes
																			.filter((b) => b.kind === "Controller")
																			.map((b) => (
																				<option key={b.id} value={b.id}>
																					{title(b)} · {b.name}
																				</option>
																			))}
																	</select>
																</label>
															)}
													</>
												)}
											</section>
										))}
									</details>
								)}
								{edges.some((e) => e.label === "POWER") && (
									<details className="pinout">
										<summary>Pixhawk 6C · POWER plug reference</summary>
										<p>
											PM02 V3 to POWER. Use the supplied six-pin JST-GH harness.
											The main XT60 path carries pack voltage and must stay
											separate. The regulated supply is rated at 5.2 V, 3 A
											maximum.
										</p>
										<div>
											{[
												"VDD",
												"VDD",
												"Current sense",
												"Voltage sense",
												"Ground",
												"Ground",
											].map((name, i) => (
												<span key={String(i + 1)}>
													<b>{i + 1}</b>
													{name}
												</span>
											))}
										</div>
										<p>
											Pin numbers only. Confirm pin 1 and the viewing side in
											the{" "}
											<a
												href="https://docs.px4.io/v1.15/en/assembly/quick_start_pixhawk6c"
												target="_blank"
												rel="noreferrer"
											>
												connector drawing
											</a>
											. Do not infer polarity from wire color.
										</p>
									</details>
								)}
								<details>
									<summary>Hardware references</summary>
									<div className="references">
										<a
											href="https://docs.px4.io/v1.15/en/assembly/quick_start_pixhawk6c"
											target="_blank"
											rel="noreferrer"
										>
											Pixhawk 6C wiring
										</a>{" "}
										·{" "}
										<a
											href="https://holybro.com/products/pm02-v3-12s-power-module"
											target="_blank"
											rel="noreferrer"
										>
											PM02 V3 ratings
										</a>{" "}
										·{" "}
										<a
											href="https://docs.holybro.com/drone-development-kit/x650-development-kit/download"
											target="_blank"
											rel="noreferrer"
										>
											X650 assembly guide
										</a>
									</div>
								</details>
							</>
						)}
					</div>
				</>
			)}
		</div>
	);
}

export type Edge = ReturnType<typeof paths>["links"][number];
const sockets: Record<string, string> = {
	MAIN: "I/O PWM OUT",
	POWER: "POWER1",
	GPS1: "GPS1",
	TELEM1: "TELEM1",
};
export function Connection({ edge, close }: { edge: Edge; close: () => void }) {
	const dialog = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		dialog.current?.showModal();
	}, []);
	const socket = sockets[edge.label];
	return (
		<dialog
			ref={dialog}
			className="detailSheet"
			aria-label="Connection details"
			onClose={close}
		>
			<div className="row">
				<strong>
					{edge.signal ? "Signal" : "Power"} / {edge.label}
				</strong>
				<button type="button" onClick={() => dialog.current?.close()}>
					Close
				</button>
			</div>
			{[edge.from, edge.to].map((v, i) => (
				<section key={v.id}>
					<small>
						{i ? "B" : "A"} / {roleOf(v)}
					</small>
					<h3>{v.name}</h3>
					{link(v) && (
						<a target="_blank" rel="noreferrer" href={link(v)}>
							Product reference
						</a>
					)}
				</section>
			))}
			<p>{edge.detail}</p>
			<PinReference v={edge.from} />
			<PinReference v={edge.to} />
			{edge.label === "Onboard ESC" && (
				<>
					<div className="socketMap">
						<strong>Air 5IN1 / Bottom / Front &uarr;</strong>
						{["ESC2", "ESC4", "ESC1", "ESC3"].map((name) => (
							<span className="lit" key={name} style={{ gridColumn: "span 3" }}>
								{name} &nbsp; &#9646; &#9646; &#9646;
							</span>
						))}
					</div>
					<p>
						Each group has three solder pads. Check the configured motor order
						before selecting a group.
					</p>
					<a
						href="https://cdn.shopify.com/s/files/1/1778/6615/files/a16cc7ea966dbb54e2469fa3929f68c4_ccfe598d-0be9-4b56-88fc-44d04a013962_480x480.jpg?v=1719555939"
						target="_blank"
						rel="noreferrer"
					>
						BETAFPV bottom drawing
					</a>
				</>
			)}
			{edge.label === "1S input" && (
				<>
					<p>
						Air 5IN1 top face, front arrow up. The BATT+ (1S) and GND solder
						pads sit on the lower left edge. BATT+ is above and left of GND.
					</p>
					<a
						href="https://cdn.shopify.com/s/files/1/1778/6615/files/b12d7705aadeb3f7ec3c2a3ba1524375_cf387793-1a4f-43ee-a4a0-4f8168cc2393_480x480.jpg?v=1719555915"
						target="_blank"
						rel="noreferrer"
					>
						BETAFPV top drawing
					</a>
				</>
			)}

			{[edge.from, edge.to].some(
				(v) =>
					v.origin === "Directory" && v.name === "Tekko32 F4 45A ESC (AM32)",
			) && (
				<a
					href="https://cdn.shopifycdn.net/s/files/1/0604/5905/7341/files/Holybro_Tekko32_F4_45A_ESC_SPEC_V1.1.pdf?v=1721112993#page=2"
					target="_blank"
					rel="noreferrer"
				>
					Tekko32 F4 45A board drawing / page 2
				</a>
			)}
			{socket && (
				<>
					<div className="socketMap">
						<strong>Pixhawk 6C &uarr; Forward</strong>
						{[
							"POWER1",
							"DSM",
							"USB",
							"POWER2",
							"GPS2",
							"CAN1",
							"GPS1",
							"SBUS OUT",
							"CAN2",
							"TELEM1",
							"TELEM2",
							"TELEM3",
							"PPM/SBUS RC",
							"I2C",
							"FMU PWM OUT",
							"I/O PWM OUT",
						].map((s, i) => (
							<span
								key={s}
								className={s === socket ? "lit" : ""}
								style={{ gridColumn: i >= 12 ? "span 3" : "span 2" }}
							>
								{s}
							</span>
						))}
					</div>
					<a
						href="https://docs.holybro.com/autopilot/pixhawk-6c/pixhawk-6c-ports"
						target="_blank"
						rel="noreferrer"
					>
						Holybro top view and pin numbering
					</a>
				</>
			)}
			<p>
				{socket || edge.label === "Onboard ESC" || edge.label === "1S input"
					? "Location guide covers the controller only."
					: "Exact terminal locations unverified."}{" "}
				Disconnect power and check both hardware revisions and polarity against
				their drawings before wiring.
			</p>
		</dialog>
	);
}
