import type { StudioProps } from "./Hardware";
import type { Part } from "./model";
import { packaging } from "./mounts";

export function BayReview({ p, change }: StudioProps) {
	const bay = packaging(p);
	const frame = p.parts.find((v) => v.kind === "Frame");
	if (!frame) return <p role="status">Add a frame to check mounting space.</p>;
	const saved = frame.spec?.bay;
	function save(b: NonNullable<Part["spec"]>["bay"]) {
		change({
			...p,
			parts: p.parts.map((v) =>
				v === frame ? { ...v, spec: { ...v.spec, bay: b } } : v,
			),
		});
	}
	const { width, length } = bay.bounds;
	const items = p.parts.filter(
		(v) => bay.placed.has(v.id) || bay.unplaced.has(v.id),
	);
	return (
		<details className="bayReview">
			<summary>
				Hardware layout · {bay.placed.size} in bay · {bay.unplaced.size}{" "}
				unplaced
			</summary>
			<p>
				{frame.name} ·{" "}
				{saved ? "User-defined usable space" : "Illustrative compartment"}
			</p>
			<svg
				width="100%"
				height="186"
				viewBox={[-width / 2, -length / 2, width, length].join(" ")}
				aria-label="Proposed mounting positions from above"
			>
				<rect
					x={-width / 2}
					y={-length / 2}
					width={width}
					height={length}
					fill="currentColor"
					opacity=".07"
				/>
				{items.map((v, i) => {
					const r = bay.placed.get(v.id);
					return (
						r && (
							<g key={v.id}>
								<title>{v.name}</title>
								<rect
									x={r.x - r.width / 2}
									y={-r.y - r.length / 2}
									width={r.width}
									height={r.length}
									rx="1"
									fill={r.estimated ? "#665536" : "#245e58"}
									stroke={r.estimated ? "#d9b881" : "#82c0ae"}
									strokeDasharray={r.estimated ? "3 1" : undefined}
								/>
								<text
									x={r.x}
									y={-r.y}
									fill="white"
									fontSize={Math.min(r.width / 3, r.length / 2, 9)}
									textAnchor="middle"
									dominantBaseline="central"
								>
									{i + 1}
								</text>
							</g>
						)
					);
				})}
			</svg>
			<ol>
				{items.map((v) => (
					<li key={v.id}>
						{v.alias || v.name} ·{" "}
						{bay.unplaced.get(v.id) ??
							(bay.waiting.has(v.id) ? "Estimated outline" : "Sized outline")}
					</li>
				))}
			</ol>
			<p>
				Single deck with space around each part. Dashed outlines are estimates.
				External mounting, fasteners, cable bends, cooling and moving parts need
				separate checks. Enter usable internal space only.
			</p>
			<form
				key={JSON.stringify(saved)}
				className="fields"
				onSubmit={(e) => {
					e.preventDefault();
					const values = new FormData(e.currentTarget);
					const num = (name: string) => Number(values.get(name));
					save({
						width: num("width"),
						length: num("length"),
						height: num("height"),
						gap: num("gap"),
						internalBattery: values.has("internalBattery"),
					});
				}}
			>
				{(["width", "length", "height", "gap"] as const).map((key) => (
					<label key={key}>
						Bay {key} (mm)
						<input
							type="number"
							name={key}
							required
							min={key === "gap" ? 0 : 0.01}
							max={key === "gap" ? 500 : 5000}
							step="any"
							defaultValue={saved?.[key]}
						/>
					</label>
				))}
				<label>
					<input
						type="checkbox"
						name="internalBattery"
						defaultChecked={bay.internalBattery}
					/>{" "}
					Place battery inside bay
				</label>
				<button className="primary" type="submit">
					Update bay
				</button>
				{saved && (
					<button type="button" onClick={() => save(undefined)}>
						Use illustration
					</button>
				)}
			</form>
			{bay.measured &&
				!bay.waiting.size &&
				!bay.unplaced.size &&
				bay.placed.size > 0 && (
					<button
						type="button"
						onClick={() =>
							change({
								...p,
								parts: p.parts.map((v) => {
									const pos = bay.placed.get(v.id);
									return pos
										? {
												...v,
												x: pos.x / bay.scale,
												y: pos.y / bay.scale,
												z: pos.h / bay.scale,
											}
										: v;
								}),
							})
						}
					>
						Apply positions to project
					</button>
				)}
		</details>
	);
}
