import { ArrowRight, ExternalLink } from "lucide-react";
import { useState } from "react";
import { type Kit, suggest } from "./kits";
import { buildKit, fmt, make, type Project } from "./model";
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
			<p>{kit.purpose}</p>
			<div className="spec">
				{fmt(kit.total)} g <span>Estimated installed mass</span>
			</div>
			{kit.items.map((item) => {
				const count =
					item.kind === "Motor" || item.kind === "Propeller" ? 4 : 1;
				return (
					<div className="line" key={item.name}>
						<span>{count}×</span>
						<a href={item.url ?? kit.base} target="_blank" rel="noreferrer">
							{item.name} <ExternalLink />
						</a>
						<span>
							{item.mass ? `${fmt(count * item.mass)} g` : "Included"}
						</span>
					</div>
				);
			})}
			<p>{kit.notes}</p>
			<p>{kit.extras}</p>
		</div>
	);
}

import { infer, inventory, materialize, propose } from "./design";
import { platforms, roleOf } from "./directory";
import { vendor } from "./Inventory";

export function Planner({
	idea,
	search,
	create,
}: {
	idea: string;
	search: (text: string) => void;
	create: (project: Project) => void;
}) {
	const [type, setType] = useState(() => infer(idea));
	const [count, setCount] = useState(platforms[type]);
	const [custom, setCustom] = useState("");
	const [rows, setRows] = useState(() => propose(idea, type, count));
	const [extra, addText] = useState("");
	const [reference, selectReference] = useState("");
	const kits = suggest(idea);
	const kit = kits.find((k) => k.id === reference);
	const sum = rows.reduce((a, r) => a + r.count, 0);
	const name = type === "Custom" ? custom.trim() || "Custom" : type;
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
				<p>
					Include the airframe, size, sensors and any part numbers you already
					know.
				</p>
			) : (
				<>
					<p className="brief">{idea}</p>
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
									<option key={t}>{t}</option>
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
						Changing the platform or motor count regenerates this draft. Verify
						fit, budget and electrical ratings separately.
					</p>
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
								Local suggestions based on your description. Requirements are
								placeholders until you choose a model. Planned links are
								unverified.
							</p>
							{rows.map(({ part, count: n }, i) => {
								const role = roleOf(part);
								const options = inventory.filter(
									(v) => roleOf(v) === role && v.origin !== "Synthetic",
								);
								return (
									<div className="stack-line" key={part.id}>
										<label>
											{role} /{" "}
											{part.origin === "Concept" ? "Requirement" : vendor(part)}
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
												<option value={part.id}>{part.name}</option>
												{options
													.filter((v) => v.name !== part.name)
													.map((v) => (
														<option key={v.id} value={v.id}>
															{v.name}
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
									</div>
								);
							})}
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
							{sum > 128 && (
								<p role="alert">Reduce this build to 128 items or fewer.</p>
							)}
						</>
					)}
					<button
						type="button"
						className="primary create-kit"
						disabled={!kit && (!sum || sum > 128)}
						onClick={() =>
							create(
								kit
									? buildKit(kit, idea)
									: materialize(rows, name, count, idea),
							)
						}
					>
						Create this build <ArrowRight />
					</button>
				</>
			)}
		</>
	);
}
