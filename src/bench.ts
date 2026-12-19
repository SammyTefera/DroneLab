import type { Dataset } from "./dataset.ts";
import type { Project } from "./model.ts";
import { flight, interpolate, units } from "./physics.ts";
export function empirical(p: Project, d: Dataset) {
	const f = flight(p);
	const props = p.parts.filter((v) => v.kind === "Propeller"),
		motors = p.parts.filter((v) => v.kind === "Motor"),
		packs = p.parts.filter((v) => v.kind === "Battery");
	const escs = p.parts.filter((v) => v.role === "ESC");
	const matched =
		props.length === p.n &&
		motors.length === p.n &&
		motors.every((v) => v.name === d.motor) &&
		props.every((v) => v.name === d.propeller) &&
		packs.length === 1 &&
		packs[0].volts === d.voltageV &&
		(!d.esc || (escs.length > 0 && escs.every((v) => v.name === d.esc)));
	if (!matched || !f.hover || !f.area)
		return {
			status: !matched
				? "Model or voltage mismatch"
				: "Missing hover inputs or unsupported geometry",
			watts: null,
		};
	const result = interpolate(
		d.points.map((t) => [t.thrustN, t.electricalPowerW]),
		f.hover,
	);
	return {
		status: result.status,
		watts: result.value === null ? null : p.n * result.value,
	};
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
