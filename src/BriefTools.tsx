import { useEffect, useState } from "react";
import { parseBrief } from "./brief";
import { metrics } from "./limitRules";
export function BriefTools({
	text,
	edit,
	image,
	attach,
}: {
	text: string;
	edit: (s: string) => void;
	image: string;
	attach: (s: string) => void;
}) {
	const matches = new Map();
	const { requirements, designNotes } = parseBrief(text, matches);
	const [error, report] = useState("");
	const choices = [
		!/fpv|quad|wing|hexa|octo|rover|whoop|helicopter/i.test(text) &&
			"quadcopter",
		!requirements.some((l) => l.metric === "duration") && "flight time",
		!requirements.some((l) => l.metric === "cost") && "budget",
	].filter(Boolean);
	return (
		<div className="briefTools">
			{text.trim() && (
				<>
					{requirements.map((l) => (
						<button
							key={l.metric}
							type="button"
							aria-label={`Remove ${metrics[l.metric][0]}`}
							onClick={() => {
								const match = matches.get(l.metric);
								if (match) {
									const clean = text.replace(/(\d),(?=\d{3}\b)/g, "$1");
									const i = clean.toLowerCase().indexOf(match);
									if (i >= 0)
										edit(
											`${clean.slice(0, i).replace(/(?:fly|flight time|budget(?: of)?|under|about)?\s*~?\s*$/i, "")} ${clean.slice(i + match.length)}`.trim(),
										);
								}
							}}
						>
							{metrics[l.metric][0]} {l.op === "lte" ? "≤" : "≥"} {l.value}{" "}
							{metrics[l.metric][1]} &times;
						</button>
					))}
					{choices.map((x) => (
						<button
							key={String(x)}
							type="button"
							onClick={() => {
								edit(`${text}, ${x} `.slice(0, 2000));
								document
									.querySelector<HTMLTextAreaElement>("#home textarea")
									?.focus();
							}}
						>
							+ {x}
						</button>
					))}
				</>
			)}
			<label>
				Reference image
				<input
					type="file"
					accept="image/png,image/jpeg,image/webp"
					onChange={(e) => {
						const f = e.target.files?.[0];
						e.target.value = "";
						if (!f) return;
						if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 5000000)
							return report("Select a PNG, JPEG or WebP under 5 MB.");
						const url = URL.createObjectURL(f);
						const img = new Image();
						img.onload = () => {
							report("");
							attach(url);
						};
						img.onerror = () => {
							URL.revokeObjectURL(url);
							report("Image unavailable. Try another file.");
						};
						img.src = url;
					}}
				/>
			</label>
			{image && (
				<button type="button" onClick={() => attach("")}>
					Remove image
				</button>
			)}
			{error && <span role="alert">{error}</span>}
			{designNotes.length > 0 && (
				<small>{designNotes.length} design notes</small>
			)}
		</div>
	);
}
export function useReference() {
	const [image, attach] = useState("");
	useEffect(
		() => () => {
			if (image) URL.revokeObjectURL(image);
		},
		[image],
	);
	return { image, attach };
}
