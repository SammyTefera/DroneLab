import { ArrowRight, ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";
import { type Kit, suggest } from "./kits";
import { buildKit, make, type Project } from "./model";
import { packaging } from "./mounts";
import { experimental } from "./physics";
import { Choices, Drawing } from "./Studies";
import { labelFor, referenceFor, selection } from "./selection";
import "./planner.css";

export function IdeaBar({
	submit,
	initial = "",
}: {
	submit: (text: string) => void;
	initial?: string;
}) {
	const [text, edit] = useState(initial);
	return (
		<form
			className="idea"
			onSubmit={(e) => {
				e.preventDefault();
				if (text.trim()) submit(text.trim());
			}}
		>
			<input
				aria-label="Drone idea"
				placeholder="Describe your drone idea…"
				value={text}
				onChange={(e) => edit(e.target.value)}
				maxLength={2000}
				required
			/>
			<button type="submit" disabled={!text.trim()}>
				Find parts <ArrowRight />
			</button>
		</form>
	);
}

export function KitList({ kit }: { kit: Kit }) {
	return (
		<div className="kit">
			<a href={kit.base} target="_blank" rel="noreferrer">
				{kit.name} <ExternalLink />
			</a>
			<p>{labelFor(kit.purpose)}</p>
			{kit.items.map((item) => {
				const count =
					item.kind === "Motor" || item.kind === "Propeller" ? 4 : 1;
				return (
					<div className="line" key={item.name}>
						<span>{count}×</span>
						<a href={item.url ?? kit.base} target="_blank" rel="noreferrer">
							{labelFor(item.name)} <ExternalLink />
						</a>
						<span className="selection-spec">{selection(item)}</span>
					</div>
				);
			})}

			<p>{kit.extras}</p>
		</div>
	);
}

import { infer, inventory, materialize, propose } from "./design";
import { platforms, roleOf } from "./directory";
import { vendor } from "./Inventory";

export function Planner({
	savedProjects,
	image,
	idea,
	search,
	create,
}: {
	savedProjects: Record<string, Project>;
	image: string;
	idea: string;
	search: (text: string) => void;
	create: (project: Project) => void;
}) {
	const [type, setType] = useState(() => infer(idea));
	const [count, setCount] = useState(platforms[type]);
	const [custom, setCustom] = useState("");
	const [rows, setRows] = useState(() => propose(idea, type, count));
	const [editList, enableEdit] = useState(false);
	const [extra, addText] = useState("");
	const [reference, selectReference] = useState("");
	const kits = suggest(idea);
	const kit = kits.find((k) => k.id === reference);
	const example = referenceFor(rows);
	const sum = rows.reduce((a, r) => a + r.count, 0);
	const name = type === "Custom" ? custom.trim() || "Custom" : type;
	const draft = useMemo(
		() =>
			kit
				? buildKit(kit, idea)
				: sum && sum <= 128
					? materialize(rows, name, count, idea)
					: null,
		[kit, idea, rows, name, count, sum],
	);
	const bay = draft ? packaging(draft) : null;
	function configure(t: string, n: number) {
		setType(t);
		setCount(n);
		selectReference("");
		setRows(propose(idea, t, n));
	}
	return (
		<>
			<IdeaBar key={idea} initial={idea} submit={search} />
			{!idea ? (
				<p>Describe what you want the drone to do.</p>
			) : (
				<>
					<div className="proposal">
						<p className="brief">{idea}</p>
						{image && draft && (
							<div className="photoCompare">
								<img alt="Reference for comparison" src={image} />
								<Drawing p={draft} />
								<small>Visual reference only, held in this tab.</small>
							</div>
						)}
						{draft && !kit && (
							<Choices
								savedProjects={savedProjects}
								key={draft.parts.map((x) => x.id).join(",")}
								p={draft}
								apply={(next) => {
									const lines: typeof rows = [];
									for (const part of next.parts) {
										const row = lines.find((r) => r.part.name === part.name);
										if (row) row.count++;
										else lines.push({ part, count: 1 });
									}
									setRows(lines);
								}}
							/>
						)}
						{bay && (
							<p role="status">
								{bay.unplaced.size
									? "Unplaced: " +
										draft?.parts
											.filter((v) => bay.unplaced.has(v.id))
											.map((v) => v.name)
											.join(", ")
											.replace(/[.!?]+$/, "") +
										". Review in Build limits."
									: "Proposed layout. Confirm usable space and hardware dimensions in Build limits."}
							</p>
						)}
						<details>
							<summary>Adjust aircraft configuration</summary>
							<div className="config">
								<label>
									Aircraft type
									<select
										aria-label="Aircraft type"
										value={type}
										onChange={(e) =>
											configure(e.target.value, platforms[e.target.value])
										}
									>
										{Object.keys(platforms).map((t) => (
											<option key={t} value={t}>
												{t}
												{experimental(t) ? " - Experimental" : ""}
											</option>
										))}
									</select>
								</label>
								<label>
									Motors
									<select
										aria-label="Motors"
										value={count}
										onChange={(e) => configure(type, Number(e.target.value))}
									>
										{Array.from({ length: 33 }, (_, i) => (
											<option key={String(i)}>{i}</option>
										))}
									</select>
								</label>
							</div>
							{type === "Custom" && (
								<label>
									Custom platform
									<input
										value={custom}
										onChange={(e) => setCustom(e.target.value)}
										maxLength={70}
									/>
								</label>
							)}
							<p>
								Changing the platform or motor count regenerates this draft.
								Verify fit, budget and electrical ratings separately.
							</p>
						</details>
						{kits.length > 0 && (
							<label>
								Build approach
								<select
									value={reference}
									onChange={(e) => selectReference(e.target.value)}
								>
									<option value="">Custom hardware stack</option>
									{kits.map((k) => (
										<option key={k.id} value={k.id}>
											Stock quad / {k.name} / {k.id}
										</option>
									))}
								</select>
							</label>
						)}
						{kit ? (
							<KitList kit={kit} />
						) : (
							<>
								<h3>
									{sum} items / {name}
								</h3>
								<p>
									Check the selected model and wiring before buying.{" "}
									{example && (
										<>
											Design targets based on{" "}
											<a href={example.url} target="_blank" rel="noreferrer">
												{example.name}
											</a>{" "}
											include assumed pack sizing.
										</>
									)}
								</p>
								<button
									type="button"
									className="outline"
									aria-pressed={editList}
									onClick={() => enableEdit(!editList)}
								>
									{editList ? "Done editing" : "Customize parts"}
								</button>
								{rows.map(({ part, count: n }, i) => {
									const role = roleOf(part);
									if (!editList)
										return (
											<div className="suggestedPart" key={part.id}>
												<small>
													{role} /{" "}
													{part.origin === "Concept" ? "Target" : vendor(part)}
												</small>
												<strong>
													{n} &times; {labelFor(part.name)}
												</strong>
												<span>{selection(part, idea)}</span>
											</div>
										);
									const options = inventory.filter(
										(v) => roleOf(v) === role && v.origin !== "Synthetic",
									);
									return (
										<div className="stack-line" key={part.id}>
											<label>
												{role} /{" "}
												{part.origin === "Concept" ? "Target" : vendor(part)}
												<select
													aria-label={`${role} model`}
													value={part.id}
													onChange={(e) => {
														const v = options.find(
															(o) => o.id === e.target.value,
														);
														if (v)
															setRows(
																rows.map((r, j) =>
																	j === i
																		? { ...r, part: { ...v, id: part.id } }
																		: r,
																),
															);
													}}
												>
													<option value={part.id}>{labelFor(part.name)}</option>
													{options
														.filter((v) => v.name !== part.name)
														.map((v) => (
															<option key={v.id} value={v.id}>
																{labelFor(v.name)}
															</option>
														))}
												</select>
											</label>
											<label>
												Qty
												<input
													type="number"
													aria-label={`${role} quantity`}
													min={1}
													max={32}
													value={n}
													onChange={(e) =>
														setRows(
															rows.map((r, j) =>
																j === i
																	? {
																			...r,
																			count: Math.min(
																				32,
																				Math.max(
																					1,
																					Math.floor(Number(e.target.value)),
																				),
																			),
																		}
																	: r,
															),
														)
													}
												/>
											</label>
											<button
												type="button"
												aria-label={`Remove ${part.name}`}
												onClick={() => setRows(rows.filter((_, j) => j !== i))}
											>
												&#215;
											</button>
											<small className="selection-spec">
												{selection(part, idea)}
											</small>
										</div>
									);
								})}
								{editList && (
									<form
										className="row"
										onSubmit={(e) => {
											e.preventDefault();
											if (!extra.trim()) return;
											const v =
												inventory.find(
													(i) =>
														i.name.toLowerCase() === extra.trim().toLowerCase(),
												) ?? make("Load", extra.trim(), { origin: "Concept" });
											setRows([
												...rows,
												{ part: { ...v, id: crypto.randomUUID() }, count: 1 },
											]);
											addText("");
										}}
									>
										<input
											list="models"
											value={extra}
											maxLength={80}
											aria-label="Add requirement"
											placeholder="Add a part or requirement"
											onChange={(e) => addText(e.target.value)}
										/>
										<datalist id="models">
											{inventory.map((v) => (
												<option key={v.id} value={v.name}>
													{roleOf(v)}
												</option>
											))}
										</datalist>
										<button type="submit">+ Add</button>
									</form>
								)}
								{sum > 128 && (
									<p role="alert">Reduce this build to 128 items or fewer.</p>
								)}
							</>
						)}
					</div>
					<button
						type="button"
						className="primary create-kit"
						disabled={!kit && (!sum || sum > 128)}
						onClick={() => {
							if (draft) create(draft);
						}}
					>
						Create this build <ArrowRight />
					</button>
				</>
			)}
		</>
	);
}
