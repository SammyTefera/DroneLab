import { Tests } from "./Tests";
import { FlaskConical } from "lucide-react";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { openDB } from "idb";
import {
	Box,
	Boxes,
	Cable,
	Scan,
	Zap,
	ShieldCheck,
	FileText,
	GitCompare,
	Plus,
	Minus,
	Maximize,
	ChevronDown,
	Download,
	Undo2,
	Redo2,
	Moon,
	Sun,
	Check,
	Weight,
	Timer,
	ArrowUp,
	Layers,
	Camera,
	Battery,
	Cpu,
	Fan,
	Cog,
	Component,
	Trash2,
	X,
	ChevronRight,
	Folder,
	Search,
	PanelLeft,
	TriangleAlert,
} from "lucide-react";
import {
	analyze,
	make,
	part,
	project,
	demo,
	load,
	fmt,
	catalog,
	kinds,
	source,
	type Part,
	type Project,
} from "./model";
import { Airframe } from "./Airframe";
import "@fontsource-variable/inter/index.css";
import "./style.css";
const db = openDB("dronelab", 1, {
	upgrade(d) {
		d.createObjectStore("projects");
	},
});
const pages = {
	Build: Box,
	Catalog: Boxes,
	Wire: Cable,
	Fit: Scan,
	Power: Zap,
	Verify: ShieldCheck,
	Compare: GitCompare,
	Test: FlaskConical,
	Documentation: FileText,
};
const icons = {
	Frame: Component,
	Motor: Cog,
	Propeller: Fan,
	Battery,
	Controller: Cpu,
	Camera,
	Load: Zap,
};
function save(name: string, data: string) {
	const a = document.createElement("a");
	a.href = URL.createObjectURL(
		new Blob([data], { type: "application/octet-stream" }),
	);
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const fields = {
	mass: "Mass (g)",
	x: "X (mm)",
	y: "Y (mm)",
	z: "Z (mm)",
	volts: "Nominal V",
	ah: "Capacity Ah",
	amps: "Current A",
	min: "Min V",
	max: "Max V",
	diameter: "Diameter mm",
	thrust: "Static gf",
};
function Editor({ item, apply }: { item: Part; apply: (c: Part) => void }) {
	const [c, set] = useState(item);
	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				const result = part.safeParse({ ...c, origin: "User" });
				if (result.success) apply(result.data);
				else alert("Check positive values, coordinates and voltage range.");
			}}
		>
			<label>
				Component name
				<input
					required
					maxLength={80}
					value={c.name}
					onChange={(e) => set({ ...c, name: e.target.value })}
				/>
			</label>
			<label>
				Category
				<select
					value={c.kind}
					onChange={(e) =>
						set(
							make(e.target.value as Part["kind"], c.name.trim() || "Custom", {
								id: c.id,
							}),
						)
					}
				>
					{kinds.map((k) => (
						<option key={k}>{k}</option>
					))}
				</select>
			</label>
			<div className="grid">
				{(Object.keys(fields) as (keyof typeof fields)[])
					.filter((k) =>
						[
							"mass",
							"x",
							"y",
							"z",
							...(load(c) ? ["min", "max", "amps"] : []),
							...(c.kind === "Battery" ? ["volts", "ah", "amps"] : []),
							c.kind === "Motor" ? "thrust" : "",
							c.kind === "Propeller" ? "diameter" : "",
						].includes(k),
					)
					.map((k) => (
						<label key={k}>
							{k === "amps" && c.kind === "Battery" ? "Limit A" : fields[k]}
							<input
								type="number"
								step="any"
								placeholder="Unknown"
								required={["x", "y", "z"].includes(k)}
								value={c[k] ?? ""}
								onChange={(e) =>
									set({
										...c,
										[k]: e.target.value === "" ? null : +e.target.value,
									})
								}
							/>
						</label>
					))}
			</div>
			<p>Edits become user data. Blank ratings remain unknown.</p>
			<button type="submit" className="primary">
				Save component
			</button>
		</form>
	);
}
function App({ initial, keyId }: { initial: Project; keyId: string }) {
	const [p, set] = useState(initial),
		[id, identify] = useState(keyId),
		[list, refresh] = useState<Record<string, Project>>({}),
		[status, message] = useState("Saving"),
		[page, go] = useState("Build"),
		[modal, show] = useState(""),
		[query, search] = useState(""),
		[sel, pick] = useState(""),
		[zoom, scale] = useState(100),
		[dark, theme] = useState(localStorage.theme === "dark"),
		[past, undo] = useState<Project[]>([]),
		[future, redo] = useState<Project[]>([]),
		[menu, toggle] = useState(false);
	useEffect(() => {
		let active = true;
		message("Saving");
		db.then(async (d) => {
			await d.put("projects", p, id);
			if (!active) return;
			localStorage.last = id;
			message("Saved locally");
			const tx = d.transaction("projects");
			const keys = await tx.store.getAllKeys(),
				values = await tx.store.getAll();
			if (active)
				refresh(
					Object.fromEntries(
						keys.flatMap((k, i) => {
							const value = project.safeParse(values[i]);
							return value.success ? [[k, value.data]] : [];
						}),
					),
				);
		}).catch(() => message("Save failed · export now"));
		return () => {
			active = false;
		};
	}, [p, id]);
	function change(next: Project) {
		const result = project.safeParse(next);
		if (!result.success)
			return alert("Invalid project or 128 part limit reached");
		undo([...past.slice(-39), p]);
		redo([]);
		set(result.data);
	}
	function open(next: Project, key: string = crypto.randomUUID()) {
		identify(key);
		set(project.parse(next));
		undo([]);
		redo([]);
		pick("");
		show("");
		go("Build");
	}
	const a = analyze(p),
		parts = p.parts,
		c = parts.find((v) => v.id === sel),
		plan = page === "Build" || page === "Fit";
	function replace(old: Part, item?: Part) {
		change({
			...p,
			parts: parts.flatMap((v) =>
				v === old
					? item
						? [item]
						: []
					: [
							v.from === old.id && item?.kind !== "Battery"
								? { ...v, from: null }
								: v,
						],
			),
		});
		if (!item) pick("");
	}
	function add(item: Part) {
		const v = { ...item, id: crypto.randomUUID() };
		change({ ...p, parts: [...parts, v] });
		pick(v.id);
		show("");
		go("Build");
	}
	function nav(name: string) {
		go(name);
		show("");
		toggle(false);
		search("");
		scale(100);
	}
	const metrics = [
		["Total mass", fmt(a.mass), "g", Weight],
		["Thrust / weight", fmt(a.ratio), "×", ArrowUp],
		["Power draw", fmt(a.watts), "W", Zap],
		["Est. endurance", fmt(a.minutes), "min", Timer],
	] as const;
	const report = [
		`DRONELAB — ${p.name}`,
		"Preliminary only. Synthetic and user data may be present.",
		...metrics.map(([k, v, u]) => `${k} ${v} ${u}`),
		`Rotor gap mm ${fmt(a.gap)}`,
		`CG mm ${a.cg?.map(fmt).join(", ") ?? "Unknown"}`,
		...a.issues,
		"Direct nominal DC only. 80% usable capacity. No flight approval.",
		...parts.map((v) =>
			[
				v.name,
				v.kind,
				v.origin,
				`${fmt(v.mass)} g`,
				v.id,
				`source ${v.from ?? "—"}`,
			].join(" | "),
		),
	].join("\n");
	const library = (
		<>
			<div className="row">
				<Search />
				<input
					aria-label="Search catalog"
					placeholder="Search by manufacturer, model or category"
					value={query}
					onChange={(e) => search(e.target.value)}
				/>
				<button type="button" onClick={() => show("Custom component")}>
					<Plus />
					Custom
				</button>
			</div>
			{catalog
				.filter((v) =>
					(v.name + v.kind + v.origin)
						.toLowerCase()
						.includes(query.toLowerCase()),
				)
				.map((v) => (
					<section key={v.id}>
						<div>
							<b>{v.name}</b>
							<small>
								{v.kind} · {v.origin} · {fmt(v.mass)} g{" "}
								{v.origin === "Holybro" && (
									<a href={source(v)} target="_blank" rel="noreferrer">
										Source
									</a>
								)}
							</small>
						</div>
						<button type="button" onClick={() => add(v)}>
							<Plus />
							Add
						</button>
					</section>
				))}
		</>
	);
	return (
		<div className={`app ${dark ? "dark" : ""}`}>
			<header>
				<button type="button" className="mobile" onClick={() => toggle(!menu)}>
					<PanelLeft />
				</button>
				<strong>
					<Component />
					DRONELAB
				</strong>
				<button type="button" onClick={() => show("Projects")}>
					<Folder />
					{p.name}
					<ChevronDown />
				</button>
				<small className="saved">
					<Check />
					{status}
				</small>
				<div className="spacer" />
				<button
					type="button"
					title="Undo"
					disabled={!past.length}
					onClick={() => {
						redo([p, ...future]);
						set(past[past.length - 1]);
						undo(past.slice(0, -1));
					}}
				>
					<Undo2 />
				</button>
				<button
					type="button"
					title="Redo"
					disabled={!future.length}
					onClick={() => {
						undo([...past, p]);
						set(future[0]);
						redo(future.slice(1));
					}}
				>
					<Redo2 />
				</button>
				<button
					type="button"
					title="Switch theme"
					onClick={() => {
						localStorage.theme = dark ? "light" : "dark";
						theme(!dark);
					}}
				>
					{dark ? <Sun /> : <Moon />}
				</button>
				<button
					type="button"
					className="outline"
					onClick={() =>
						save("project.dronelab.json", JSON.stringify(p, null, 2))
					}
				>
					<Download />
					Export
				</button>
			</header>
			<nav className={menu ? "open" : ""}>
				<small>WORKSPACE</small>
				{Object.entries(pages).map(([name, Icon]) => (
					<button
						type="button"
						key={name}
						className={name === page ? "active" : ""}
						onClick={() => nav(name)}
					>
						<Icon />
						{name}
					</button>
				))}
				<div className="spacer" />
				<button type="button" onClick={() => show("Projects")}>
					<Folder />
					Projects
				</button>
				<small>
					UAV Engineering Studio
					<br />
					v0.1.0
				</small>
			</nav>
			<main>
				<div className="title">
					<h2>{page}</h2>
					<span className="tag">
						{p.n === 4 ? "Quad" : p.n === 6 ? "Hexa" : "Octo"}copter
					</span>
					{parts.some((v) => v.origin === "Synthetic") && (
						<span className="demo">Synthetic demo</span>
					)}
					<div className="spacer" />
					<button
						type="button"
						className="primary"
						onClick={() => {
							search("");
							show("Add component");
						}}
					>
						<Plus />
						Add component
					</button>
				</div>
				{plan ? (
					<div className="canvas">
						<div
							className="drawing"
							style={{ transform: `scale(${zoom / 100})` }}
						>
							<Airframe
								p={p}
								selected={c}
								pick={(v) => pick(v.id)}
								fit={page === "Fit"}
							/>
						</div>
						<span className="view">
							<Layers />
							Top view
						</span>
						<div className="controls">
							<button
								type="button"
								title="Zoom out"
								onClick={() => scale(Math.max(50, zoom - 10))}
							>
								<Minus />
							</button>
							{zoom}%
							<button
								type="button"
								title="Zoom in"
								onClick={() => scale(Math.min(200, zoom + 10))}
							>
								<Plus />
							</button>
							<button
								type="button"
								title="Reset view"
								onClick={() => scale(100)}
							>
								<Maximize />
							</button>
						</div>
						{!parts.length && (
							<button
								type="button"
								className="primary"
								onClick={() => show("Add component")}
							>
								Add your first component
							</button>
						)}
						{page === "Fit" ? (
							<div className="info">
								XY disc gap {fmt(a.gap)} mm · CG [
								{a.cg?.map(fmt).join(", ") ?? "—"}] mm
								<br />
								Motor XY in mm · +Y forward · body schematic
							</div>
						) : (
							<small className="note">Schematic · XY rotor layout</small>
						)}
					</div>
				) : (
					<article>
						{page === "Test" && <Tests p={p} change={change} />}
						{page === "Catalog" && library}
						{page === "Wire" && (
							<>
								<h3>DC connections</h3>
								<p>
									Assign a source output to each load input. Direct rails only.
									Pinouts and polarity are unverified.
								</p>
								{a.rails.map(({ b, devices }) => (
									<div className="rail" key={b.id}>
										<button
											className="active"
											type="button"
											onClick={() => pick(b.id)}
										>
											<Battery />
											{b.name}
										</button>
										<div>
											{devices.map((v) => (
												<button
													type="button"
													key={v.id}
													onClick={() => pick(v.id)}
												>
													{v.name} · {fmt(v.amps)} A
												</button>
											))}
											{!devices.length && "Open output"}
										</div>
									</div>
								))}
								{parts.filter(load).map((v) => (
									<section key={v.id}>
										<div>
											{v.name}
											<small>
												DC IN · {fmt(v.min)} – {fmt(v.max)} V
											</small>
										</div>
										<Cable />
										<select
											aria-label={`${v.name} source`}
											value={v.from ?? ""}
											onChange={(e) =>
												replace(v, { ...v, from: e.target.value || null })
											}
										>
											<option value="">Disconnected</option>
											{parts
												.filter((b) => b.kind === "Battery")
												.map((b) => (
													<option key={b.id} value={b.id}>
														{b.name} · {fmt(b.volts)} V OUT
													</option>
												))}
										</select>
									</section>
								))}
								{!parts.some(load) && "Add a load to connect it."}
							</>
						)}
						{page === "Power" && (
							<>
								<h3>Nominal DC budget</h3>
								{!a.rails.length && "Add a battery to begin."}
								{a.rails.map((r) => (
									<div key={r.b.id}>
										<h4>
											{r.b.name} · {fmt(r.wh)} Wh
										</h4>
										{r.devices.map((v) => (
											<section key={v.id}>
												{v.name}
												<code>{fmt(v.amps)} A</code>
											</section>
										))}
										<p>
											{fmt(r.amps)} A / {fmt(r.b.amps)} A limit · {fmt(r.watts)}{" "}
											W · {fmt(r.minutes)} min
										</p>
									</div>
								))}
								<p>
									Power = nominal V × sum of connected currents. Energy = V ×
									Ah. Runtime = 60 × 0.8 × Ah / A at constant load. Excludes
									conversion losses and sag. Summary power and runtime require
									one fully connected rail.
								</p>
							</>
						)}
						{page === "Verify" && (
							<>
								<h3>{a.issues.length} findings</h3>
								{a.issues.map((issue, i) => (
									<section key={JSON.stringify([issue, i])}>
										<TriangleAlert />
										{issue}
									</section>
								))}
								<p>
									Static ratio = sum of assumed installed motor thrusts (gf) /
									mass (g). Recheck motor assumptions after changing propellers
									or supply. CG uses mass-weighted coordinates. Gap is the
									minimum XY center distance less both radii. Checks cover
									entered nominal voltages, continuous current, rotor disc
									separation and static thrust only. Missing pinouts,
									transients, thermal limits and flight dynamics require
									independent review. No result certifies safety.
								</p>
							</>
						)}
						{page === "Compare" &&
							(c ? (
								<>
									<h3>Replace {c.name}</h3>
									{catalog
										.filter((v) => v.kind === c.kind)
										.map((v) => {
											const item = {
												...v,
												id: c.id,
												x: c.x,
												y: c.y,
												z: c.z,
												from: c.from,
											};
											const result = analyze({
												...p,
												parts: parts.map((t) => (t === c ? item : t)),
											});
											return (
												<section key={v.id}>
													<div>
														{v.origin} · {v.name}
														<small>
															New total {fmt(result.mass)} g ·{" "}
															{result.issues.length} findings (was{" "}
															{a.issues.length})
														</small>
													</div>
													<button
														type="button"
														onClick={() => replace(c, item)}
													>
														Replace
													</button>
												</section>
											);
										})}
									{!catalog.some((v) => v.kind === c.kind) &&
										"No catalog alternatives."}
								</>
							) : (
								"Select a component from the assembly."
							))}
						{page === "Documentation" && (
							<>
								<button
									type="button"
									className="outline"
									onClick={() => save("compatibility.txt", report)}
								>
									<Download />
									Report
								</button>
								<button
									type="button"
									onClick={() =>
										save(
											"bom.csv",
											[
												"Name,Category,Origin,Mass (g)",
												...parts.map((v) =>
													[
														`"${v.name.replace(/["\r\n]/g, " ").replace(/^([=+@-])/, "'$1")}"`,
														v.kind,
														v.origin,
														v.mass,
													].join(","),
												),
											].join("\n"),
										)
									}
								>
									<Download />
									BOM
								</button>
								<pre>{report}</pre>
							</>
						)}
					</article>
				)}
				<footer>
					{metrics.map(([k, v, u, Icon]) => (
						<button
							type="button"
							key={k}
							onClick={() =>
								nav(
									k === "Total mass"
										? "Fit"
										: k === "Thrust / weight"
											? "Verify"
											: "Power",
								)
							}
						>
							<small>
								<Icon />
								{k}
							</small>
							<b>
								{v} <em>{u}</em>
							</b>
						</button>
					))}
				</footer>
			</main>
			<aside>
				<h3>
					<Layers />
					Assembly <span className="tag">{parts.length}</span>
				</h3>
				<div className="scroll">
					{parts.map((v) => {
						const Icon = icons[v.kind];
						return (
							<button
								type="button"
								key={v.id}
								className={sel === v.id ? "active" : ""}
								onClick={() => pick(sel === v.id ? "" : v.id)}
							>
								<Icon />
								<div>
									{v.name}
									<small>
										{v.kind} · {fmt(v.mass)} g
									</small>
								</div>
								<ChevronRight />
							</button>
						);
					})}
					{!parts.length && <p>No components yet.</p>}
				</div>
				{c && (
					<div className="editor">
						<section>
							<b>
								{c.origin} · {c.kind}
							</b>
							<button
								type="button"
								title="Close editor"
								onClick={() => pick("")}
							>
								<X />
							</button>
						</section>
						<Editor
							key={JSON.stringify(c)}
							item={c}
							apply={(v) => replace(c, v)}
						/>
						<button type="button" onClick={() => replace(c)}>
							<Trash2 />
							Remove
						</button>
					</div>
				)}
				<button type="button" className="verify" onClick={() => nav("Verify")}>
					<ShieldCheck />
					{a.issues.length} findings · Review checks
					<ChevronRight />
				</button>
			</aside>
			{modal && (
				<dialog
					ref={(d) => {
						if (d && !d.open) d.showModal();
					}}
					onCancel={() => show("")}
				>
					<div className="row">
						<h2>{modal}</h2>
						<div className="spacer" />
						<button type="button" title="Close" onClick={() => show("")}>
							<X />
						</button>
					</div>
					{modal === "Add component" ? (
						library
					) : modal === "Custom component" ? (
						<Editor item={make("Load", "Custom load")} apply={add} />
					) : (
						<>
							<form
								onSubmit={(e) => {
									e.preventDefault();
									const data = new FormData(e.currentTarget),
										name = String(data.get("name")).trim();
									if (name) {
										const next = demo(Number(data.get("n")) as Project["n"]);
										open({
											...next,
											name,
											parts: data.has("example") ? next.parts : [],
										});
									}
								}}
							>
								<input
									name="name"
									required
									maxLength={80}
									placeholder="New project name"
								/>
								<select name="n" aria-label="Configuration">
									<option value="4">Quadcopter</option>
									<option value="6">Hexacopter</option>
									<option value="8">Octocopter</option>
								</select>
								<label>
									<input type="checkbox" name="example" /> Include synthetic
									example
								</label>
								<button type="submit" className="primary">
									Create project
								</button>
							</form>
							<section>
								<button
									type="button"
									onClick={() => {
										const name = prompt("Project name", p.name);
										if (name) change({ ...p, name });
									}}
								>
									Rename
								</button>
								<button
									type="button"
									onClick={() =>
										open({ ...p, name: `${p.name.slice(0, 74)} copy` })
									}
								>
									Duplicate
								</button>
							</section>
							<label>
								Import project
								<input
									type="file"
									accept=".json"
									onChange={async (e) => {
										const file = e.target.files?.[0];
										if (!file) return;
										try {
											if (file.size > 500000) throw Error();
											open(project.parse(JSON.parse(await file.text())));
										} catch {
											alert(
												"Invalid project, unsupported version or over 500 KB",
											);
										}
									}}
								/>
							</label>
							<p>
								Clearing browser storage deletes local projects. Export backups
								regularly. Imported ratings and source labels are unverified.
							</p>
							{Object.entries(list).map(([key, v]) => (
								<section key={key}>
									<button type="button" onClick={() => open(v, key)}>
										{v.name}
										{key === id ? " (current)" : ""}
									</button>
									{key !== id && (
										<button
											type="button"
											title="Delete project"
											onClick={async () => {
												if (confirm(`Delete ${v.name}?`)) {
													await (await db).delete("projects", key);
													const next = { ...list };
													delete next[key];
													refresh(next);
												}
											}}
										>
											<Trash2 />
										</button>
									)}
								</section>
							))}
						</>
					)}
				</dialog>
			)}
		</div>
	);
}
async function start() {
	const key = localStorage.last;
	let initial: Project | undefined;
	if (key)
		try {
			initial = project.parse(await (await db).get("projects", key));
		} catch {
			alert("Could not restore last project. Opening a separate demo.");
		}
	createRoot(document.getElementById("root") as HTMLElement).render(
		<App
			initial={initial ?? demo()}
			keyId={initial ? key : crypto.randomUUID()}
		/>,
	);
}
start();
