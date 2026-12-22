import { useState } from "react";
import { validate } from "./checks";
import type { Part, Project } from "./model";
import { PinReference } from "./PinReference";
import { paths } from "./wires";

type ToolsProps = {
	p: Project;
	mode: string;
	width: number;
	resize: (n: number) => void;
	setMode: (s: string) => void;
	nav: (s: string) => void;
	show: (s: string) => void;
	pages: string[];
};
export function ToolsMenu({
	mode,
	width,
	resize,
	setMode,
	nav,
	show,
	pages,
}: ToolsProps) {
	const [q, search] = useState("");
	const commands = [
		...pages,
		"Build requirements",
		"Revisions",
		"Add component",
		"Fullscreen",
	].filter((s) => s.toLowerCase().includes(q.toLowerCase()));
	async function run(name: string) {
		if (name === "Fullscreen") {
			try {
				if (document.fullscreenElement) await document.exitFullscreen();
				else await document.documentElement.requestFullscreen();
				show("");
			} catch {
				alert("Fullscreen unavailable in this browser.");
			}
		} else if (pages.includes(name)) nav(name);
		else show(name);
	}
	return (
		<div className="study">
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (commands.length) run(commands[0]);
				}}
			>
				<input
					type="search"
					aria-label="Find command"
					ref={(el) => {
						if (el && document.activeElement?.tagName !== "INPUT") el.focus();
					}}
					value={q}
					onChange={(e) => search(e.target.value)}
					placeholder="Find a tool or view"
				/>
				<div className="commands">
					{commands.map((s) => (
						<button key={s} type="button" onClick={() => run(s)}>
							{s === "Fullscreen" && document.fullscreenElement
								? "Exit fullscreen"
								: s}
						</button>
					))}
				</div>
				{!commands.length && <p>No matching tools</p>}
			</form>
			<p>Ctrl / ⌘ K opens tools. Ctrl / ⌘ B toggles assembly.</p>
			<label>
				Workspace mode
				<select
					value={mode}
					onChange={(e) => {
						localStorage.studioMode = e.target.value;
						setMode(e.target.value);
					}}
				>
					<option value="guided">Beginner</option>
					<option value="engineering">Engineering</option>
				</select>
			</label>
			<p>
				{mode === "guided"
					? "Select a component for review guidance and next steps."
					: "Detailed component checks and interfaces appear in the inspector."}
			</p>
			<label>
				Desktop panel width · {width} px
				<input
					type="range"
					min="260"
					max="460"
					value={width}
					onChange={(e) => {
						resize(e.target.valueAsNumber);
						localStorage.studioWidth = e.target.value;
					}}
				/>
			</label>
		</div>
	);
}
export function InspectorHelp({
	p,
	v,
	mode,
}: {
	p: Project;
	v: Part;
	mode: string;
}) {
	const checks = validate(p).filter(
		(x) => x.ids.includes(v.id) && x.status !== "Pass",
	);
	const connections = paths(p).links.filter(
		(x) => x.from.id === v.id || x.to.id === v.id,
	);

	return (
		<div className="guide">
			{mode === "guided" ? (
				<p>
					{checks.find(
						(x) => x.severity === "error" || x.severity === "warning",
					)?.message ??
						(checks.length
							? "Review missing specifications before ordering."
							: "Review fit and power before ordering.")}
				</p>
			) : (
				<>
					<p>
						{connections.length} links · {checks.length} review items
					</p>
					{connections.map((x) => (
						<p key={x.id}>
							{x.from.name} → {x.to.name} · {x.label}
						</p>
					))}
					<details>
						<summary>Component checks</summary>
						{checks.map((x) => (
							<p key={JSON.stringify(x)}>
								{x.severity} · {x.message}
							</p>
						))}
					</details>
				</>
			)}
			<PinReference v={v} />
		</div>
	);
}
