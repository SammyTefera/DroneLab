import { Box, Cable, Layers, Tags } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Illustrative body only. The plan view remains the dimensional reference.
import { gsap } from "./animation";
import { roleOf, scheme } from "./directory";
import { displayParts, type Part } from "./model";
import { Connection, type Edge } from "./Wiring";
import { nameOf, paths } from "./wires";

function assembly(parts: Part[], platform: string) {
	const shape = scheme(platform);
	const wing = shape === "wing";
	const body = new T.Group();
	const graphite = 0x252932,
		silver = 0xadb6bb,
		rubber = 0x101318,
		paint = 0xe5e6dd,
		trim = 0x68b9aa;
	const motors = parts.filter((p) => p.kind === "Motor");
	let slot = 0;
	for (const part of parts) {
		const group = new T.Group();
		group.userData.id = part.id;
		body.add(group);
		function mesh(
			geometry: T.BufferGeometry,
			color: number,
			x: number,
			y: number,
			z: number,
		) {
			const material = new T.MeshStandardMaterial({
				color,
				roughness: 0.49,
				metalness: color === silver ? 0.65 : 0.14,
			});
			const item = new T.Mesh(geometry, material);
			item.position.set(x, y, z);
			group.add(item);
			return item;
		}
		function box(
			w: number,
			h: number,
			d: number,
			x: number,
			y: number,
			z: number,
			color: number,
			r = 2,
		) {
			return mesh(new RoundedBoxGeometry(w, h, d, 2, r), color, x, y, z);
		}
		function cylinder(
			r: number,
			h: number,
			x: number,
			y: number,
			z: number,
			color: number,
		) {
			return mesh(new T.CylinderGeometry(r, r, h, 32), color, x, y, z);
		}
		const gold = 0xdba958,
			board = 0x20534c;
		const role = roleOf(part);
		const index = parts.filter((v) => roleOf(v) === role).indexOf(part);
		function pcb(w: number, d: number) {
			box(w, 2, d, 0, 0, 0, board);
			for (const side of [-1, 1]) {
				for (let i = -2; i <= 2; i++)
					cylinder(1.4, 1, side * (w / 2 - 2), 1, (i * d) / 6, gold);
				box(6, 5, 4, 0, 3, side * (d / 2 - 2), paint);
			}
			box(w * 0.42, 3, d * 0.35, 0, 2, 0, rubber).rotation.y = 0.4;
			for (let i = -1; i <= 1; i++) box(2, 1, 3, i * 4, 2, d * 0.3, silver);
		}
		switch (part.kind) {
			case "Frame":
				if (wing) {
					if (platform === "Flying wing" || platform === "Tailsitter") {
						for (const side of [-1, 1]) {
							box(330, 19, 142, side * 132, 0, 25, paint, 8).rotation.y =
								-side * 0.52;
							box(10, 68, 104, side * 269, 20, 104, graphite);
						}
						break;
					}
					if (platform === "Glider") box(850, 11, 74, 0, 0, -10, paint, 5);
					if (platform === "Quadplane VTOL")
						for (const m of motors.slice(0, 4))
							box(12, 16, Math.abs(m.y) * 2, m.x, 0, 0, graphite);
					if (platform === "Tiltrotor")
						for (const m of motors)
							cylinder(27, 62, m.x, 0, -m.y, silver).rotation.x = 1.57;

					for (const side of [-1, 1]) {
						box(303, 15, 117, side * 148, 3, -10, paint, 7).rotation.y =
							-side * 0.2;
						box(22, 18, 116, side * 292, 5, 19, trim, 7).rotation.y =
							-side * 0.2;
					}
					box(54, 46, 395, 0, 3, 27, paint, 18);
					box(186, 12, 61, 0, 8, 189, graphite, 6);
					box(10, 74, 65, 0, 44, 188, trim, 5);
					break;
				}
				if (!motors.length && !wing && shape === "rotor") {
					for (const sign of [-1, 1])
						box(360, 10, 18, 0, 0, 0, graphite).rotation.y = sign * 0.785;
				}
				if (platform === "Airship") {
					mesh(new T.SphereGeometry(123, 40, 24), paint, 0, 150, 0).scale.z =
						2.2;
					box(48, 47, 148, 0, 0, 0, silver, 14);
					break;
				}
				if (/Helicopter|Single rotor/.test(platform)) {
					mesh(new T.SphereGeometry(68), paint, 0, 0, 0).scale.z = 1.6;
					box(13, 16, 255, 0, 0, 142, graphite);
					box(7, 96, 48, 0, 24, 250, trim);
					cylinder(9, 96, 0, 59, 0, silver);
					break;
				}
				if (platform === "Ground rover") {
					box(205, 62, 300, 0, 0, 0, paint, 14);
					for (const m of motors) {
						cylinder(53, 46, m.x, -24, -m.y, rubber).rotation.z = 1.57;
						cylinder(31, 48, m.x, -24, -m.y, silver).rotation.z = 1.57;
					}
					break;
				}
				if (platform === "Underwater ROV") {
					for (const side of [-1, 1]) {
						cylinder(34, 298, side * 84, 0, 0, paint).rotation.x = 1.57;
						for (const end of [-1, 1])
							box(232, 14, 18, 0, side * 42, end * 109, trim);
					}
					break;
				}
				if (shape === "special") {
					box(224, 74, 302, 0, 0, 0, graphite, 20);
					for (const side of [-1, 1])
						box(46, 54, 325, side * 115, 2, 0, paint, 18);
					break;
				}
				for (const m of motors) {
					if (
						platform === "Cinewhoop" ||
						/whoop|air65|air75|meteor|DJI Neo/i.test(part.name)
					) {
						const radius =
							(parts.find((v) => v.kind === "Propeller")?.diameter || 110) / 2 +
							6;
						mesh(
							new T.CylinderGeometry(radius, radius, 28, 56, 1, true),
							paint,
							m.x,
							45,
							-m.y,
						).material.side = T.DoubleSide;
					}
					const length = Math.hypot(m.x, m.y);
					const angle = Math.atan2(m.y, m.x);
					box(length, 20, 28, m.x / 2, 0, -m.y / 2, graphite, 6).rotation.y =
						angle;
					box(
						length * 0.8,
						3,
						18,
						m.x * 0.55,
						10,
						-m.y * 0.55,
						silver,
					).rotation.y = angle;
					box(11, 23, 30, m.x * 0.77, 0, -m.y * 0.77, trim).rotation.y = angle;
					cylinder(24, 14, m.x, 0, -m.y, graphite);
					cylinder(9, 28, m.x, -20, -m.y, rubber);
				}
				if (platform === "FPV quad") {
					for (const i of [-1, 1]) box(72, 5, 174, 0, i * 17, 0, graphite);
					break;
				}
				box(112, 36, 160, 0, -4, 0, graphite, 14);
				box(119, 18, 149, 0, 16, 0, paint, 9);
				for (const side of [-1, 1]) {
					box(10, 12, 173, side * 65, -74, 0, graphite, 5);
					for (const end of [-1, 1]) {
						box(10, 62, 14, side * 55, -46, end * 52, silver).rotation.z =
							side * 0.36;
						cylinder(4, 3, side * 48, 26, end * 59, rubber);
					}
					for (let j = 0; j < 9; j++)
						box(3, 8, 3, side * 56, -5, j * 7, rubber);
				}
				break;
			case "Battery":
				group.position.y = index * 46;
				if (part.ah)
					group.scale.setScalar(
						Math.min(1.4, Math.max(0.42, Math.cbrt(part.ah / 4))),
					);
				box(16, 10, 11, 0, 40, -79, 0xf4b733);
				for (const x of [-4, 4])
					cylinder(2, 6, x, 40, -86, gold).rotation.x = 1.57;
				box(82, 36, 149, 0, 40, 0, graphite, 8);
				for (const z of [-50, 50]) box(85, 40, 18, 0, 40, z, rubber, 5);
				for (let i = 0; i < 4; i++) box(6, 2, 3, i * 10 - 15, 59, 66, trim);
				break;
			case "Controller":
				group.position.y = 68 + index * 22;
				if (part.name.startsWith("Air Brushless FC 5IN1")) {
					box(27, 1.6, 27, 0, 0, 0, rubber).rotation.y = Math.PI / 4;
					for (const side of [-1, 1]) {
						for (const direction of [-1, 1]) {
							for (let j = 0; j < 3; j++)
								box(
									2.5,
									1,
									2,
									side * (14 - j * 2),
									-1,
									direction * (2 + j * 2),
									gold,
								).rotation.y = side * direction * 0.785;
							box(5, 2, 5, side * 6, 1, direction * 4, graphite);
						}
						for (const [x, z] of [
							[0, 17],
							[17, 0],
						])
							mesh(
								new T.TorusGeometry(2, 1, 8, 20),
								graphite,
								x * side,
								0,
								z * side,
							).rotation.x = 1.57;
					}
					box(6, 2, 6, 0, 2, 0, graphite);
					box(5, 3, 3, -5, 2, -7, paint).rotation.y = 0.785;
					for (let j = 0; j < 2; j++)
						cylinder(0.85, 1, 7 - j * 1.6, 1, 9 + j * 1.6, gold);
					break;
				}
				if (!/^Pixhawk 6C (Plastic|Aluminum)$/.test(part.name)) {
					pcb(38, 38);
					break;
				}
				box(44, 12.4, 84.8, 0, 0, 0, graphite, 2);
				for (let i = 0; i < 16; i++) {
					const col = i < 12 ? (i % 3) - 1 : ((i % 2) - 0.5) * 1.5;
					const row = i < 12 ? Math.floor(i / 3) : 4 + Math.floor((i - 12) / 2);
					box(i >= 12 ? 15 : 10, 2, 5, -col * 13, 6, row * 7, paint);
					box(i >= 12 ? 13 : 8, 2, 3, -col * 13, 6.5, row * 7, rubber);
				}
				box(21, 1, 3, 0, 6, -24, trim);
				break;

			case "Camera":
				group.position.x = index * 65;
				if (/nano|micro|c03/i.test(part.name)) {
					group.scale.setScalar(0.55);
					group.position.z = -45;
				}
				if (/gimbal/i.test(part.name))
					for (const x of [-34, 34]) box(6, 58, 9, x, -5, -86, silver);
				box(60, 54, 49, 0, -27, -87, graphite, 10);
				for (const [r, z, color] of [
					[23, -113, rubber],
					[20, -119, silver],
					[18, -122, rubber],
					[14, -125, 0x244654],
				]) {
					cylinder(r, 6, 0, -26, z, color).rotation.x = Math.PI / 2;
				}
				break;
			case "Motor": {
				group.position.set(part.x, part.z, -part.y);
				if (wing && platform !== "Quadplane VTOL")
					group.rotation.x = -Math.PI / 2;
				if (/coreless|brushed/i.test(part.name)) {
					cylinder(10, 42, 0, 24, 0, silver);
					cylinder(3, 12, 0, 47, 0, graphite);
					break;
				}
				const size =
					Number(
						part.name.match(/(?:^|[^0-9])([0-9]{2})[0-9]{2}(?![0-9]|KV)/i)?.[1],
					) || 22;
				group.scale.x = group.scale.z = Math.min(
					1.6,
					Math.max(0.42, size / 22),
				);
				for (let i = 0; i < 9; i++)
					cylinder(
						3,
						21,
						Math.cos(i * 0.698) * 19,
						22,
						Math.sin(i * 0.698) * 19,
						0xbc713c,
					);
				cylinder(21, 29, 0, 22, 0, graphite);
				for (const y of [12, 32]) cylinder(22, 3, 0, y, 0, silver);
				cylinder(18, 5, 0, 37, 0, trim);
				cylinder(8, 15, 0, 44, 0, graphite);
				break;
			}
			case "Propeller": {
				const radius = (part.diameter ?? 170) / 2;
				if (!radius) break;
				group.position.set(part.x, 48 + part.z, -part.y);
				if (wing && platform !== "Quadplane VTOL") {
					group.position.set(part.x, 0, -part.y - 48);
					group.rotation.x = -Math.PI / 2;
				}
				group.rotation.y = part.x * part.y > 0 ? 0.47 : -0.38;
				const blade = new T.Shape();
				blade.moveTo(-1, -5);
				blade.bezierCurveTo(radius * 0.45, -14, radius * 0.8, -12, radius, -3);
				blade.quadraticCurveTo(radius, 14, 0, 6);
				const blades =
					Number(
						part.name
							.match(/([2-6])[- ]?blade|[xX]([2-6])$/i)
							?.slice(1)
							.find(Boolean),
					) || (/tri.blade/i.test(part.name) ? 3 : 2);
				for (let i = 0; i < blades; i++) {
					const turn = (i * 2 * Math.PI) / blades;
					const geometry = new T.ExtrudeGeometry(blade, {
						depth: 2,
						bevelSize: 0.6,
						bevelThickness: 0.6,
						bevelSegments: 2,
					});
					geometry.rotateX(-Math.PI / 2);
					geometry.rotateY(turn);
					mesh(geometry, graphite, 0, 0, 0);
					box(
						6,
						3.6,
						11,
						Math.cos(turn) * radius * 0.87,
						1,
						-Math.sin(turn) * radius * 0.87,
						trim,
					).rotation.y = turn;
				}
				cylinder(10, 8, 0, 2, 0, rubber);
				cylinder(5, 4, 0, 7, 0, silver);
				break;
			}
			case "Load": {
				const m = role === "ESC" ? motors[index] : null;
				if (m) {
					group.position.set(m.x * 0.65, 16 + m.z, -m.y * 0.65);
					group.rotation.y = Math.atan2(m.y, m.x);
				} else {
					group.position.set(
						((slot % 3) - 1) * 37,
						29 + Math.floor(slot / 9) * 34,
						Math.floor((slot % 9) / 3) * 46 - 46,
					);
					slot++;
				}
				switch (role) {
					case "ESC":
						pcb(/4.in.1/i.test(part.name) ? 44 : 32, 19);
						for (const x of [-8, 0, 8]) box(6, 3, 10, x, 5, 0, graphite);
						break;
					case "Navigation":
						cylinder(19, 8, 0, 0, 0, graphite);
						cylinder(18, 6, 0, 6, 0, paint);
						box(3, 1, 9, 0, 9, -5, trim);
						break;
					case "Antenna":
						cylinder(2, 73, 0, 31, 0, rubber);
						cylinder(9, 11, 0, 69, 0, paint);
						cylinder(4, 9, 0, 0, 0, gold);
						break;
					case "Actuator":
						box(20, 25, 15, 0, 0, 0, graphite);
						cylinder(5, 6, 0, 14, 0, silver);
						box(29, 3, 5, 0, 18, 0, paint);
						break;
					case "Mechanical":
					case "Propulsion hardware":
						mesh(
							new T.TorusGeometry(12, 4, 12, 32),
							silver,
							0,
							0,
							0,
						).rotation.x = 1.57;
						break;
					case "Harness":
					case "Interface":
						for (let i = -2; i <= 2; i++)
							box(1, 1, 44, i * 2, 0, 0, i === 2 ? 0xcd4840 : graphite);
						for (const z of [-22, 22]) box(14, 6, 7, 0, 0, z, paint);
						break;
					case "Ground equipment":
					case "Charger":
						box(53, 20, 36, 0, 0, 0, rubber, 5);
						box(31, 2, 19, 0, 10, 0, board);
						for (const i of [-1, 1]) cylinder(4, 6, i * 19, 12, 0, silver);
						break;
					case "Power module":
					case "Distributor":
						pcb(28, 30);
						for (const z of [-20, 20]) box(15, 9, 10, 0, 3, z, 0xf7b62b);
						break;
					case "Lighting":
						pcb(14, 38);
						for (let i = -2; i <= 2; i++) box(7, 4, 5, 0, 4, i * 7, 0xffefa8);
						break;
					case "Sensor":
						pcb(27, 19);
						for (const x of [-7, 7]) {
							cylinder(6, 9, x, 7, 0, silver);
							cylinder(4, 2, x, 12, 0, rubber);
						}
						break;
					case "Telemetry":
					case "Receiver":
					case "Video transmitter":
					case "Radio spares":
						pcb(role === "Receiver" ? 17 : 28, 31);
						cylinder(2, 46, 0, 4, 37, rubber).rotation.x = 1.57;
						box(12, 4, 14, 0, 5, 0, silver);
						break;
					default:
						pcb(24, 26);
				}
			}
		}
	}
	return body;
}

