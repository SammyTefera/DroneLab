import { Box, Play } from "lucide-react";
import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { family } from "./directory";
import { link } from "./Inventory";
import { fmt, type Project, stockKit } from "./model";
import { exampleProject, examples, massReference } from "./release";
import { summary } from "./report";
import { Drawing } from "./Studies";
import "./launch.css";

const Orbit = lazy(() => import("./Orbit"));
export function Launch({ submit }: { submit: (s: string) => void }) {
	const dialog = useRef<HTMLDialogElement>(null);
	const [mode, set] = useState(""),
		[idx, choose] = useState(0),
		[failed, fail] = useState(false);
	const prompt = examples[idx][1];
	const sample = useMemo(
		() => (mode === "example" ? exampleProject(prompt) : null),
		[mode, prompt],
	);
	function open(name: string) {
		set(name);
		dialog.current?.showModal();
	}
	return (
		<>
			<div className="launchButtons">
				<button type="button" onClick={() => open("example")}>
					<Box />
					Try an example build
				</button>
				<button type="button" onClick={() => open("film")}>
					<Play />
					Watch demo
				</button>
			</div>
			<dialog
				ref={dialog}
				className="launchDialog"
				onClose={() => set("")}
				aria-labelledby="launchTitle"
			>
				<div className="launchBar">
					<strong id="launchTitle">
						{sample ? "Explore a build" : "DRONELAB / Studio tour"}
					</strong>
					<button type="button" onClick={() => dialog.current?.close()}>
						Close
					</button>
				</div>
				{sample && (
					<>
						<div className="launchButtons">
							{examples.map(([name], i) => (
								<button
									type="button"
									key={name}
									aria-pressed={idx === i}
									onClick={() => choose(i)}
								>
									{name}
								</button>
							))}
						</div>
						<div className="launchCanvas">
							{failed ? (
								<Drawing p={sample} />
							) : (
								<Suspense fallback="Loading assembly">
									<Orbit
										key={idx}
										preview
										parts={sample.parts}
										platform={family(sample)}
										select={() => {}}
										active=""
										fallback={() => fail(true)}
										zoom={122}
									/>
								</Suspense>
							)}
						</div>
						<p>
							{prompt} · Conceptual layout{!failed && " · Drag to rotate"}
						</p>
						<button
							type="button"
							className="reviewSample"
							onClick={() => {
								dialog.current?.close();
								submit(prompt);
							}}
						>
							Review parts and create build →
						</button>
					</>
				)}
				{mode === "film" && (
					<>
						<video
							aria-label="Silent walkthrough of a freestyle quad build"
							autoPlay
							controls
							muted
							playsInline
							src="./studio-tour.mp4"
						/>
						<p>
							From a design brief to parts, assembly, wiring, performance and a
							printable report. Silent walkthrough.
						</p>
					</>
				)}
			</dialog>
		</>
	);
}
export function Evidence({ p }: { p: Project }) {
	const check = massReference(p);
	const links = new Map(p.parts.map((v) => [v.name, link(v)]));
	return (
		<details className="evidence">
			<summary>Data &amp; assumptions</summary>
			<p>
				{stockKit(p)?.notes ||
					"Totals use installed component data. Unresolved measurements are omitted. Layouts use simplified envelopes."}
			</p>
			<p>
				Price subtotals cover priced items only. Verify listings, revisions and
				physical clearances before purchase. Motor prices use the listed series
				price and can vary by KV.
			</p>
			{check && (
				<p>
					<a href={check.url} target="_blank" rel="noreferrer">
						iFlight XL5 V1.1 specifications
					</a>{" "}
					list approximately {check.reference} g with a 6S 1400 mAh pack. This
					configuration estimates {fmt(check.mass)} g ({fmt(check.delta)} g
					difference). Both figures use manufacturer information. This
					comparison is not an independent measurement.
				</p>
			)}
			<p>
				Hover assumes equal rotor loading. Ideal induced power excludes losses.
				Battery runtime requires electrical demand and usable energy.
			</p>
			{[...links].map(
				([name, url]) =>
					url && (
						<div key={name}>
							<a href={url} target="_blank" rel="noreferrer">
								{name} ↗
							</a>
						</div>
					),
			)}
		</details>
	);
}
export function Pocket({ p }: { p: Project }) {
	return (
		<div className="pocket">
			<Drawing p={p} />
			<div>
				<strong>{p.name}</strong>
				<br />
				{family(p)} · {p.parts.length} parts
				<br />
				{summary(p)}
			</div>
		</div>
	);
}
