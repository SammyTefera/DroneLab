import { useReference } from "./BriefTools";
import { Pocket } from "./Launch";
import { integrationNotes } from "./report";
import { Experiments, Snapshot, StatusStrip, Trade } from "./Studies";
import { replacementRank, swapPreview } from "./study";
import { InspectorHelp, ToolsMenu } from "./ToolsMenu";
import "./studies.css";
import { ChartLine } from "lucide-react";
import { validate } from "./checks";
import { Checks, Documentation, Performance, Records } from "./Engineering";
import { Instance } from "./Hardware";
import {
	applicable,
	metrics as limitMetrics,
	meets,
	rank,
	valueFor,
} from "./limitRules";
import { packaging } from "./mounts";
import { Requirements } from "./Requirements";
import { difference, download, money } from "./report";
import "./engineering.css";
import { useMemo } from "react";
import { z } from "zod";
import { disconnect, duplicate, migrate, promptName, stamp } from "./projects";

if (import.meta.env.PROD && "serviceWorker" in navigator)
	navigator.serviceWorker
		.register("./sw.js")
		.catch(() => console.warn("Offline cache unavailable"));

import { inventory, materialize, propose } from "./design";
import {
	family,
	placement,
	platforms,
	productFacts,
	roleOf,
} from "./directory";
import { Inspector, Library } from "./Inventory";

import { Wiring } from "./Wiring";
import "./workbench.css";
import { openDB } from "idb";
import {
	ArrowUp,
	Battery,
	Box,
	Boxes,
	Cable,
	Camera,
	Check,
	ChevronDown,
	ChevronRight,
	CircleDashed,
	Cog,
	Component,
	Cpu,
	Download,
	Drone,
	Fan,
	FileText,
	FlaskConical,
	Folder,
	GitCompare,
	Grid2X2,
	Layers,
	Maximize,
	Minus,
	Moon,
	PanelLeft,
	Plus,
	Redo2,
	Search,
	ShieldCheck,
	Sun,
	Tags,
	Timer,
	Trash2,
	TriangleAlert,
	Undo2,
	Weight,
	X,
	Zap,
} from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Airframe } from "./Airframe";
import {
	analyze,
	demo,
	fmt,
	kinds,
	make,
	type Part,
	type Project,
	project,
	stockKit,
} from "./model";
import { PageSwitch, ParallaxComponent } from "./Parallax";
import { IdeaBar, KitList, Planner } from "./Planner";
import { Tests } from "./Tests";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import "./studio.css";
import "./precision.css";
import "./workspace.css";

const Orbit = lazy(() => import("./Orbit"));
const db = openDB("dronelab", 2, {
	upgrade(d, oldVersion) {
		if (oldVersion < 1) d.createObjectStore("projects");
		d.createObjectStore("revisions");
	},
});
function revisionRange(id: string) {
	return IDBKeyRange.bound([id], [id, []]);
}

const backup = z.strictObject({
	format: z.literal("dronelab-archive-1"),
	current: project,
	revisions: z
		.array(
			z.strictObject({
				key: z.uuid(),
				automatic: z.boolean().optional(),
				label: z.string().max(80),
				time: z.number().nonnegative(),
				data: project,
			}),
		)
		.max(200),
});
type Revision = {
	automatic?: boolean;
	key: string;
	label: string;
	time: number;
	data: Project;
};

