import type { Dataset } from "./dataset.ts";
import type { Project } from "./model.ts";
import { flight, propulsionAt, units } from "./physics.ts";
export function empirical(p: Project, d: Dataset, extraKg = 0) {
	const f = flight(p, extraKg);
	return propulsionAt(p, d, f.hover, f.area);
}
export function pointValues(t: Dataset["points"][number]) {
	const shaft = t.rpm && t.torqueNm ? t.rpm * units.rpm * t.torqueNm : null;
	return {
		...t,
		efficiency: t.thrustN / t.electricalPowerW,
		shaft,
		motorEfficiency: shaft === null ? null : shaft / t.electricalPowerW,
	};
}
