import { errors, fmt, type Project, readCSV } from "./model";
export function Tests({
	p,
	change,
}: {
	p: Project;
	change: (next: Project) => void;
}) {
	const data = p.data;
	const stats = data && errors(data.rows);
	const peak = data ? Math.max(1, ...data.rows.flat()) : 1;
	return (
		<>
			<h3>Power validation</h3>
			<p>
				Import up to 500 pairs of nonnegative decimal watts. Use the exact
				header below. Pairs stay with this project when the assembly changes.
			</p>
			<pre>predicted_W,measured_W{"\n"}100,95</pre>
			<input
				aria-label="Power CSV"
				type="file"
				accept=".csv"
				onChange={async (e) => {
					const file = e.target.files?.[0];
					if (!file) return;
					try {
						if (file.size > 50000) throw Error();
						change({
							...p,
							data: { label: "Imported CSV", rows: readCSV(await file.text()) },
						});
					} catch {
						alert("Check the header, units, numeric rows and 50 KB limit.");
					}
				}}
			/>
			<button
				type="button"
				className="outline"
				onClick={() =>
					change({
						...p,
						data: {
							label: "Synthetic example",
							rows: [
								[12, 15],
								[60, 58],
								[110, 100],
								[150, 157],
								[202, 212],
								[310, 292],
							],
						},
					})
				}
			>
				Load synthetic example
			</button>
			{data && stats && (
				<>
					<h4>
						{data.label} · {data.rows.length} samples
					</h4>
					<p>
						MAE {fmt(stats.mae)} W · RMSE {fmt(stats.rmse)} W · Max absolute
						error {fmt(stats.max)} W
					</p>
					<p>
						<b style={{ color: "#4285ff" }}>Predicted</b> /{" "}
						<b style={{ color: "#159874" }}>Measured</b> · sample order →
					</p>
					<svg viewBox="0 0 500 180" width="100%">
						<title>Power from zero to {peak} watts</title>
						{["#4285ff", "#159874"].map((color, j) => (
							<polyline
								key={color}
								fill="none"
								stroke={color}
								strokeWidth="3"
								strokeLinecap="round"
								points={data.rows
									.map((row, i) =>
										[
											5 + (490 * i) / Math.max(1, data.rows.length - 1),
											175 - (row[j] / peak) * 170,
										].join(","),
									)
									.join(" ")}
							/>
						))}
					</svg>
					<table>
						<thead>
							<tr>
								<th>Predicted W</th>
								<th>Measured W</th>
								<th>Measured minus predicted W</th>
								<th>Absolute error %</th>
							</tr>
						</thead>
						<tbody>
							{data.rows.map(([v, m], i) => (
								<tr key={JSON.stringify([v, m, i])}>
									<td>{v}</td>
									<td>{m}</td>
									<td>{fmt(stats.diff[i])}</td>
									<td>{fmt(m ? Math.abs((100 * stats.diff[i]) / m) : null)}</td>
								</tr>
							))}
						</tbody>
					</table>
				</>
			)}
		</>
	);
}
