import type { Limit } from "./limitRules.ts";
export function parseBrief(
	text: string,
	matches?: Map<Limit["metric"], string>,
) {
	const requirements: Limit[] = [],
		designNotes: string[] = [];
	function add(
		metric: Limit["metric"],
		value: number,
		op: Limit["op"] = "gte",
	) {
		if (value >= 0 && value <= 1e8) requirements.push({ metric, value, op });
	}
	const q = text.toLowerCase().replace(/(\d),(?=\d{3}\b)/g, "$1");
	const time = q.match(/(\d+(?:\.\d+)?)\s*[- ]?(min(?:ute)?s?|hours?|hrs?)\b/);
	if (time) add("duration", +time[1] * (time[2].startsWith("h") ? 60 : 1));
	const budget =
		q.match(
			/(?:\$|usd\s*|budget(?: of| is| under| around)?[: ]+)\s*(\d+(?:\.\d+)?)(?!\d|\.\d|\s*(?:mah|kv|g|kg|eur|gbp)\b)/,
		) ?? q.match(/(\d+(?:\.\d+)?)\s*(?:usd|dollars?)\b/);
	if (budget) add("cost", +budget[1], "lte");
	else if (/budget|cheap|afford|low.cost|[$]/.test(q))
		designNotes.push("Budget requested. Set a USD ceiling under Build cost.");
	if (!time && /endurance|flight time|long flight/.test(q))
		designNotes.push("Set a minimum flight time in minutes.");
	const range =
		q.match(
			/(?:range(?: of)?|fly|travel)\s*[~: ]*(\d+(?:\.\d+)?)\s*(km|m)\b/,
		) ?? q.match(/(\d+(?:\.\d+)?)\s*(km|m)\s+range/);
	if (range) add("range", +range[1] * (range[2] === "km" ? 1000 : 1));
	if (!range && /long.range|extended range/.test(q))
		designNotes.push("Set a minimum range in metres.");
	const load =
		q.match(
			/(?:payload(?: of)?|carry|lift)\s*[~: ]*(\d+(?:\.\d+)?)\s*(kg|g)\b/,
		) ?? q.match(/(\d+(?:\.\d+)?)\s*(kg|g)\s+payload/);
	if (load) add("payload", +load[1] * (load[2] === "kg" ? 1000 : 1));
	if (/crash|rugged|durab/.test(q))
		designNotes.push("Review crash resistance and protection before buying.");
	if (
		/cinema|gimbal|smooth video/.test(q) &&
		/fpv|freestyle/.test(q) &&
		!/heavy.lift|cinelifter/.test(q)
	)
		designNotes.push(
			"Use the FPV camera. Review a lightweight action camera separately for recording.",
		);
	if (matches) {
		if (time) matches.set("duration", time[0]);
		if (range) matches.set("range", range[0]);
		if (load) matches.set("payload", load[0]);
		if (budget) matches.set("cost", budget[0]);
	}
	return { requirements, designNotes };
}