type Props = {
	connections?: import("./model").Project["connections"];
	preview?: boolean;
	platform: string;
	parts: Part[];
	select: (id: string) => void;
	fallback: () => void;
	zoom: number;
	active: string;
};
export default function Orbit(props: Props) {
	const [spread, explode] = useState(false),
		[labels, label] = useState("Off"),
		[wires, wire] = useState(true),
		[edge, inspect] = useState<Edge>();
	const tags = useRef<HTMLDivElement>(null);
	const animate = useRef((_open: boolean) => {});
	const canvas = useRef<HTMLCanvasElement>(null);
	const latest = useRef({ ...props, spread, wires });
	latest.current = { ...props, spread, wires };
	const refresh = useRef(() => {});
	const { parts, zoom, active, platform } = props;
	useEffect(() => {
		if (!canvas.current) return;
		const el = canvas.current;
		let renderer: T.WebGLRenderer;
		try {
			renderer = new T.WebGLRenderer({
				canvas: el,
				alpha: true,
				antialias: true,
			});
		} catch {
			latest.current.fallback();
			return;
		}
		const scene = new T.Scene(),
			camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 100000);
		const body = assembly(displayParts(parts), platform);
		scene.add(body, new T.HemisphereLight(0xffffff, 0x9da9ba, 2));
		const key = new T.DirectionalLight(0xfff6ea, 2.7);
		key.position.set(-4, 7, -3);
		scene.add(key);
		if (props.preview && body.children[0]) {
			const g = body.children[0];
			g.position.sub(new T.Box3().setFromObject(g).getCenter(new T.Vector3()));
		}
		const bounds = new T.Box3().setFromObject(body);
		const center = bounds.getCenter(new T.Vector3());
		const radius = Math.max(
			props.preview ? 1 : 120,
			bounds.getBoundingSphere(new T.Sphere()).radius,
		);
		camera.position
			.copy(center)
			.add(
				new T.Vector3(0.44, 0.76, -1).normalize().multiplyScalar(radius * 3),
			);
		const controls = new OrbitControls(camera, el);
		controls.target.copy(center);
		controls.enableZoom = false;
		controls.enablePan = false;
		controls.update();
		renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		const entries = body.children.map((group, i) => {
			const part = parts[i];
			const origin = group.position.clone();
			const base = new T.Box3().setFromObject(group).getCenter(new T.Vector3());
			const offset = new T.Vector3();
			const dist = Math.max(120, radius * 0.42);
			switch (part.kind) {
				case "Propeller":
					offset.set(origin.x * 0.25, dist, origin.z * 0.25);
					break;
				case "Motor":
					offset.set(origin.x * 0.25, dist * 0.33, origin.z * 0.25);
					break;
				case "Frame":
					offset.y = -dist * 0.52;
					break;
				case "Camera":
					offset.set(0, -dist * 0.45, -dist * 0.55);
					break;
				case "Battery":
					offset.y = dist * 1.12;
					break;
				case "Controller":
					offset.y = dist * 0.5;
					break;
				case "Load":
					offset.set(origin.x * 0.85, -dist * 0.1, origin.z * 0.85);
					break;
			}
			return { group, origin, base, offset };
		});
		const byId = new Map(entries.map((v) => [v.group.userData.id, v]));
		const cover = new T.Group();
		const frame = parts.find((v) => v.kind === "Frame");
		if (frame && !props.preview && scheme(platform) === "rotor") {
			cover.userData.id = frame.id;
			const shell = new T.Mesh(
				new RoundedBoxGeometry(120, 76, 181, 5, 25),
				new T.MeshStandardMaterial({
					color: 0xbfc4cc,
					roughness: 0.38,
					metalness: 0.37,
				}),
			);
			cover.add(shell);
			for (const side of [-1, 1])
				for (let j = 0; j < 6; j++) {
					const vent = new T.Mesh(
						new RoundedBoxGeometry(22, 2, 4, 1, 1),
						new T.MeshStandardMaterial({ color: 0x202124 }),
					);
					vent.position.set(side * 28, 38, 16 + j * 7);
					cover.add(vent);
				}
			body.add(cover);
		}
		const harness = new T.Group();
		body.add(harness);
		const cables = paths({ parts, connections: props.connections }).links.map(
			(edge) => {
				const start = byId.get(edge.from.id),
					end = byId.get(edge.to.id);
				const bundle = new T.Group();
				bundle.userData.edge = edge;
				harness.add(bundle);
				const material = new T.MeshStandardMaterial({
					color: edge.signal ? 0x5fbdea : 0xf06b54,
				});
				const tube = new T.Mesh(new T.BufferGeometry(), material);
				bundle.add(tube);
				const plugs = [0, 1].map(() => {
					const plug = new T.Mesh(
						new T.SphereGeometry(3, 10, 8),
						new T.MeshStandardMaterial({ color: 0xf5c660 }),
					);
					bundle.add(plug);
					return plug;
				});
				return { tube, plugs, start, end, edge };
			},
		);
		const progress = { value: latest.current.spread ? 1 : 0 };
		function layout() {
			const t = progress.value;
			cover.position.y = 48 + t * (radius * 0.73 + 84);
			cover.visible = t < 0.96;
			for (const { group, origin, offset } of entries)
				group.position.copy(origin).addScaledVector(offset, t);
			for (const { tube, plugs, start, end, edge } of cables) {
				if (!start || !end) continue;
				const a = start.base.clone().addScaledVector(start.offset, t),
					b = end.base.clone().addScaledVector(end.offset, t);
				// Socket centers follow the forward-up 6C drawing. Other endpoints are schematic.
				if (edge.label === "1S input") b.add(new T.Vector3(6, 1, 10));
				if (edge.label === "POWER") b.add(new T.Vector3(13, 8, 0));
				if (edge.label === "MAIN") a.add(new T.Vector3(-10, 8, 35));
				if (edge.label === "GPS1") a.add(new T.Vector3(13, 8, 14));
				if (edge.label === "TELEM1") a.add(new T.Vector3(13, 8, 21));
				const lift = new T.Vector3(
					edge.signal ? 12 : -12,
					edge.signal ? 42 : 22,
					0,
				);
				const curve = new T.CubicBezierCurve3(
					a,
					a.clone().add(lift),
					b.clone().add(lift),
					b,
				);
				tube.geometry.dispose();
				tube.geometry = new T.TubeGeometry(
					curve,
					18,
					edge.signal ? 1.5 : 2,
					6,
					false,
				);
				plugs[0].position.copy(a);
				plugs[1].position.copy(b);
			}
			draw();
		}
		let over = "";
		function draw() {
			const aspect = el.clientWidth / Math.max(1, el.clientHeight);
			const h =
				(radius + progress.value * Math.max(102, radius * 0.46)) *
				Math.max(0.93, 1.1 / Math.max(0.01, aspect));
			camera.left = -h * aspect;
			camera.right = h * aspect;
			camera.top = h;
			camera.bottom = -h;
			camera.zoom = latest.current.zoom / 100;
			camera.updateProjectionMatrix();
			for (const group of body.children) {
				const lit = group.userData.id === (over || latest.current.active);
				for (const child of group.children) {
					if (child instanceof T.Mesh)
						child.material.emissive.setHex(lit ? 0x155546 : 0);
				}
			}
			harness.visible = latest.current.wires;
			renderer.render(scene, camera);
			const width = el.clientWidth,
				height = el.clientHeight;
			const visible = entries
				.flatMap(({ base, offset }, i) => {
					const tag = tags.current?.children[i] as HTMLElement | undefined;
					if (!tag || tag.hidden) return [];
					const pt = base
						.clone()
						.addScaledVector(offset, progress.value)
						.project(camera);
					return [
						{ tag, x: ((pt.x + 1) * width) / 2, y: ((1 - pt.y) * height) / 2 },
					];
				})
				.sort((a, b) => a.x - b.x);
			const split = Math.ceil(visible.length / 2);
			for (const [index, column] of [
				visible.slice(0, split),
				visible.slice(split),
			].entries()) {
				const room = height - (width < 620 ? 330 : 265);
				const step = Math.min(38, Math.max(12, room / column.length));
				column
					.sort((a, b) => a.y - b.y)
					.forEach(({ tag, x, y }, j) => {
						const left = index ? width - 9 : 9,
							top =
								Math.max(
									130,
									(height - (width < 620 ? 70 : 0)) / 2 -
										((column.length - 1) * step) / 2,
								) +
								step * j;
						tag.style.transform = `translate(${left}px,${top}px) translate(${index ? "-100%" : "0"},-50%)`;
						const line = tag.firstElementChild as HTMLElement;
						const dx = x - left,
							dy = y - top;
						line.style.width = `${Math.hypot(dx, dy)}px`;
						line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
						line.style.left = index ? "100%" : "0";
					});
			}
		}
		refresh.current = draw;
		animate.current = (open: boolean) => {
			gsap.to(progress, {
				value: open ? 1 : 0,
				overwrite: true,
				duration: matchMedia("(prefers-reduced-motion: reduce)").matches
					? 0
					: 0.46,
				ease: "power2.inOut",
				onUpdate: layout,
			});
		};
		layout();
		const resize = new ResizeObserver(() => {
			renderer.setSize(el.clientWidth, el.clientHeight, false);
			draw();
		});
		resize.observe(el);
		controls.addEventListener("change", draw);
		const ray = new T.Raycaster();
		function hit(e: PointerEvent) {
			const rect = el.getBoundingClientRect();
			ray.setFromCamera(
				new T.Vector2(
					((e.clientX - rect.left) * 2) / rect.width - 1,
					1 - ((e.clientY - rect.top) * 2) / rect.height,
				),
				camera,
			);
			const data = ray
				.intersectObject(body)
				.find(
					(hit) =>
						(harness.visible || !hit.object.parent?.userData.edge) &&
						hit.object.parent?.visible,
				)?.object.parent?.userData;
			return data?.edge ?? data?.id ?? "";
		}
		let startX = 0,
			startY = 0;
		el.onpointerdown = (e) => {
			startX = e.clientX;
			startY = e.clientY;
		};
		el.onpointerup = (e) => {
			if (Math.hypot(e.clientX - startX, e.clientY - startY) < 5) {
				const result = hit(e);
				if (typeof result === "string") latest.current.select(result);
				else inspect(result);
			}
		};
		el.onpointermove = (e) => {
			const id = e.buttons ? "" : hit(e);
			el.style.cursor = id ? "pointer" : e.buttons ? "grabbing" : "grab";
			if (over !== id) {
				over = id;
				draw();
			}
		};
		el.onpointerleave = () => {
			over = "";
			draw();
		};
		return () => {
			el.onpointerdown =
				el.onpointerup =
				el.onpointermove =
				el.onpointerleave =
					null;
			gsap.killTweensOf(progress);
			resize.disconnect();
			controls.dispose();
			body.traverse((obj) => {
				if (obj instanceof T.Mesh) {
					obj.geometry.dispose();
					obj.material.dispose();
				}
			});
			renderer.dispose();
		};
	}, [parts, platform, props.preview, props.connections]);
	useEffect(() => {
		animate.current(spread);
	}, [spread]);
	useEffect(() => {
		if (zoom || active || labels || wires) refresh.current();
	}, [zoom, active, wires, labels]);
	return (
		<>
			<canvas
				ref={canvas}
				aria-label="Schematic 3D assembly. Drag to rotate. Use Assembly to select parts by keyboard."
			/>
			{!props.preview && (
				<>
					<div className="callouts" ref={tags}>
						{parts.map((part, i) => {
							const type = [
								"Propeller",
								"Airframe",
								"Mechanical",
								"Propulsion hardware",
							].includes(roleOf(part))
								? "Hardware"
								: "Electrical";
							const title = nameOf(part, parts);
							return (
								<button
									type="button"
									key={part.id}
									hidden={labels !== "All" && labels !== type}
									title={part.name}
									aria-label={`${title} / ${part.name}`}
									onClick={() => props.select(part.id)}
								>
									<i aria-hidden="true" />
									<b>
										{type[0]}
										{i + 1}
									</b>
									<span>{title}</span>
								</button>
							);
						})}
					</div>
					<div className="rig">
						<button
							type="button"
							title="Assembled"
							aria-pressed={!spread}
							onClick={() => explode(false)}
						>
							<Box />
							Assembled
						</button>
						<button
							type="button"
							title="Exploded"
							aria-pressed={spread}
							onClick={() => explode(true)}
						>
							<Layers />
							Exploded
						</button>
						<button
							type="button"
							aria-label="Show connections"
							title="Show connections"
							aria-pressed={wires}
							onClick={() => wire(!wires)}
						>
							<Cable />
						</button>
						<label>
							<Tags />
							<select
								aria-label="Part labels"
								value={labels}
								onChange={(e) => label(e.target.value)}
							>
								<option value="Off">Labels</option>
								<option>All</option>
								<option>Hardware</option>
								<option>Electrical</option>
							</select>
						</label>
					</div>
					{edge && <Connection edge={edge} close={() => inspect(undefined)} />}
				</>
			)}
		</>
	);
}
