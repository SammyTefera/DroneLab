import type { Project, Part } from "./model";
export function Airframe({
	p,
	selected,
	pick,
	fit,
}: {
	p: Project;
	selected?: Part;
	pick: (c: Part) => void;
	fit: boolean;
}) {
	function select(item: Part) {
		return {
			role: "button",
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
	const motors = p.parts.filter((c) => c.kind === "Motor"),
		props = p.parts.filter((c) => c.kind === "Propeller");
	const r = Math.max(
		350,
		...[...motors, ...props].map(
			(c) =>
				Math.max(Math.abs(c.x), Math.abs(c.y)) + (c.diameter ?? 60) / 2 + 15,
		),
	);
	const at = (c: Part) => `translate(${c.x} ${-c.y})`;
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
					["blade", "#141a22", "#49535e", "#202630"],
					["blue", "#123da5", "#438bff", "#164bc1"],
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
					<path d="M0 1H4M4 5H7" stroke="#39414a" strokeWidth="3" />
				</pattern>
				<g id="bolt">
					<circle r="5" fill="#0c1118" />
					<circle r="3.6" fill="#acbacb" />
					<path d="M-2 0H2" stroke="#111" />
				</g>
			</defs>
			{props.map((c) => (
				<circle
					key={c.id}
					transform={at(c)}
					r={(c.diameter ?? 0) / 2}
					stroke="#5185e0"
					strokeWidth="1.3"
					strokeDasharray="6 5"
					fill="#4285ff0c"
				/>
			))}
			<g style={{ filter: "drop-shadow(2px 8px 5px #162e5038)" }}>
				{find("Frame") && (
					<g {...select(find("Frame") as Part)}>
						{motors.map((c) => (
							<g
								key={c.id}
								transform={`rotate(${(Math.atan2(-c.y, c.x) * 180) / Math.PI})`}
							>
								{["#10141c", "url(#steel)", "url(#weave)"].map((s, i) => (
									<path
										key={s}
										d={`M0 0H${Math.hypot(c.x, c.y)}`}
										stroke={s}
										strokeWidth={[37, 33, 22][i]}
									/>
								))}
								<path
									d="M88 -16v32m7 -32v32"
									stroke="#438aff"
									strokeWidth="5"
								/>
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
				{find("Battery") && (
					<g {...select(find("Battery") as Part)}>
						<path
							d="M24 83Q87 132 35 47"
							fill="none"
							stroke="#da492f"
							strokeWidth="7"
						/>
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
				{find("Controller") && (
					<g {...select(find("Controller") as Part)}>
						<rect
							x="-36"
							y="-56"
							width="72"
							height="112"
							rx="8"
							fill="url(#blue)"
							stroke="#092e71"
							strokeWidth="4"
						/>
						<path d="M-13 -13L0 -36L13 -13L0 -20Z" fill="white" />
						<text
							y="9"
							fill="white"
							fontSize="10"
							fontWeight="800"
							textAnchor="middle"
						>
							DRONELAB
						</text>
						{[-20, -10, 0, 10, 20].map((x) => (
							<rect
								key={x}
								x={x - 3}
								y="28"
								width="6"
								height="16"
								rx="2"
								fill="#113473"
							/>
						))}
					</g>
				)}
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
						transform={`${at(c)} rotate(${[23, -32, 39, -21][i % 4]}) scale(${(c.diameter ?? 0) / 304.8})`}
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
								<path d="M126 -13L121 10L131 8L136 -12Z" fill="#2e72f4" />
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
			{fit &&
				motors.map((c) => (
					<text
						key={c.id}
						transform={at(c)}
						y="54"
						textAnchor="middle"
						stroke="white"
						strokeWidth="5"
						paintOrder="stroke"
						fontSize="15"
						fill="#1959cd"
					>
						{c.x}, {c.y}
					</text>
				))}
			{selected && (
				<circle
					transform={at(selected)}
					r="44"
					fill="#297aff22"
					stroke="#2563eb"
					strokeWidth="3"
					pointerEvents="none"
				/>
			)}
		</svg>
	);
}
