import { ExternalLink, Plus, Search } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { asCustom } from "./catalogIO";
import { Tools } from "./catalogTools";
import { inventory } from "./design";
import { productFacts, products, roleOf } from "./directory";
import { kits } from "./kits";
import { fmt, type Part, source } from "./model";
import { money } from "./report";
export function vendor(v: Part) {
	if (v.origin === "Reference") {
		if (/^(iFlight|Nazgul)/.test(v.name)) return "iFlight";
		if (/^(Tattu|RadioMaster|BETAFPV)/.test(v.name))
			return v.name.split(" ")[0];
	}
	return v.origin === "Directory" ? products.get(v.name)?.maker : v.origin;
}
export function link(v: Part) {
	if (v.origin === "Directory") return products.get(v.name)?.url;
	if (v.origin === "Holybro") return source(v);
	if (v.origin === "Reference") {
		const k = kits.find((k) =>
			k.items.some(
				(i) => i.name === v.name && i.mass === (v.mass ?? undefined),
			),
		);
		return k?.items.find((i) => i.name === v.name)?.url ?? k?.base;
	}
}
const Viewer = lazy(() => import("./Orbit"));
function Preview({ part, close }: { part: Part; close: () => void }) {
	const ref = useRef<HTMLDialogElement>(null);
	const [failed, fail] = useState(false);
	const parts = useMemo(() => [part], [part]);
	useEffect(() => {
		ref.current?.showModal();
	}, []);
	return (
		<dialog className="detailSheet" ref={ref} onClose={close}>
			<div className="row">
				<strong>{roleOf(part)}</strong>
				<button type="button" onClick={() => ref.current?.close()}>
					Close
				</button>
			</div>
			<Inspector v={part} />
			{failed ? (
				<p>WebGL unavailable</p>
			) : (
				<Suspense fallback="Loading model">
					<Viewer
						preview
						platform={/wing/i.test(part.name) ? "Fixed wing" : "Quadcopter"}
						parts={parts}
						select={() => {}}
						fallback={() => fail(true)}
						active=""
						zoom={85}
					/>
				</Suspense>
			)}
			<p>Illustrative model / Drag to rotate</p>
			{link(part) && (
				<a target="_blank" rel="noreferrer" href={link(part)}>
					Product reference
				</a>
			)}
		</dialog>
	);
}
const sorted = (items: (string | undefined)[]) =>
	Array.from(new Set(items)).sort();
const roles = sorted(inventory.map(roleOf)),
	makers = sorted(inventory.map(vendor));
