import { infer, materialize, propose } from "./design.ts";
import { platforms } from "./directory.ts";
import { analyze, type Project, stockKit } from "./model.ts";
export const examples = [
	["Freestyle", "5 inch FPV quad"],
	["Indoor racing", "An indoor FPV racing drone"],
	["Survey", "A hexacopter for aerial mapping with GPS"],
] as const;
export function exampleProject(prompt: string) {
	const type = infer(prompt),
		n = platforms[type];
	return materialize(propose(prompt, type, n), type, n, prompt);
}
export function massReference(p: Project) {
	const kit = stockKit(p),
		mass = analyze(p).mass;
	if (kit?.id !== "XL5" || mass == null) return null;
	return { mass, reference: 652, delta: mass - 652, url: kit.base };
}
