import { useState } from "react";
import { empirical, pointValues } from "./bench";
import { dataset } from "./dataset";
import type { StudioProps } from "./Hardware";
import { fmt } from "./model";
export function Bench({ p, change }: StudioProps) {
	const [error, fail] = useState("");
	const [field, select] = useState<
		"electricalPowerW" | "currentA" | "rpm" | "efficiency"
	>("electricalPowerW");
	const d = p.dataset,
		r = d && empirical(p, d);
	const points =
		d?.points.map(pointValues).filter((v) => v[field] !== undefined) ?? [];
	const x = Math.max(0, ...points.map((t) => t.thrustN)),
		y = Math.max(0, ...points.map((t) => t[field] ?? 0));
	const fields = {
		electricalPowerW: "Input W",
		currentA: "Current A",
		rpm: "RPM",
		efficiency: "Thrust efficiency N/W",
	};
	return (
		<details>
			<summary>Propulsion test data</summary>
			<p>
				Import a sourced series for one motor, propeller and test voltage.
				Imported values are unverified. Hover matching assumes uniform rotors
				and nominal pack voltage at the drive.
			</p>
			<label>
				Performance JSON
				<input
					type="file"
					accept=".json"
					onChange={async (e) => {
						const file = e.target.files?.[0];
						if (!file) return;
						try {
							if (file.size > 250000) throw Error("Limit 250 KB");
							const value = dataset.parse(JSON.parse(await file.text()));
							if (!d || confirm("Replace the current dataset?"))
								change({ ...p, dataset: value });
							fail("");
						} catch (err) {
							fail(String(err).slice(0, 240));
						}
					}}
				/>
			</label>
			{error && <p role="alert">{error}</p>}
			{d && r && (
				<>
					<p>
						{d.motor} / {d.propeller} / {d.voltageV} V ·{" "}
						{d.esc ?? "ESC unspecified"} · {d.source} · {d.conditions}
					</p>
					<p>
						{r.status} · Total propulsion electrical power at hover{" "}
						{fmt(r.watts)} W. Excludes auxiliary loads.
					</p>
					<select
						aria-label="Propulsion series"
						value={field}
						onChange={(e) => select(e.target.value as typeof field)}
					>
						{Object.entries(fields).map(([k, v]) => (
							<option key={k} value={k}>
								{v}
							</option>
						))}
					</select>
					{points.length ? (
						<svg
							viewBox="0 0 560 220"
							width="100%"
							role="img"
							aria-label="Imported test points"
						>
							<path d="M42 30V185H536" fill="none" stroke="currentColor" />
							<text x="16" y="18" fill="currentColor">
								{fields[field]} · 0–{fmt(y)}
							</text>
							{points.map((t) => (
								<circle
									key={t.thrustN}
									r="4"
									cx={42 + (480 * t.thrustN) / x}
									cy={185 - (150 * (t[field] ?? 0)) / y}
									fill="currentColor"
								>
									<title>
										{t.thrustN} N · {fields[field]} {t[field]}
									</title>
								</circle>
							))}
							<text x="210" y="210" fill="currentColor">
								Thrust 0–{fmt(x)} N
							</text>
						</svg>
					) : (
						<p>Series unavailable</p>
					)}
					<button
						type="button"
						onClick={() => change({ ...p, dataset: undefined })}
					>
						Remove dataset
					</button>
				</>
			)}
		</details>
	);
}