function readFavorites(): string[] {
	try {
		const list = JSON.parse(localStorage.favorites || "[]");
		if (Array.isArray(list) && list.every((v) => typeof v === "string"))
			return list;
	} catch {
		return [];
	}
	return [];
}
export function Library({
	add,
	custom,
}: {
	add: (v: Part) => void;
	custom: () => void;
}) {
	const [local, models] = useState<Part[]>([]);
	const [favorites, star] = useState<string[]>(() => readFavorites());
	const [mode, sort] = useState("All");
	const [preview, view] = useState<Part>();
	const [query, search] = useState(""),
		[role, choose] = useState(""),
		[brand, filter] = useState(""),
		[limit, more] = useState(40);
	const words = query.toLowerCase().trim().split(/\s+/);
	const rows = [...inventory, ...local]
		.filter((v) =>
			mode === "User-defined"
				? v.origin === "User"
				: mode === "Favorites"
					? favorites.includes(v.name)
					: mode === "Published metrics"
						? !!productFacts(v)
						: mode === "Known mass"
							? v.mass !== null
							: mode === "Source available"
								? !!link(v)
								: true,
		)
		.sort((a, b) =>
			mode === "Name"
				? a.name.localeCompare(b.name)
				: mode === "Mass"
					? (a.mass ?? Infinity) - (b.mass ?? Infinity)
					: 0,
		)
		.filter(
			(v) =>
				(!role || role === roleOf(v)) &&
				(!brand || brand === vendor(v)) &&
				words.every((w) =>
					[v.name, v.kind, roleOf(v), vendor(v)]
						.join(" ")
						.toLowerCase()
						.includes(w),
				),
		);
	return (
		<div className="library">
			<Tools update={models} />
			{preview && <Preview part={preview} close={() => view(undefined)} />}
			<div className="row">
				<Search />
				<input
					type="search"
					aria-label="Search catalog"
					value={query}
					onChange={(e) => search(e.target.value)}
					placeholder="Search parts, models or brands"
				/>
				<button type="button" onClick={custom}>
					<Plus />
					Custom
				</button>
			</div>
			<div className="row">
				<select
					aria-label="Component type"
					value={role}
					onChange={(e) => choose(e.target.value)}
				>
					<option value="">All categories</option>
					{roles.map((r) => (
						<option key={r}>{r}</option>
					))}
				</select>
				<select
					aria-label="Manufacturer"
					value={brand}
					onChange={(e) => filter(e.target.value)}
				>
					<option value="">All suppliers</option>
					{makers.map((r) => (
						<option key={r}>{r}</option>
					))}
				</select>
				<select
					aria-label="Catalog view"
					value={mode}
					onChange={(e) => sort(e.target.value)}
				>
					{[
						"All",
						"Favorites",
						"Published metrics",
						"Known mass",
						"Source available",
						"User-defined",
						"Name",
						"Mass",
					].map((x) => (
						<option key={x}>{x}</option>
					))}
				</select>
			</div>
			<small>
				{rows.length} results of {inventory.length + local.length} · Check
				product revisions and compatibility before ordering.
			</small>
			{rows.slice(0, limit).map((v) => (
				<section key={v.id}>
					<div>
						<b>{v.name}</b>
						<button type="button" onClick={() => add(asCustom(v))}>
							Copy as custom
						</button>
						<button
							type="button"
							aria-pressed={favorites.includes(v.name)}
							onClick={() => {
								const next = favorites.includes(v.name)
									? favorites.filter((n) => n !== v.name)
									: [...favorites, v.name];
								localStorage.favorites = JSON.stringify(next);
								star(next);
							}}
						>
							{favorites.includes(v.name) ? "Saved favorite" : "Favorite"}
						</button>
						<small>
							{roleOf(v)} · {vendor(v)} {v.mass && ` · ${fmt(v.mass)} g`}{" "}
							{link(v) && (
								<a href={link(v)} target="_blank" rel="noreferrer">
									Source
								</a>
							)}
						</small>
					</div>
					<button
						type="button"
						title="Preview component"
						onClick={() => view(v)}
					>
						3D
					</button>
					<button type="button" onClick={() => add(v)}>
						<Plus />
						Add
					</button>
				</section>
			))}
			{limit < rows.length && (
				<button type="button" onClick={() => more(limit + 60)}>
					Show more
				</button>
			)}
		</div>
	);
}
export function Inspector({ v }: { v: Part }) {
	const reference = productFacts(v);
	const spec = [
		["Mass", v.mass, "g"],
		["Nominal voltage", v.volts, "V"],
		["Motor rating", v.spec?.kv ?? null, "KV"],
		["Series cells", v.spec?.cells ?? null, "S"],
		["Capacity", v.ah === null ? null : v.ah * 1000, "mAh"],
		[v.kind === "Battery" ? "Current limit" : "Current", v.amps, "A"],
		["Minimum input", v.min, "V"],
		["Maximum input", v.max, "V"],
		["Diameter", v.diameter, "mm"],
		["Static thrust", v.thrust, "gf"],
	] as const;
	return (
		<div className="inspector">
			<h4>{v.name}</h4>
			<small>
				{vendor(v)} / {money(v.price, v.currency)} /{" "}
				{v.spec?.revision ?? "Check hardware revision"}
			</small>
			{v.origin === "Holybro" &&
				/^Pixhawk 6C (Plastic|Aluminum)$/.test(v.name) && (
					<a
						href="https://docs.holybro.com/autopilot/pixhawk-6c/pixhawk-6c-ports"
						target="_blank"
						rel="noreferrer"
					>
						Holybro port reference
					</a>
				)}
			{v.terminals?.length ? (
				<small>Project ports may include edits. Verify pin numbering.</small>
			) : null}
			<small>
				{v.origin === "User"
					? "User-defined"
					: v.origin === "Synthetic"
						? "Synthetic example"
						: v.origin === "Directory"
							? reference
								? "Product listing"
								: "See product page for specifications"
							: v.origin === "Concept"
								? "Unverified concept"
								: "Partial reference, check revision"}
			</small>
			{v.spec?.source && <p>Source: {v.spec.source}</p>}
			{v.terminals?.map((t) => (
				<p key={t.id}>
					{t.id} / {t.type} / {t.direction}
				</p>
			))}
			<small>
				{vendor(v)} · {roleOf(v)}
			</small>
			<dl>
				{v.origin === "Directory" &&
					v.name === "PM02 V3 Power Module (12S)" && (
						<>
							<div>
								<dt>Input</dt>
								<dd>2-12S</dd>
							</div>
							<div>
								<dt>Regulated output</dt>
								<dd>5.2 V / 3 A max</dd>
							</div>
						</>
					)}
				{v.origin === "Directory" && v.name === "Tekko32 F4 45A ESC (AM32)" && (
					<>
						<div>
							<dt>LiPo input</dt>
							<dd>2-6S</dd>
						</div>
						<div>
							<dt>Size / mm</dt>
							<dd>17.3 x 34.3 x 4.5</dd>
						</div>
					</>
				)}
				{spec
					.filter(([, value]) => Number.isFinite(value))
					.map(([key, value, unit]) => (
						<div key={key}>
							<dt>{key}</dt>
							<dd>{`${fmt(value)} ${unit}`}</dd>
						</div>
					))}
				<div>
					<dt>XYZ · mm</dt>
					<dd>{[v.x, v.y, v.z].map(fmt).join(" / ")}</dd>
				</div>
			</dl>
			{reference && (
				<details open>
					<summary>Published metrics</summary>
					<small>
						{vendor(v)} product page, Dec 19, 2026. Check variant and included
						accessories. Reference figures may cover multiple options.
					</small>
					<ul>
						{reference.facts.map((f) => (
							<li key={f}>{f}</li>
						))}
					</ul>
				</details>
			)}

			{link(v) && (
				<a href={link(v)} target="_blank" rel="noreferrer">
					Product reference <ExternalLink />
				</a>
			)}
			{v.origin === "Concept" && (
				<p>
					Design requirement. Replace with a rated component before
					verification.
				</p>
			)}
		</div>
	);
}
