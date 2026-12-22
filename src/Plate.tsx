import { useRef } from "react";
import { family } from "./directory";
import { type Project, stockKit } from "./model";
import { download } from "./report";
import { Drawing } from "./Studies";
export function Plate({ p }: { p: Project }) {
	const ref = useRef<SVGSVGElement>(null);
	const kit = stockKit(p);
	const motors = p.parts.filter((v) => v.kind === "Motor");
	return (
		<div className="drawingSheet">
			<svg
				ref={ref}
				viewBox="0 0 860 580"
				xmlns="http://www.w3.org/2000/svg"
				role="img"
				aria-label="Assembly plan and title block"
				fontFamily="Arial, sans-serif"
				color="#20272d"
				fill="#20272d"
				fontSize="15"
			>
				<rect width="860" height="580" fill="#fafafa" />
				<path
					d="M20 20H840V560H20Z M20 458H840 M568 20V458 M568 110H840 M568 340H840 M560 458V560 M708 458V560"
					fill="none"
					stroke="#48535a"
				/>
				<svg x="35" y="38" width="515" height="398">
					<title>Aircraft plan</title>
					<Drawing p={p} />
				</svg>
				<text x="588" y="56" fontWeight="700">
					ASSEMBLY PLAN
				</text>
				<text x="588" y="84">
					Top view · XY positions
				</text>
				<text x="588" y="146">
					{family(p)}
				</text>
				<text x="588" y="176">
					{p.parts.length} installed parts
				</text>
				<text x="588" y="210">
					{motors.length > 8 ? "Motor centers 1-8 (mm)" : "Motor centers (mm)"}
				</text>
				{motors.slice(0, 8).map((m, i) => (
					<text
						key={m.id}
						x={588 + Math.floor(i / 4) * 122}
						y={234 + 24 * (i % 4)}
						fontSize="12"
					>
						{i + 1} / {+m.x.toFixed(1)}, {+m.y.toFixed(1)}
					</text>
				))}
				<text x="588" y="371">
					Illustrative envelopes
				</text>
				<text x="588" y="399">
					No manufacturing dimensions
				</text>
				{kit && (
					<text x="588" y="428">
						Nominal span {kit.span} mm
					</text>
				)}
				<text x="40" y="489" fontSize="12">
					DRONELAB / PRELIMINARY DESIGN
				</text>
				<text x="40" y="533" fontWeight="700" fontSize="21">
					{p.name.slice(0, 29)}
				</text>
				<text x="580" y="489" fontSize="12">
					DRAWING
				</text>
				<text x="580" y="531">
					DL–A01
				</text>
				<text x="725" y="489" fontSize="12">
					SCALE / SHEET
				</text>
				<text x="725" y="531">
					NTS / 1 of 1
				</text>
			</svg>
			<button
				type="button"
				onClick={() => {
					if (ref.current)
						download(
							"assembly-plan.svg",
							new XMLSerializer().serializeToString(ref.current),
							"image/svg+xml",
						);
				}}
			>
				Download assembly drawing
			</button>
		</div>
	);
}
