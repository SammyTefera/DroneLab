import { displayScale } from "./bay";
import { family, scheme } from "./directory";
import { analyze, displayParts, type Part, type Project } from "./model";
import { along, mounts } from "./mounts";
export function Airframe({
	p,
	selected,
	hover,
	labels,
	discs,
	pick,
}: {
	p: Project;
	selected?: Part;
	hover: string;
	labels: boolean;
	discs: boolean;
	pick: (c: Part) => void;
}) {
	function select(item: Part) {
		return {
			role: "button",
			className:
				item.id === hover || item.id === selected?.id ? "lit" : undefined,
			tabIndex: 0,
			"aria-label": item.name,
			onClick: () => pick(item),
			onKeyDown: (e: React.KeyboardEvent) => {
				if (e.key === "Enter" || e.key === " ") {
					e.preventDefault();
					pick(item);
				}
			},
		};
	}
	const find = (k: string) => p.parts.find((c) => c.kind === k);
	const shown = displayParts(p.parts);
	const scale = displayScale(p.parts, shown);
	const layout = mounts(shown, family(p), p.connections, scale);
	const bay = layout.bay;
	const cg = analyze({ ...p, parts: shown }).cg;

	const motors = shown.filter((c) => c.kind === "Motor"),
		props = shown.filter((c) => c.kind === "Propeller");
	const r = Math.max(
		350,
		...shown.map(
			(c) =>
				Math.max(Math.abs(c.x), Math.abs(c.y)) + (c.diameter ?? 60) / 2 + 15,
		),
	);
	const helicopter = family(p) === "Helicopter";
	const hybrid = family(p) === "Quadplane VTOL";
	const axial = (i: number) =>
		family(p) === "Fixed wing" ||
		(hybrid && i === 4) ||
		(helicopter && i === 1);
	const at = (c: Part) => {
		const pos = bay.placed.get(c.id) ?? bay.outside.get(c.id) ?? c;
		return `translate(${pos.x} ${-pos.y})`;
	};
	return (
		<svg
			viewBox={[-r, -r, 2 * r, 2 * r].join(" ")}
			width="100%"
			height="100%"
			aria-label="Airframe plan view"
		>
			<defs>
				{[
					["steel", "#111822", "#657180", "#161d26"],
					["blade", "#141a22", "#78828a", "#202630"],
					["blue", "#9c350c", "#ff9045", "#d94809"],
				].map(([id, a, b, c]) => (
					<linearGradient key={id} id={id} x2="30%" y2="100%">
						<stop stopColor={a} />
						<stop offset=".47" stopColor={b} />
						<stop offset="1" stopColor={c} />
					</linearGradient>
				))}
				<pattern
					id="weave"
					width="7"
					height="7"
					patternUnits="userSpaceOnUse"
					patternTransform="rotate(40)"
				>
					<rect width="7" height="7" fill="#202730" />
					<path d="M0 1H4M4 5H7" stroke="#505961" strokeWidth="3" />
				</pattern>
				<g id="bolt">
					<circle r="5" fill="#0c1118" />
					<circle r="3.6" fill="#acbacb" />
					<path d="M-2 0H2" stroke="#111" />
				</g>
			</defs>
			{discs &&
				props.map((c, i) =>
					axial(i) ? null : (
						<circle
							key={c.id}
							transform={at(c)}
							r={(c.diameter ?? 0) / 2}
							stroke="#ffab70"
							strokeWidth="1.3"
							strokeDasharray="6 5"
							fill="#ff8d4110"
						/>
					),
				)}
			<g style={{ filter: "drop-shadow(2px 8px 5px #162e5038)" }}>
				{find("Frame") && (
					<g {...select(find("Frame") as Part)}>
						{scheme(family(p)) === "wing" && (
							<path
								d="M0 -208Q30 -205 32 -83L314 -36V66L29 30L18 168L103 201V242L0 220L-103 242V201L-18 168L-29 30L-314 66V-36L-32 -83Q-30 -205 0 -208Z"
								fill="#9caeb3"
								stroke="#41545a"
								strokeWidth="5"
							/>
						)}
						{helicopter && motors[1] && (
							<g>
								<path
									d={`M0 0L${motors[1].x} ${-motors[1].y}`}
									stroke="url(#steel)"
									strokeWidth="23"
								/>
								<path
									transform={at(motors[1])}
									d="M-64 -38L0 -53L64 -38V-24H-64Z"
									fill="url(#steel)"
								/>
							</g>
						)}
						{scheme(family(p)) === "special" && !helicopter && (
							<rect
								x="-145"
								y="-155"
								width="290"
								height="310"
								rx="40"
								fill="url(#steel)"
							/>
						)}
						{Array.from(layout.arms, ([id, points]) => (
							<g key={id}>
								{["#10141c", "url(#steel)", "url(#weave)"].map((stroke, i) => (
									<polyline
										key={stroke}
										fill="none"
										stroke={stroke}
										strokeWidth={[36, 32, 24][i]}
										strokeLinejoin="round"
										points={points.map((p) => [p.x, -p.y].join(",")).join(" ")}
									/>
								))}
							</g>
						))}
						<path
							d="M-53 -115H53L81 -78L58 -25V25L81 78L50 115H-50L-81 78L-58 25V-25L-81 -78Z"
							fill="url(#weave)"
							stroke="url(#steel)"
							strokeWidth="8"
						/>
						{[-1, 1].map((s) => (
							<g key={s} transform={`scale(${s} 1)`}>
								{[-82, -65, 65, 82].map((y) => (
									<use key={y} href="#bolt" x="59" y={y} />
								))}
								<rect
									x="45"
									y="-48"
									width="7"
									height="96"
									rx="3"
									fill="#070c15"
								/>
							</g>
						))}
					</g>
				)}
				{layout.frame && (
					<g data-harness="" pointerEvents="none">
						{layout.cables.map(({ edge, tracks, phase }) => (
							<g key={edge.id} data-phase={phase || undefined}>
								{tracks.map((track, i) => (
									<polyline
										key={phase ? ["u", "v", "w"][i] : edge.id}
										fill="none"
										stroke={
											phase ? "#cfab87" : edge.signal ? "#66c9eb" : "#e97956"
										}
										strokeWidth={phase ? 3 : 3.5}
										strokeLinejoin="round"
										strokeLinecap="round"
										points={track.map((p) => [p.x, -p.y].join(",")).join(" ")}
									/>
								))}
							</g>
						))}
						{Array.from(
							layout.arms,
							([id, path]) =>
								Math.hypot(path[path.length - 1].x, path[path.length - 1].y) >
									135 && (
									<g key={id}>
										{[0.46, 0.8].map((f) => {
											const clip = along(path, f);
											return (
												<g
													key={f}
													transform={`translate(${clip.x} ${-clip.y}) rotate(${(-clip.angle * 180) / Math.PI})`}
												>
													<rect
														x="-5"
														y="-18"
														width="10"
														height="36"
														rx="3"
														fill="#101318"
													/>
													<rect
														x="-2"
														y="-13"
														width="4"
														height="26"
														rx="1"
														fill="#709c99"
													/>
												</g>
											);
										})}
									</g>
								),
						)}
					</g>
				)}
				{layout.frame &&
					shown.map((v) => {
						const pad = layout.pads.get(v.id);
						return (
							pad && (
								<g
									key={v.id}
									{...select(v)}
									transform={`translate(${pad.x} ${-pad.y}) rotate(${(-pad.angle * 180) / Math.PI})`}
								>
									<rect
										x="-20"
										y="-13"
										width="40"
										height="26"
										rx="4"
										fill="#12181e"
										stroke="#68747c"
										strokeWidth="2"
									/>
									<rect
										x="-17"
										y="-10"
										width="34"
										height="20"
										rx="2"
										fill="#23504e"
									/>
									{[-10, 0, 10].map((x) => (
										<rect
											key={x}
											x={x - 4}
											y="-7"
											width="8"
											height="14"
											rx="1"
											fill="#16181b"
											stroke="#81888b"
										/>
									))}
								</g>
							)
						);
					})}
				{find("Camera") && (
					<g {...select(find("Camera") as Part)}>
						<rect
							x="-34"
							y="-138"
							width="68"
							height="34"
							rx="9"
							fill="url(#steel)"
						/>
						<rect
							x="-21"
							y="-149"
							width="42"
							height="23"
							rx="5"
							fill="#171c24"
							stroke="#586374"
							strokeWidth="4"
						/>
					</g>
				)}
				{find("Battery") && bay.external.has(find("Battery")?.id ?? "") && (
					<g {...select(find("Battery") as Part)}>
						<rect
							x="-41"
							y="-102"
							width="82"
							height="204"
							rx="12"
							fill="url(#blade)"
							stroke="#0e131a"
							strokeWidth="5"
						/>
						{[-76, 76].map((y) => (
							<rect
								key={y}
								x="-45"
								y={y - 11}
								width="90"
								height="22"
								rx="3"
								fill="#111820"
								stroke="#555e66"
							/>
						))}
					</g>
				)}
				{layout.frame && (
					<g data-bay="">
						<rect
							x={-bay.bounds.width / 2}
							y={-bay.bounds.length / 2}
							width={bay.bounds.width}
							height={bay.bounds.length}
							fill="#14191fee"
							stroke="#98a9af"
							strokeWidth="2"
							rx="4"
						/>
						{shown.map((v) => {
							const slot = bay.placed.get(v.id);
							if (!slot) return null;
							return (
								<g key={v.id} transform={at(v)} {...select(v)}>
									<title>{v.name}</title>
									<rect
										x={-slot.width / 2}
										y={-slot.length / 2}
										width={slot.width}
										height={slot.length}
										rx="2"
										fill={
											v.kind === "Controller"
												? "url(#blue)"
												: v.kind === "Battery"
													? "#444a53"
													: "#25514c"
										}
										stroke={slot.estimated ? "#e2c38d" : "#acf4e1"}
										strokeDasharray={slot.estimated ? "3 2" : undefined}
										strokeWidth="1.3"
									/>
									<rect
										x={-slot.width * 0.28}
										y={-slot.length * 0.25}
										width={slot.width * 0.56}
										height={slot.length * 0.5}
										fill="#111923"
										rx="1"
									/>
								</g>
							);
						})}
					</g>
				)}
				{shown
					.filter((v) => bay.outside.has(v.id))
					.map((v) => (
						<g key={v.id} transform={at(v)} {...select(v)}>
							<rect
								x="-10"
								y="-8"
								width="20"
								height="16"
								rx="3"
								fill="#233132"
								stroke="#abd2c6"
								strokeWidth="2"
							/>
							<circle r="4" fill="#8fa6ab" />
						</g>
					))}
				{motors.map((c) => (
					<g key={c.id} transform={at(c)} {...select(c)}>
						{[34, 30, 26, 23].map((r, i) => (
							<circle
								key={r}
								r={r}
								fill={["#101827", "url(#blue)", "#10141b", "url(#steel)"][i]}
							/>
						))}
						{Array.from({ length: 12 }, (_, i) => (
							<rect
								key={String(i * 30)}
								transform={`rotate(${i * 30})`}
								y="13"
								width="5"
								height="9"
								rx="2"
								fill="#111720"
							/>
						))}
					</g>
				))}
				{props.map((c, i) => (
					<g
						key={c.id}
						transform={`${at(c)} rotate(${axial(i) ? 0 : [23, -32, 39, -21][i % 4]}) scale(${(c.diameter ?? (helicopter ? (i === 0 ? 360 : 75) : 170)) / 304.8}) scale(1 ${axial(i) ? 0.35 : 1})`}
						{...select(c)}
					>
						{[0, 180].map((a) => (
							<g key={a} transform={`rotate(${a})`}>
								<path
									d="M0 -9C45 -11 89 -23 147 -10Q155 -9 150 1C114 16 65 24 34 14L0 9Z"
									fill="url(#blade)"
									stroke="#131a22"
									strokeWidth="2"
								/>
								<path d="M126 -13L121 10L131 8L136 -12Z" fill="#ff7025" />
								<path d="M140 -11L136 6" stroke="#c3d5ef" strokeWidth="3" />
							</g>
						))}
						<circle
							r="14"
							fill="url(#steel)"
							stroke="#151c26"
							strokeWidth="3"
						/>
						<use href="#bolt" />
					</g>
				))}
			</g>
			{labels &&
				motors.map((c, i) => (
					<text
						key={c.id}
						transform={at(c)}
						pointerEvents="none"
						y="54"
						textAnchor="middle"
						stroke="white"
						strokeWidth="5"
						paintOrder="stroke"
						fontSize="21"
						fill="#812b08"
					>
						{`M${i + 1}`}
					</text>
				))}
			{selected && (
				<circle
					transform={at(shown.find((v) => v.id === selected.id) ?? selected)}
					r="44"
					fill="#ff973022"
					stroke="#ff862d"
					strokeWidth="3"
					pointerEvents="none"
				/>
			)}
			{shown
				.filter(
					(v) =>
						v.kind !== "Motor" &&
						v.kind !== "Propeller" &&
						!bay.unplaced.has(v.id),
				)
				.map((v) => (
					<g key={v.id} transform={at(v)} pointerEvents="none">
						{v.spec?.width && v.spec.length ? (
							<rect
								x={(-v.spec.width * scale) / 2}
								y={(-v.spec.length * scale) / 2}
								width={v.spec.width * scale}
								height={v.spec.length * scale}
								transform={`rotate(${-(v.rotation?.[2] ?? 0)})`}
								fill="none"
								stroke="white"
								strokeWidth="2"
							/>
						) : null}
						{v.id === selected?.id && (
							<text y={-14} fill="white" fontSize="16">
								{v.alias || v.name}
							</text>
						)}
					</g>
				))}
			{cg && (
				<g pointerEvents="none" transform={`translate(${cg[0]} ${-cg[1]})`}>
					<circle r="11" fill="#161619" stroke="white" strokeWidth="2" />
					<path d="M-11 0H11M0 -11V11" stroke="white" strokeWidth="3" />
					<text x="17" y="5" fill="white" fontSize="16">
						CG
					</text>
				</g>
			)}
		</svg>
	);
}