function Revisions({
	id,
	current,
	restore,
}: {
	id: string;
	current: Project;
	restore: (data: Project) => void;
}) {
	const [items, update] = useState<Revision[]>([]);
	const [label, rename] = useState("");
	const [busy, pending] = useState(true);
	const [error, report] = useState("");
	useEffect(() => {
		db.then((d) => d.getAll("revisions", revisionRange(id)))
			.then((rows) => update(rows.sort((a, b) => b.time - a.time)))
			.catch(() => report("Could not load revisions. Reopen to retry."))
			.finally(() => pending(false));
	}, [id]);

	async function write(item: Revision, remove: boolean) {
		pending(true);
		try {
			const d = await db;
			const key = [id, item.key];
			if (remove) {
				await d.delete("revisions", key);
				update(items.filter((row) => row.key !== item.key));
			} else {
				await d.put("revisions", item, key);
				update([item, ...items.filter((v) => v.key !== item.key)]);
				rename("");
			}
		} catch {
			alert("Revision change failed. Check local storage and retry.");
		} finally {
			pending(false);
		}
	}
	if (error) return <p role="alert">{error}</p>;
	return (
		<>
			<p>
				Snapshots include saved components, wiring and test data for{" "}
				{current.name}. They stay in this browser. JSON exports include only the
				current project state. Use the archive to include history.
			</p>
			<button
				type="button"
				disabled={busy}
				title={busy ? "Loading revisions" : "Include all revisions"}
				onClick={() => {
					const bundle = backup.safeParse({
						format: "dronelab-archive-1",
						current,
						revisions: items,
					});
					if (!bundle.success)
						return alert("Check revision validity and the 200 revision limit.");
					const data = JSON.stringify(bundle.data);
					if (new Blob([data]).size > 8000000)
						return alert("Archive over 8 MB. Export revisions individually.");
					download("archive.json", data, "application/json");
				}}
			>
				Export with history
			</button>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (label.trim() && !busy)
						write(
							{
								key: crypto.randomUUID(),
								label: label.trim(),
								time: Date.now(),
								data: current,
							},
							false,
						);
				}}
			>
				<label>
					Revision name
					<input
						required
						maxLength={80}
						value={label}
						disabled={busy}
						onChange={(e) => rename(e.target.value)}
					/>
				</label>
				<button
					type="submit"
					className="primary"
					disabled={busy || !label.trim()}
				>
					Save revision
				</button>
			</form>
			{!busy && !items.length && <p>No revisions yet.</p>}
			{items.map((item) => (
				<section key={item.key}>
					<div>
						<strong>{item.label}</strong>
						<br />
						<small>{new Date(item.time).toLocaleString()}</small>
						<details>
							<summary>Compare with current</summary>
							<button
								type="button"
								onClick={() => {
									const name = prompt("Revision name", item.label)?.trim();
									if (name && name.length <= 80)
										write({ ...item, label: name }, false);
								}}
							>
								Rename revision
							</button>
							{project.safeParse(item.data).success ? (
								<p>{difference(item.data, current)}</p>
							) : (
								<p>Invalid snapshot</p>
							)}
							<button
								type="button"
								onClick={() =>
									download(
										"revision.json",
										JSON.stringify(item.data),
										"application/json",
									)
								}
							>
								Export revision
							</button>
						</details>
					</div>
					<button
						type="button"
						disabled={busy}
						onClick={() => {
							const result = project.safeParse(item.data);
							if (!result.success)
								return alert("Invalid or unsupported revision.");
							if (
								confirm(
									`Restore ${item.label}? This replaces the current project. You can undo this change.`,
								)
							)
								restore(result.data);
						}}
					>
						{item.automatic ? "Restore automatic snapshot" : "Restore"}
					</button>
					<button
						type="button"
						disabled={busy}
						title="Delete revision"
						onClick={() => {
							if (confirm(`Permanently delete revision ${item.label}?`))
								write(item, true);
						}}
					>
						<Trash2 />
					</button>
				</section>
			))}
		</>
	);
}
const pages = {
	Build: Box,
	Wire: Cable,
	Power: Zap,
	Catalog: Boxes,
	Verify: ShieldCheck,
	Performance: ChartLine,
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
function Editor({ item, apply }: { item: Part; apply: (v: Part) => void }) {
	const [role, setRole] = useState("Load");
	const [name, rename] = useState(""),
		[kind, choose] = useState(item.kind);
	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				if (name.trim())
					apply(make(kind, name.trim(), kind === "Load" ? { role } : {}));
			}}
		>
			<label>
				Component name
				<input
					required
					maxLength={80}
					value={name}
					onChange={(e) => rename(e.target.value)}
				/>
			</label>
			<label>
				Category
				<select
					value={kind}
					onChange={(e) => choose(e.target.value as Part["kind"])}
				>
					{kinds.map((k) => (
						<option key={k}>{k}</option>
					))}
				</select>
			</label>
			{kind === "Load" && (
				<label>
					Hardware role
					<select value={role} onChange={(e) => setRole(e.target.value)}>
						{[
							"Load",
							"ESC",
							"Distributor",
							"Regulator",
							"Power module",
							"Navigation",
							"Compute",
							"Depth camera",
							"Telemetry",
							"Receiver",
							"Mechanical",
							"Sensor",
							"Connector",
							"Harness",
							"Payload",
						].map((r) => (
							<option key={r}>{r}</option>
						))}
					</select>
				</label>
			)}
			<button type="submit" className="primary" disabled={!name.trim()}>
				Save component
			</button>
		</form>
	);
}
function App({ initial, keyId }: { initial: Project; keyId: string }) {
	const { image, attach } = useReference();
	const [mode, setMode] = useState<string>(
		localStorage.studioMode === "engineering" ? "engineering" : "guided",
	);
	const [width, resize] = useState(
		Math.min(460, Math.max(260, Number(localStorage.studioWidth) || 294)),
	);
	const [plate, setPlate] = useState<{ project: Project; image: string }>();
	useEffect(
		() => () => {
			if (plate) URL.revokeObjectURL(plate.image);
		},
		[plate],
	);
	const [notice, notify] = useState("");
	const [narrow, setNarrow] = useState(
		() => window.matchMedia("(max-width:760px)").matches,
	);
	useEffect(() => {
		const mq = window.matchMedia("(max-width:760px)");
		const update = () => setNarrow(mq.matches);
		mq.addEventListener("change", update);
		update();
		return () => mq.removeEventListener("change", update);
	}, []);
	const [compact, continueStudio] = useState(
		() => sessionStorage.compactStudio === "yes",
	);
	useEffect(() => {
		if (notice) {
			const timer = setTimeout(() => notify(""), 3500);
			return () => clearTimeout(timer);
		}
	}, [notice]);
	const [draftId, newDraft] = useState(() => crypto.randomUUID());
	const [searchProjects, searchFor] = useState(""),
		[sortProjects, sortBy] = useState("Recent");
	const [p, set] = useState(initial),
		[id, identify] = useState(keyId),
		[loaded, setLoaded] = useState(false),
		[list, refresh] = useState<Record<string, Project>>({}),
		[saved, message] = useState<{ snapshot: Project; failed: boolean }>(),
		[page, go] = useState(() => {
			const tab = sessionStorage.getItem("dronelab.tab");
			return keyId && tab && Object.hasOwn(pages, tab) ? tab : "Build";
		}),
		[idea, setIdea] = useState(""),
		[modal, show] = useState(""),
		[sel, pick] = useState(""),
		[focus, setFocus] = useState(true),
		[orbit, setOrbit] = useState(true),
		[unsupported, noGL] = useState(false),
		[reset, recenter] = useState(0),
		[grid, setGrid] = useState(true),
		[discs, setDiscs] = useState(true),
		[labels, setLabels] = useState(false),
		[filter, setFilter] = useState(""),
		[hover, highlight] = useState(""),
		[zoom, scale] = useState(100),
		[dark, theme] = useState(localStorage.theme !== "light"),
		[past, undo] = useState<Project[]>([]),
		[future, redo] = useState<Project[]>([]),
		[menu, toggle] = useState(false);
	useEffect(() => {
		let active = true;

		db.then(async (d) => {
			if (id) {
				const tx = d.transaction(["projects", "revisions"], "readwrite");
				const store = tx.objectStore("projects"),
					history = tx.objectStore("revisions");
				const old = await store.get(id);
				if (old && JSON.stringify(old) !== JSON.stringify(p)) {
					const rows: Revision[] = await history.getAll(revisionRange(id));
					const auto = rows
						.filter((v) => v.automatic)
						.sort((a, b) => b.time - a.time);
					if (
						(!auto.length || Date.now() - auto[0].time >= 300000) &&
						rows.length < 200 &&
						project.safeParse(old).success
					) {
						const snapshot: Revision = {
							automatic: true,
							label: "Automatic checkpoint",
							time: Date.now(),
							key: crypto.randomUUID(),
							data: old,
						};
						await history.put(snapshot, [id, snapshot.key]);
						for (const v of auto.slice(5)) await history.delete([id, v.key]);
					}
				}
				await store.put(p, id);
				await tx.done;
				if (!active) return;
				sessionStorage.setItem("dronelab.active", id);
				message({ snapshot: p, failed: false });
			}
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
		})
			.catch(() => {
				if (active) message({ snapshot: p, failed: true });
			})
			.finally(() => {
				if (active) setLoaded(true);
			});
		return () => {
			active = false;
		};
	}, [p, id]);
	function change(next: Project) {
		const result = project.safeParse(next);
		if (!result.success)
			return alert(
				result.error.issues
					.slice(0, 3)
					.map((i) => `${i.path.join(".") || "Project"}: ${i.message}`)
					.join("\n"),
			);
		if (!id) identify(draftId);
		undo([...past.slice(-39), p]);
		redo([]);
		set(stamp(result.data));
	}
	function open(next: Project, existing?: string) {
		const key = existing ?? crypto.randomUUID();
		location.hash = "studio";
		identify(key);
		setFocus(true);
		setOrbit(true);
		toggle(false);
		setFilter("");
		scale(100);
		set(existing ? migrate(next) : stamp(migrate(next)));
		undo([]);
		redo([]);
		pick("");
		show("");
		go("Build");
	}
	const visible = p.parts.filter((v) =>
		`${v.name} ${v.kind} ${roleOf(v)}`
			.toLowerCase()
			.includes(filter.trim().toLowerCase()),
	);
	const spatial =
		orbit && page === "Build" && !unsupported && p.parts.length > 0;
	const bay = useMemo(() => packaging(p), [p]);
	const outstanding = useMemo(
		() =>
			validate(p).filter(
				(v) => v.severity === "warning" || v.severity === "error",
			).length,
		[p],
	);
	const a = useMemo(() => analyze(p), [p]),
		parts = p.parts,
		c = parts.find((v) => v.id === sel),
		plan = page === "Build";
	function replace(old: Part, item?: Part) {
		change(disconnect(p, old, item));
		if (!item) pick("");
	}
	function add(item: Part) {
		setFocus(false);
		setFilter("");
		const rotor = item.kind === "Motor" || item.kind === "Propeller";
		const pos = rotor
			? placement(
					family(p),
					Math.max(1, p.n),
					parts.filter((t) => t.kind === item.kind).length,
					250,
				)
			: {};
		const v = { ...item, ...pos, id: crypto.randomUUID() };
		change({ ...p, parts: [...parts, v] });
		pick(v.id);
		show("");
		go("Build");
	}
	function nav(name: string) {
		go(name);
		show("");
		toggle(false);

		scale(100);
	}
	const metrics = [
		["Total mass", fmt(a.mass), "g", Weight],
		["Thrust / weight", fmt(a.ratio), "×", ArrowUp],
		["Power draw", fmt(a.watts), "W", Zap],
		["Est. endurance", fmt(a.minutes), "min", Timer],
	] as const;
	const kit = stockKit(p);
	const summary =
		!kit && p.airframe && parts.length
			? ([
					metrics[0],
					[
						"Power links",
						String(parts.filter((v) => v.from).length),
						"assigned",
						Zap,
					],
					["Parts list", String(parts.length), "items", Layers],
				] as const)
			: kit
				? ([
						metrics[0],
						[
							"Capacity",
							a.rails[0].b.ah == null ? "" : fmt(a.rails[0].b.ah * 1000),
							"mAh",
							Battery,
						],
						["Energy", fmt(a.rails[0].wh), "Wh", Zap],
						["Parts list", String(parts.length), "items", Layers],
					] as const)
				: metrics;
	function planIdea(text: string) {
		setIdea(text);
		show("Find parts");
	}
	const report = [
		...(p.brief ? [`Design brief / ${p.brief}`] : []),
		...(kit ? [kit.base, kit.notes, kit.extras] : []),
		`DRONELAB — ${p.name}`,
		"Preliminary only. Synthetic and user data may be present.",
		...metrics
			.filter(([, v]) => v && v !== "\u2014")
			.map(([k, v, u]) => `${k} ${v} ${u}`),
		a.gap != null ? `Rotor gap mm ${fmt(a.gap)}` : "",
		a.cg ? `CG mm ${a.cg.map(fmt).join(", ")}` : "",
		...integrationNotes(a.issues),
		"Direct nominal DC only. 80% usable capacity. No flight approval.",
		...parts.map((v) =>
			[
				v.name,
				v.kind,
				v.origin,
				v.mass != null ? `${fmt(v.mass)} g` : "",
				v.id,
				v.from ? `source ${v.from}` : "",
			]
				.filter(Boolean)
				.join(" | "),
		),
	].join("\n");
	const library = <Library add={add} custom={() => show("Custom component")} />;
	useEffect(() => {
		function shortcut(e: KeyboardEvent) {
			if (
				!(e.ctrlKey || e.metaKey) ||
				e.altKey ||
				e.target instanceof HTMLInputElement ||
				e.target instanceof HTMLTextAreaElement ||
				modal
			)
				return;
			if (["z", "y"].includes(e.key.toLowerCase())) {
				const action =
					e.shiftKey || e.key.toLowerCase() === "y" ? "Redo" : "Undo";
				const button = document.querySelector<HTMLButtonElement>(
					`header button[title="${action}"]`,
				);
				if (button) {
					e.preventDefault();
					button.click();
				}
			}
		}
		window.addEventListener("keydown", shortcut);
		return () => window.removeEventListener("keydown", shortcut);
	}, [modal]);
	const [hash, route] = useState(location.hash);
	useEffect(() => {
		if (id) sessionStorage.setItem("dronelab.tab", page);
	}, [id, page]);
	// An empty string means the user closed a project within this tab.
	const locked = !id && !Object.keys(list).length;
	useEffect(() => {
		function shortcut(e: KeyboardEvent) {
			if (!id || hash !== "#studio" || modal || (!e.ctrlKey && !e.metaKey))
				return;
			if (e.key.toLowerCase() === "k") {
				e.preventDefault();
				show("Studio tools");
			}
			if (e.key.toLowerCase() === "b") {
				e.preventDefault();
				pick("");
				setFocus((x) => !x);
			}
		}
		window.addEventListener("keydown", shortcut);
		return () => window.removeEventListener("keydown", shortcut);
	}, [hash, id, modal]);
	const projects = hash === "#projects" && !locked;
	const studio = hash === "#studio" && (!!id || modal === "Find parts");
	useEffect(() => {
		if (!loaded || hash !== location.hash || projects || studio) return;
		if (hash === "#studio" || hash === "#projects") {
			const next = locked || hash === "#studio" ? "#home" : "#projects";
			history.replaceState(history.state, "", next);
			route(next);
		}
	}, [loaded, hash, projects, studio, locked]);
	useEffect(() => {
		function navigate() {
			route(location.hash);
			toggle(false);
			if (location.hash !== "#studio") show("");
		}
		window.addEventListener("hashchange", navigate);
		return () => window.removeEventListener("hashchange", navigate);
	}, []);
	const themeToggle = (
		<button
			type="button"
			className="themeToggle"
			title="Switch theme"
			aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
			onClick={() => {
				localStorage.theme = dark ? "light" : "dark";
				theme(!dark);
			}}
		>
			{dark ? <Sun /> : <Moon />}
		</button>
	);
	if (!projects && !studio)
		return (
			<ParallaxComponent
				image={image}
				attach={attach}
				locked={locked}
				active={!!id}
				dark={dark}
				themeToggle={themeToggle}
				projects={() => {
					location.hash = "projects";
				}}
				submit={(text) => {
					planIdea(text);
					location.hash = "studio";
				}}
			/>
		);
	return (
		<div
			id={projects ? "projects" : "studio"}
			data-mode={mode}
			style={{ "--studioWidth": `${width}px` } as React.CSSProperties}
			tabIndex={-1}
			className={
				projects
					? `app projectPage ${dark ? "dark" : ""}`
					: `app  ${plan ? "plan" : ""} ${spatial ? "spatial" : ""} ${focus && !c ? "focused" : ""} ${dark ? "dark" : ""}`
			}
		>
			<header>
				{!projects && (
					<button
						type="button"
						aria-label="Navigation"
						aria-expanded={menu}
						className="mobile"
						onClick={() => toggle(!menu)}
					>
						<PanelLeft />
					</button>
				)}
				<a className="home" href="#home" aria-label="Landing page">
					<strong>
						<span className="wingMark" aria-hidden="true" />
						DRONELAB
					</strong>
				</a>
				{projects && themeToggle}
				<PageSwitch active={!!id} current={projects ? "projects" : "studio"} />
				{!projects && (
					<>
						<button
							type="button"
							className="projectName"
							aria-label="Manage project"
							onClick={() => {
								location.hash = "projects";
							}}
						>
							<Folder />
							{p.name}
							<ChevronDown />
						</button>
						<small className="saved" role="status">
							<Check />
							{saved?.snapshot === p && saved.failed
								? "Save failed / export now"
								: !id
									? "New project"
									: saved?.snapshot === p
										? "Saved locally"
										: "Saving"}
						</small>
						<div className="spacer" />
						<button
							type="button"
							title="Undo"
							disabled={!past.length}
							onClick={() => {
								redo([p, ...future]);
								set(stamp(past[past.length - 1]));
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
								set(stamp(future[0]));
								redo(future.slice(1));
							}}
						>
							<Redo2 />
						</button>
						{themeToggle}
						<button
							type="button"
							className="outline"
							onClick={() => {
								if (!p.parts.length)
									return notify("Create a build before exporting.");
								try {
									save("project.dronelab.json", JSON.stringify(p, null, 2));
									notify("Project JSON download requested.");
								} catch {
									notify("Download failed. Check browser settings.");
								}
							}}
						>
							<Download />
							Export
						</button>
						{notice && (
							<span className="exportNotice" role="status">
								{notice}
							</span>
						)}
					</>
				)}
			</header>
			{projects ? (
				<div className="hub">
					<h1>Projects</h1>
					<button
						type="button"
						onClick={() => {
							const brief =
								"Illustrative civilian infrastructure inspection with camera and GPS";
							open({
								...materialize(
									propose(brief, "Quadcopter", 4),
									"Quadcopter",
									4,
									brief,
								),
								description:
									"Illustrative selection only. Check hardware revisions, geometry, power and missing ratings.",
							});
						}}
					>
						Create inspection example
					</button>
					<div className="creation">
						<div className="row">
							<h2>New project</h2>
							<a href="#home">
								Start from an idea <ArrowUp />
							</a>
						</div>
						<form
							onSubmit={(e) => {
								e.preventDefault();
								const data = new FormData(e.currentTarget),
									name = String(data.get("name")).trim();
								if (name) {
									const selected = String(data.get("n"));
									const n = platforms[selected];
									const next = data.has("example")
										? demo(4)
										: {
												version: 1 as const,
												n,
												airframe: selected,
												parts: [],
											};
									open({ ...next, name });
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
								{Object.keys(platforms).map((t) => (
									<option key={t}>{t}</option>
								))}
							</select>
							<label>
								<input type="checkbox" name="example" /> Use synthetic quad
								example
							</label>
							<button type="submit" className="primary">
								Create project
							</button>
						</form>
					</div>
					<div className="vault">
						<div className="row">
							<input
								type="search"
								aria-label="Search projects"
								placeholder="Search projects"
								value={searchProjects}
								onChange={(e) => searchFor(e.target.value)}
							/>
							<select
								aria-label="Sort projects"
								value={sortProjects}
								onChange={(e) => sortBy(e.target.value)}
							>
								<option>Recent</option>
								<option>Name</option>
							</select>
						</div>
						<div className="row">
							<h2>Saved on this device</h2>
							<label>
								<Download />
								Import project
								<input
									type="file"
									aria-label="Import project"
									accept=".json"
									onChange={async (e) => {
										const file = e.target.files?.[0];
										if (!file) return;
										try {
											if (file.size > 8000000) throw Error();
											const raw = JSON.parse(await file.text());
											if (raw?.format === "dronelab-archive-1") {
												const bundle = backup.parse(raw);
												const fresh = crypto.randomUUID();
												const tx = (await db).transaction(
													["projects", "revisions"],
													"readwrite",
												);
												await Promise.all([
													tx.objectStore("projects").add(bundle.current, fresh),
													...bundle.revisions.map((r) =>
														tx.objectStore("revisions").add(r, [fresh, r.key]),
													),
													tx.done,
												]);
												open(bundle.current, fresh);
											} else open(migrate(raw));
										} catch {
											alert(
												"Invalid project, unsupported version or over 8 MB",
											);
										}
									}}
								/>
							</label>
						</div>
						<p>
							Clearing browser storage deletes local projects. Export backups
							regularly. Imported ratings and source labels are unverified.
						</p>
						{id && (
							<>
								<details>
									<summary>Project details</summary>
									<label>
										Description
										<textarea
											key={id}
											maxLength={500}
											defaultValue={p.description}
											onBlur={(e) => {
												if (e.target.value !== (p.description ?? ""))
													change({ ...p, description: e.target.value });
											}}
										/>
									</label>
									<button
										type="button"
										onClick={() => {
											sessionStorage.setItem("dronelab.active", "");
											identify("");
											newDraft(crypto.randomUUID());
											set({
												version: 1,
												n: 4,
												name: "Untitled project",
												parts: [],
											});
											pick("");
											undo([]);
											redo([]);
											go("Build");
										}}
									>
										Close project
									</button>
								</details>
								<Snapshot p={p} />
								<Trade p={p} list={list} id={id} />
								<div className="currentProject">
									<a className="resumeProject" href="#studio">
										<Folder />
										<span>{p.name}</span>
										<ChevronRight />
									</a>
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
										<button type="button" onClick={() => open(duplicate(p))}>
											Duplicate
										</button>
										<button
											type="button"
											disabled={!id}
											onClick={() => {
												location.hash = "studio";
												show("Revisions");
											}}
										>
											Revisions
										</button>
									</section>
								</div>
							</>
						)}
						{!id && !Object.keys(list).length && (
							<p>Your saved projects will appear here.</p>
						)}
						{Object.entries(list)
							.filter(([, v]) =>
								[v.name, v.brief]
									.join(" ")
									.toLowerCase()
									.includes(searchProjects.toLowerCase()),
							)
							.sort(([, a], [, b]) =>
								sortProjects === "Name"
									? a.name.localeCompare(b.name)
									: (b.updatedAt ?? 0) - (a.updatedAt ?? 0),
							)
							.filter(([key]) => key !== id)
							.map(([key, v]) => (
								<div key={key}>
									<Snapshot p={v} />
									<section className="projectRow">
										<button type="button" onClick={() => open(v, key)}>
											<Folder />
											<span title={v.brief}>{v.name}</span>
											<small>
												{family(v)} / {v.parts.length} parts
											</small>
											<ChevronRight />
										</button>
										{key !== id && (
											<button
												type="button"
												title="Delete project"
												onClick={async () => {
													if (
														confirm(`Delete ${v.name} and all its revisions?`)
													) {
														try {
															const tx = (await db).transaction(
																["projects", "revisions"],
																"readwrite",
															);
															await Promise.all([
																tx.objectStore("projects").delete(key),
																tx
																	.objectStore("revisions")
																	.delete(revisionRange(key)),
																tx.done,
															]);
														} catch {
															return alert("Could not delete project.");
														}
														const next = { ...list };
														delete next[key];
														localStorage.removeItem(
															`dronelab.wiringNotice.${key}`,
														);
														refresh(next);
													}
												}}
											>
												<Trash2 />
											</button>
										)}
									</section>
								</div>
							))}
					</div>
				</div>
			) : (
				<>
					{narrow && !compact && p.parts.length > 0 && (
						<dialog
							ref={(d) => {
								if (d && !d.open) d.showModal();
							}}
							className="desktopAdvice"
							aria-labelledby="desktop-title"
							onCancel={() => continueStudio(true)}
						>
							<Pocket p={p} />
							<h2 id="desktop-title">Studio works best on desktop</h2>
							<p>
								Use a wider screen for assembly and wiring. You can still work
								here in compact mode.
							</p>
							<button
								type="button"
								className="primary"
								onClick={() => {
									sessionStorage.compactStudio = "yes";
									continueStudio(true);
								}}
							>
								Continue on mobile
							</button>
							<button
								type="button"
								onClick={() => {
									location.hash = "projects";
								}}
							>
								Back to projects
							</button>
						</dialog>
					)}
					<nav className={menu ? "open" : ""}>
						{Object.entries(pages).map(([name, Icon]) => (
							<button
								type="button"
								key={name}
								aria-label={name}
								title={name}
								aria-current={name === page ? "page" : undefined}
								className={name === page ? "active" : ""}
								onClick={() => nav(name)}
							>
								<Icon />
								<span>{name}</span>
							</button>
						))}
					</nav>
					<main>
						<div className="title">
							{
								<button
									type="button"
									className="focus"
									aria-label="Assembly"
									title="Show or hide assembly"
									aria-expanded={!focus || !!c}
									onClick={() => {
										if (c) {
											pick("");
											setFocus(true);
										} else setFocus(!focus);
									}}
								>
									<PanelLeft /> Assembly <span>{parts.length}</span>
								</button>
							}
							{page === "Build" ? (
								<div className="modes">
									<button
										type="button"
										title={
											unsupported ? "WebGL unavailable" : "Rotate assembly"
										}
										disabled={unsupported || !parts.length}
										aria-pressed={spatial}
										onClick={() => {
											setOrbit(true);
											scale(100);
										}}
									>
										3D
									</button>
									<button
										type="button"
										aria-pressed={!spatial}
										onClick={() => {
											setOrbit(false);
											scale(100);
										}}
									>
										Plan
									</button>
								</div>
							) : (
								<h2>{page}</h2>
							)}
							<span className="tag">{family(p)}</span>
							<button
								className="studioTools"
								type="button"
								title="Studio tools (Ctrl + K)"
								onClick={() => show("Studio tools")}
							>
								Tools
							</button>
							{plan && (
								<button
									type="button"
									className="outline limitsButton"
									aria-label="Build requirements"
									title="Hardware layout and limits"
									onClick={() => show("Build requirements")}
								>
									Limits{bay.unplaced.size > 0 ? " !" : ""}
									{p.requirements?.length ? ` (${p.requirements.length})` : ""}
								</button>
							)}
							{parts.some((v) => v.origin === "Synthetic") && (
								<span className="demo">Synthetic demo</span>
							)}
							<div className="spacer" />
							<button
								type="button"
								className="primary"
								onClick={() => {
									show("Add component");
								}}
							>
								<Plus />
								Add component
							</button>
						</div>
						{plan ? (
							<div
								className={
									!parts.length
										? "canvas empty"
										: grid
											? "canvas grid-on"
											: "canvas"
								}
							>
								{parts.length > 0 && (
									<>
										{spatial ? (
											<Suspense
												fallback={
													<div className="matrix" role="status">
														{Array.from({ length: 49 }, (_, i) => (
															<i
																key={String(i + 1)}
																style={{
																	animationDelay: `${((i % 7) + Math.floor(i / 7)) * 0.08}s`,
																}}
															/>
														))}
														<span>Loading assembly</span>
													</div>
												}
											>
												<Orbit
													capture={(image) => {
														if (!image)
															return notify(
																"Could not capture the current canvas.",
															);
														setPlate({ project: p, image });
														notify(
															"View added to this report until the next project edit.",
														);
													}}
													cg={a.cg}
													connections={p.connections}
													platform={family(p)}
													key={reset}
													parts={parts}
													active={hover || sel}
													zoom={zoom}
													fallback={() => noGL(true)}
													select={(id) => {
														pick(id);
														setFocus(!id);
													}}
												/>
											</Suspense>
										) : (
											<>
												<div
													className="drawing"
													style={{ transform: `scale(${zoom / 100})` }}
												>
													<Airframe
														p={p}
														selected={c}
														hover={hover}
														discs={discs}
														labels={labels}
														pick={(v) => {
															setFocus(false);
															pick(v.id);
														}}
													/>
												</div>
												<span className="view">
													<Drone /> Top view
												</span>
											</>
										)}
										{page === "Build" && !spatial && (
											<fieldset className="tools" aria-label="Drawing layers">
												{(
													[
														[Grid2X2, "Grid", grid, setGrid],
														[CircleDashed, "Rotor discs", discs, setDiscs],
														[Tags, "Motor labels", labels, setLabels],
													] as const
												).map(([Icon, name, on, toggleLayer]) => (
													<button
														type="button"
														key={name}
														aria-label={name}
														aria-pressed={on}
														onClick={() => toggleLayer(!on)}
													>
														<Icon />
													</button>
												))}
											</fieldset>
										)}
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
												onClick={() => {
													scale(100);
													recenter(reset + 1);
												}}
											>
												<Maximize />
											</button>
										</div>
									</>
								)}
								{!parts.length && (
									<div className="setup">
										<h2>What would you like to build?</h2>
										<p>
											Describe the platform, size, sensors and intended use.
											<br />
											Try indoor FPV racing, travel photography or computer
											vision.
										</p>
										<IdeaBar submit={planIdea} />
										<button type="button" onClick={() => show("Add component")}>
											Add your first component
										</button>
									</div>
								)}
								{!parts.length ? null : (
									<small className="note">
										{!parts.some((v) => v.kind === "Frame")
											? "No frame - add one to support wiring"
											: bay.unplaced.size
												? `${bay.unplaced.size} unplaced - review Build limits`
												: spatial
													? "Power in red / Signal in blue / Mounts and clearance unverified"
													: "Proposed layout / Review dimensions in Limits"}
									</small>
								)}
							</div>
						) : (
							<article>
								{page === "Performance" && (
									<>
										<Performance p={p} change={change} />
										<Experiments p={p} change={change} />
									</>
								)}
								{page === "Test" && <Records p={p} change={change} />}
								{page === "Test" && <Tests p={p} change={change} />}
								{page === "Catalog" && library}
								{(page === "Wire" || page === "Power") && (
									<Wiring
										key={`${id || draftId}-${page}`}
										projectId={id || draftId}
										p={p}
										change={change}
										power={page === "Power"}
										pick={pick}
									/>
								)}
								{page === "Verify" && (
									<Checks
										p={p}
										pick={pick}
										compare={(key) => {
											pick(key);
											nav("Compare");
										}}
									/>
								)}
								{page === "Verify" && (
									<details
										open={integrationNotes(a.issues).some((x) =>
											/unconnected/i.test(x),
										)}
									>
										<summary>
											Additional integration notes (
											{integrationNotes(a.issues).length})
										</summary>
										{integrationNotes(a.issues).map((issue, i) => (
											<section key={JSON.stringify([issue, i])}>
												<TriangleAlert />
												{issue.replace(/Unknown/gi, "Data missing for")}
											</section>
										))}
										<p>
											Static ratio = sum of assumed installed motor thrusts (gf)
											/ mass (g). Recheck motor assumptions after changing
											propellers or supply. CG uses mass-weighted coordinates.
											Gap is the minimum XY center distance less both radii.
											Legacy checks below the rule list cover nominal voltages,
											current, rotor disc separation and static thrust only.
											Missing pinouts, transients, thermal limits and flight
											dynamics require independent review. No result certifies
											safety.
										</p>
									</details>
								)}
								{page === "Compare" &&
									(c ? (
										<>
											<h3>Replace {c.name}</h3>
											{applicable(c, p).length > 0 && (
												<p>
													Check each limit below. Replacement disconnects this
													part. Review wiring afterwards.
												</p>
											)}
											{inventory
												.filter((v) => roleOf(v) === roleOf(c))
												.sort(
													(a, b) =>
														replacementRank(p, c, a) -
															replacementRank(p, c, b) ||
														rank(a, p) - rank(b, p),
												)
												.map((v) => {
													const {
														next,
														replacement: item,
														lost,
													} = swapPreview(p, c, v);
													const result = analyze(next);
													return (
														<section key={v.id}>
															<details>
																<summary>
																	Review impact ({lost.length} links removed)
																</summary>
																<Snapshot p={next} />
																{lost.map((e) => (
																	<p key={e.id}>
																		{e.from.name} to {e.to.name}
																	</p>
																))}
															</details>
															<div>
																{v.origin} · {v.alias || v.name}
																{applicable(v, p)
																	.filter((l) => valueFor(v, l.metric) != null)
																	.map((l) => (
																		<small key={l.metric + l.op + l.value}>
																			{limitMetrics[l.metric][0]}{" "}
																			{valueFor(v, l.metric)}{" "}
																			{limitMetrics[l.metric][1]} -{" "}
																			{meets(v, l) === null
																				? "Unresolved"
																				: meets(v, l)
																					? "Meets limit"
																					: "Outside limit"}
																		</small>
																	))}
																<small>
																	{[
																		c.mass !== null &&
																			`Installed ${fmt(c.mass)} g`,
																		v.mass !== null
																			? `Candidate ${fmt(v.mass)} g`
																			: null,
																		v.min !== null && `Min ${fmt(v.min)} V`,
																		v.max !== null && `Max ${fmt(v.max)} V`,
																		v.amps !== null && `${fmt(v.amps)} A`,
																		v.diameter !== null &&
																			`${fmt(v.diameter)} mm`,
																		result.mass !== null
																			? `New total ${fmt(result.mass)} g`
																			: null,
																	]
																		.filter(Boolean)
																		.join(" / ")}
																	. Recheck all disconnected links. ·{" "}
																	{integrationNotes(result.issues).length}{" "}
																	findings (was{" "}
																	{integrationNotes(a.issues).length})
																</small>
															</div>
															<button
																type="button"
																onClick={() => {
																	if (
																		!lost.length ||
																		confirm(
																			`Replacing this part removes ${lost.length} connections. Continue?`,
																		)
																	)
																		replace(c, item);
																}}
															>
																Replace
															</button>
														</section>
													);
												})}
											{!inventory.some((v) => roleOf(v) === roleOf(c)) &&
												"No catalog alternatives."}
										</>
									) : (
										"Select a component from the assembly."
									))}
								{page === "Documentation" && (
									<Documentation
										image={plate?.project === p ? plate.image : undefined}
										p={p}
										change={change}
										pick={(v) => {
											pick(v);
											nav("Build");
										}}
									/>
								)}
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
														"Name,Category,Origin,Mass (g),Unit price",
														...parts.map((v) =>
															[
																`"${v.name.replace(/["\r\n]/g, " ").replace(/^([=+@-])/, "'$1")}"`,
																v.kind,
																v.origin,
																v.mass,
																money(v.price, v.currency),
															].join(","),
														),
													].join("\n"),
												)
											}
										>
											<Download />
											BOM
										</button>
										{kit && <KitList kit={kit} />}
										<pre>{report}</pre>
									</>
								)}
							</article>
						)}
						{plan && parts.length > 0 && <StatusStrip p={p} nav={nav} />}
					</main>
					<aside>
						<button
							type="button"
							className="collapse"
							aria-label="Hide assembly"
							onClick={() => {
								setFocus(true);
								pick("");
							}}
						>
							<X />
						</button>
						<h3>
							<Layers />
							Assembly <span className="tag">{parts.length}</span>
						</h3>
						<label className="filter">
							<Search />
							<input
								type="search"
								aria-label="Filter assembly"
								placeholder="Filter components..."
								value={filter}
								onChange={(e) => setFilter(e.target.value)}
							/>
						</label>
						<div className="scroll">
							{visible.map((v) => {
								const Icon = icons[v.kind];
								return (
									<button
										type="button"
										key={v.id}
										onMouseEnter={() => highlight(v.id)}
										onMouseLeave={() => highlight("")}
										onFocus={() => highlight(v.id)}
										onBlur={() => highlight("")}
										className={sel === v.id ? "active" : ""}
										onClick={() => pick(sel === v.id ? "" : v.id)}
									>
										<Icon />
										<div>
											{v.alias || v.name}
											<small>
												{roleOf(v)}
												{v.kind === "Motor" || v.kind === "Propeller"
													? ` ${parts.filter((item) => item.kind === v.kind).indexOf(v) + 1}`
													: ""}{" "}
												{v.mass != null && ` · ${fmt(v.mass)} g`}
											</small>
										</div>
										<ChevronRight />
									</button>
								);
							})}
							{!visible.length && (
								<p>
									{parts.length
										? "No matching components."
										: "No components yet."}
								</p>
							)}
						</div>
						{c && (
							<div className="editor">
								<section>
									<b>
										{c.origin} · {c.kind}
									</b>
									<button
										type="button"
										title="Close details"
										onClick={() => pick("")}
									>
										<X />
									</button>
								</section>
								<InspectorHelp p={p} v={c} mode={mode} />
								<Inspector v={c} />
								{c.mass === null && productFacts(c)?.mass && (
									<button
										type="button"
										className="outline"
										onClick={() =>
											change({
												...p,
												parts: parts.map((item) =>
													item.id === c.id
														? { ...item, mass: productFacts(c)?.mass ?? null }
														: item,
												),
											})
										}
									>
										Apply published mass ({productFacts(c)?.mass} g)
									</button>
								)}
								<Instance
									key={JSON.stringify(c)}
									v={c}
									p={p}
									change={change}
									pick={pick}
								/>
								{page !== "Compare" && (
									<button
										className="outline"
										type="button"
										onClick={() => nav("Compare")}
									>
										Compare replacements
									</button>
								)}
								<button type="button" onClick={() => replace(c)}>
									<Trash2 />
									Remove
								</button>
							</div>
						)}
						{parts.length > 0 && (
							<details className="summary">
								<summary>
									Build summary
									<ChevronDown />
								</summary>
								<div>
									{summary
										.filter(([, v]) => v && v !== "\u2014")
										.map(([k, v, u, Icon]) => (
											<button
												type="button"
												key={k}
												onClick={() =>
													nav(
														k === "Parts list"
															? "Documentation"
															: k === "Total mass"
																? "Documentation"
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
								</div>
							</details>
						)}
						<button
							type="button"
							className="verify"
							onClick={() => nav("Verify")}
						>
							<ShieldCheck />
							{outstanding} {outstanding === 1 ? "issue" : "issues"} · Review
							checks
							<ChevronRight />
						</button>
					</aside>
				</>
			)}
			{modal && (
				<dialog
					className={modal === "Find parts" ? "plan-modal" : ""}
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
					{modal === "Studio tools" ? (
						<ToolsMenu
							{...{ p, mode, width, resize, setMode, nav, show }}
							pages={Object.keys(pages)}
						/>
					) : modal === "Build requirements" ? (
						<Requirements
							p={p}
							change={change}
							inspect={(id) => {
								pick(id);
								setFocus(true);
								nav("Compare");
							}}
						/>
					) : modal === "Find parts" ? (
						<Planner
							savedProjects={list}
							image={image}
							key={idea}
							idea={idea}
							search={setIdea}
							create={(match) => {
								if (
									sessionStorage.getItem("dronelab.prompt")?.trim() ===
									idea.trim()
								)
									sessionStorage.removeItem("dronelab.prompt");
								open({
									...match,
									name: promptName(match.brief || idea, Object.values(list)),
								});
								setFocus(window.innerWidth <= 790);
								location.hash = "studio";
								document.getElementById("studio")?.scrollIntoView();
							}}
						/>
					) : modal === "Revisions" ? (
						<Revisions
							key={id}
							id={id}
							current={p}
							restore={(data) => {
								change(data);
								pick("");
								show("");
								go("Build");
							}}
						/>
					) : modal === "Add component" ? (
						library
					) : modal === "Custom component" ? (
						<Editor item={make("Load", "Custom load")} apply={add} />
					) : null}
				</dialog>
			)}
		</div>
	);
}
async function start() {
	const key = sessionStorage.getItem("dronelab.active");
	let initial: Project | undefined;
	if (key)
		try {
			initial = migrate(await (await db).get("projects", key));
		} catch {
			alert("Could not restore last project. Opening an empty workspace.");
		}
	createRoot(document.getElementById("root") as HTMLElement).render(
		<App
			initial={
				initial ?? { version: 1, n: 4, name: "Untitled project", parts: [] }
			}
			keyId={initial && key ? key : ""}
		/>,
	);
}
if (window.top === window.self) {
	start();
} else {
	const link = document.createElement("a");
	link.href = new URL("/", location.href).href;
	link.target = "_blank";
	link.rel = "noopener noreferrer";
	link.textContent = "Open DRONELAB in a separate tab";
	document.getElementById("root")?.replaceChildren(link);
}
