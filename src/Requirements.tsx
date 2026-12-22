import { BayReview } from "./BayReview";
import { roleOf } from "./directory";
import type { StudioProps } from "./Hardware";
import {
	assessment,
	comparisons,
	type Limit,
	meets,
	metrics,
	valueFor,
} from "./limitRules";
import { flight } from "./physics";

export function Requirements({
	p,
	change,
	inspect,
}: StudioProps & { inspect: (id: string) => void }) {
	const limits = p.requirements ?? [];
	return (
		<div className="buildLimits">
			{p.designNotes?.map((note) => (
				<p key={note}>
					<strong>Design note</strong> {note}
				</p>
			))}
			<BayReview p={p} change={change} />
			<p>
				Hardware limits apply per part. Flight and cost limits apply to the
				whole build. Check the actual hardware before purchase. Design targets
				are provisional.
			</p>
			<form
				className="fields"
				onSubmit={(e) => {
					e.preventDefault();
					const form = new FormData(e.currentTarget);
					const limit = {
						metric: form.get("metric") as Limit["metric"],
						op: form.get("op") as Limit["op"],
						value: Number(form.get("value")),
					};
					if (
						!limits.some(
							(l) =>
								l.metric === limit.metric &&
								l.op === limit.op &&
								l.value === limit.value,
						)
					)
						change({ ...p, requirements: [...limits, limit] });
				}}
			>
				<label>
					Metric
					<select name="metric">
						{Object.entries(metrics).map(([id, [name, unit]]) => (
							<option key={id} value={id}>
								{name} ({unit})
							</option>
						))}
					</select>
				</label>
				<label>
					Condition
					<select name="op">
						{Object.entries(comparisons).map(([key, label]) => (
							<option key={key} value={key}>
								{label}
							</option>
						))}
					</select>
				</label>
				<label>
					Threshold
					<input
						name="value"
						type="number"
						required
						min="0"
						max="100000000"
						step="any"
					/>
				</label>
				<button
					type="submit"
					className="primary"
					disabled={limits.length >= 32}
				>
					{limits.length >= 32 ? "Remove a limit first" : "Add limit"}
				</button>
			</form>
			{!limits.length && (
				<p>
					No limits yet. For example, choose Battery capacity, Above, and 5000.
				</p>
			)}
			{limits.map((l, i) => {
				const [title, unit, role] = metrics[l.metric];
				const items = p.parts.filter((v) => roleOf(v) === role);
				const groups = new Map<string, typeof items>();
				for (const v of items) {
					const x = valueFor(v, l.metric);
					if (x == null) continue;
					const result = meets(v, l);
					const label = [
						v.alias || v.name,
						`${x} ${unit}`,
						result === null
							? "Unresolved"
							: result
								? "Meets limit"
								: "Outside limit",
						v.origin === "Concept" ? "Target" : "",
					]
						.filter(Boolean)
						.join(" · ");
					groups.set(label, [...(groups.get(label) ?? []), v]);
				}
				return (
					<section key={l.metric + l.op + l.value}>
						<div className="row">
							<strong>
								{title} · {comparisons[l.op]} {l.value} {unit}
							</strong>
							<button
								type="button"
								onClick={() =>
									change({
										...p,
										requirements: limits.filter((_, j) => j !== i),
									})
								}
							>
								Remove
							</button>
						</div>
						{role === "Build" ? (
							<p>
								{assessment(p, l, flight(p).minutes).meets != null &&
									assessment(p, l, flight(p).minutes).message}
							</p>
						) : (
							!items.length && <p>No {role.toLowerCase()} installed.</p>
						)}
						{Array.from(groups, ([label, parts]) => (
							<button
								key={label}
								type="button"
								onClick={() => inspect(parts[0].id)}
							>
								{parts.length} × {label} · Compare
							</button>
						))}
					</section>
				);
			})}
		</div>
	);
}
