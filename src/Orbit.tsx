import { Box, Cable, Layers, Tags } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
// Illustrative body only. The plan view remains the dimensional reference.
import { gsap } from "./animation";
import { phase, phases } from "./assemblyPlan";
import { displayScale } from "./bay";
import { roleOf, scheme } from "./directory";
import { displayParts, type Part } from "./model";
import { along, mounts } from "./mounts";
import { Connection, type Edge } from "./Wiring";
import { nameOf } from "./wires";

function packScale(part: Part) {
	return part.ah ? Math.min(1.4, Math.max(0.42, Math.cbrt(part.ah / 4))) : 1;
}

function assembly(
	parts: Part[],
	platform: string,
	layout: ReturnType<typeof mounts>,
) {
	const shape = scheme(platform);
	const wing = shape === "wing";
	const body = new T.Group();
	const graphite = 0x252932,
		silver = 0xadb6bb,
		rubber = 0x101318,
		paint = 0xe5e6dd,
		trim = 0x68b9aa;
	const motors = parts.filter((p) => p.kind === "Motor");
	const { width: w, length: d, height: h } = layout.bay.bounds;
	const top = 27 + h;
	const staged = [...layout.bay.unplaced.keys()];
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
			for (const sign of [-1, 1]) {
				for (const side of [-1, 1]) {
					cylinder(
						1.7,
						1.3,
						sign * (w / 2 - 3.2),
						1,
						side * (d / 2 - 3.2),
						silver,
					);
					cylinder(
						0.85,
						1.5,
						sign * (w / 2 - 3.2),
						1,
						side * (d / 2 - 3.2),
						rubber,
					);
				}
				for (let i = -2; i <= 2; i++)
					box(0.7, 0.6, 1.8, i * 1.05, 5.4, sign * (d / 2 - 1.6), gold);
			}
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
				// Continuous spars, retaining bands and insulating ESC seats.
				for (const path of layout.arms.values()) {
					for (let j = 1; j < path.length; j++) {
						const a = path[j - 1],
							b = path[j],
							dx = b.x - a.x,
							dy = b.y - a.y,
							dh = b.h - a.h;
						const span = Math.hypot(dx, dy, dh);
						if (!span) continue;
						const spar = box(
							span,
							20,
							30,
							(a.x + b.x) / 2,
							(a.h + b.h) / 2 - 14,
							-(a.y + b.y) / 2,
							graphite,
							4,
						);
						spar.quaternion.setFromUnitVectors(
							new T.Vector3(1, 0, 0),
							new T.Vector3(dx, dh, -dy).normalize(),
						);
					}
					const tip = path[path.length - 1];
					cylinder(25, 14, tip.x, tip.h - 14, -tip.y, graphite);
					if (Math.hypot(tip.x, tip.y) > 135) {
						for (const f of [0.46, 0.8]) {
							const clip = along(path, f);
							box(
								7,
								29,
								33,
								clip.x,
								clip.h - 11,
								-clip.y,
								rubber,
								2,
							).rotation.y = clip.angle;
							box(5, 2, 26, clip.x, clip.h + 3, -clip.y, trim, 1).rotation.y =
								clip.angle;
						}
					}
				}
				for (const pad of layout.pads.values()) {
					box(37, 5, 24, pad.x, pad.h - 1, -pad.y, rubber).rotation.y =
						pad.angle;
				}
				// Mounting shelves and corner standoffs support the electronics stack.
				if (layout.frame) {
					const batteries = parts.filter(
						(v) => v.kind === "Battery" && layout.bay.external.has(v.id),
					);
					for (const pos of layout.bay.outside.values())
						box(20, 5, 24, pos.x, pos.h - 6, -pos.y, graphite);
					const high = batteries.length
						? top + (batteries.length - 1) * 60
						: top;
					batteries.forEach((v, i) => {
						const scale = packScale(v);
						const y = top + i * 60;
						box(w + 8, 4, Math.max(d + 8, 156 * scale), 0, y, 0, graphite, 3);
						for (const x of [-48, 48])
							box(6, 6, 34, x * scale, y + 4, 0, rubber);

						const edge = Math.max(94, 92 * scale);
						// Retention bridges support the lead where it folds over the tray.
						for (const height of [y, 23]) {
							box(14, 6, edge - 72, 0, height, -(edge + 76) / 2, rubber);
							box(10, 7, 7, 0, height, -edge, trim);
						}
					});
					box(w + 8, 4, d + 8, 0, 23, 0, graphite);
					for (const x of [-w / 2 - 2, w / 2 + 2])
						for (const z of [-d / 2 - 2, d / 2 + 2]) {
							cylinder(3, high, x, high / 2, z, silver);
							cylinder(4, 3, x, high, z, rubber);
						}
					for (const x of [-14, 14]) box(9, 6, 14, x, 23, -86, rubber);
					for (const slot of layout.bay.placed.values()) {
						const rise = (h - slot.height) / 2 + slot.h;
						if (rise > 0)
							box(
								slot.width * 0.74,
								rise,
								slot.length * 0.74,
								slot.x,
								25 + rise / 2,
								-slot.y,
								rubber,
							);
					}
					if (parts.some((p) => p.kind === "Camera"))
						box(46, 12, 56, 0, -5, -82, graphite);
				}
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
					cylinder(9, 28, m.x, -20, -m.y, rubber);
				}
				if (platform === "FPV quad") {
					for (const i of [-1, 1]) box(72, 5, 174, 0, i * 17, 0, graphite);
					break;
				}
				box(112, 36, 160, 0, -4, 0, graphite, 14);
				box(w, 6, d, 0, 17, 0, paint, 2);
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
				group.scale.setScalar(packScale(part));
				if (layout.frame)
					group.position.y = top + 2 + index * 60 - 20 * group.scale.y;
				box(16, 10, 11, 0, 40, -79, 0xf4b733);
				for (const x of [-4, 4])
					cylinder(2, 6, x, 40, -86, gold).rotation.x = 1.57;
				box(82, 36, 149, 0, 40, 0, graphite, 8);
				for (const z of [-50, 50]) box(85, 40, 18, 0, 40, z, rubber, 5);
				for (let i = 0; i < 4; i++) box(6, 2, 3, i * 10 - 15, 59, 66, trim);
				break;
			case "Controller":
				group.position.y = 34 + index * 22;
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
				const pad = layout.pads.get(part.id),
					mount = pad ?? layout.deck.get(part.id);
				if (mount)
					group.position.set(mount.x, mount.h + (pad ? 2 : 0), -mount.y);
				if (pad) group.rotation.y = pad.angle;
				switch (role) {
					case "ESC":
						pcb(/4[ -]?in[ -]?1/i.test(part.name) ? 44 : 32, 19);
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
		const slot = layout.bay.placed.get(part.id);
		if (slot) {
			// Fit the generic mesh to the envelope used by the packer, never to leftover space.
			group.position.set(0, 0, 0);
			group.scale.setScalar(1);
			const bounds = new T.Box3().setFromObject(group);
			const center = bounds.getCenter(new T.Vector3()),
				size = bounds.getSize(new T.Vector3());
			group.scale.set(
				slot.width / size.x,
				slot.height / size.y,
				slot.length / size.z,
			);
			group.position
				.set(slot.x, 25 + h / 2 + slot.h, -slot.y)
				.sub(center.multiply(group.scale));
		} else if (layout.frame && layout.bay.unplaced.has(part.id)) {
			group.userData.unplaced = true;
			group.position.set(
				((staged.indexOf(part.id) % 6) - 2.5) * 75,
				120 + Math.floor(staged.indexOf(part.id) / 6) * 50,
				130,
			);
		}
	}
	return body;
}

type Props = {
	capture?: (image: string) => void;
	cg?: number[] | null;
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
	const [view, viewAs] = useState("Standard");
	const [slice, cut] = useState(0);
	const [step, setStep] = useState(0);
	const [playing, play] = useState(false);
	const [cad, setCad] = useState<{ id: string; geometry: T.BufferGeometry }>();
	const [cadError, error] = useState("");
	const [isolate, solo] = useState("");
	const stage = view === "Sequence" ? step : 5;
	useEffect(() => {
		if (!playing || view !== "Sequence") return;
		if (step >= 4) {
			play(false);
			return;
		}
		const timer = setTimeout(() => setStep((i) => Math.min(i + 1, 4)), 2000);
		return () => clearTimeout(timer);
	}, [step, playing, view]);
	useEffect(() => () => cad?.geometry.dispose(), [cad]);
	const [spread, explode] = useState(false),
		[labels, label] = useState("Off"),
		[wires, wire] = useState(true),
		[edge, inspect] = useState<Edge>();
	const tags = useRef<HTMLDivElement>(null);
	const animate = useRef((_open: boolean) => {});
	const canvas = useRef<HTMLCanvasElement>(null);
	const latest = useRef({
		...props,
		spread,
		wires,
		view,
		slice,
		stage,
		isolate,
	});
	latest.current = { ...props, spread, wires, view, slice, stage, isolate };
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
		const shown = displayParts(parts);
		const mountsForBuild = mounts(
			shown,
			platform,
			props.connections,
			displayScale(parts, shown),
		);
		const body = assembly(shown, platform, mountsForBuild);
		if (cad) {
			const target = body.children.find((x) => x.userData.id === cad.id);
			if (target) {
				const local = target.worldToLocal(
					new T.Box3().setFromObject(target).getCenter(new T.Vector3()),
				);
				target.traverse((child) => {
					if (child instanceof T.Mesh) {
						child.geometry.dispose();
						child.material.dispose();
					}
				});
				target.clear();
				const replacement = new T.Mesh(
					cad.geometry.clone(),
					new T.MeshStandardMaterial({ color: 0xacb4bd, side: T.DoubleSide }),
				);
				replacement.position.copy(local);
				replacement.scale.setScalar(displayScale(parts, shown));
				target.add(replacement);
			}
		}
		scene.add(body, new T.HemisphereLight(0xffffff, 0x9da9ba, 2));
		const key = new T.DirectionalLight(0xfff6ea, 2.7);
		key.position.set(-4, 7, -3);
		scene.add(key);
		if (props.preview && parts.length === 1 && body.children[0]) {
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
					{
						const loads = parts.filter((x) => x.kind === "Load");
						const index = loads.indexOf(part);
						const lane = index - (loads.length - 1) / 2;
						offset.set(
							lane * Math.min(56, (2 * dist) / loads.length) - origin.x,
							dist * (index % 2 ? 0.06 : -0.19),
							origin.z * 0.45,
						);
					}
					break;
			}
			return { group, origin, base, offset };
		});
		const byId = new Map(entries.map((v) => [v.group.userData.id, v]));
		const section = new T.Plane(new T.Vector3(-1, 0, 0), 0);
		renderer.localClippingEnabled = true;
		const cgMarker = new T.Mesh(
			new T.SphereGeometry(radius * 0.03),
			new T.MeshBasicMaterial({ color: 0xffb347, depthTest: false }),
		);
		cgMarker.renderOrder = 20;
		scene.add(cgMarker);
		const cover = new T.Group();
		const frame = parts.find((v) => v.kind === "Frame");
		if (frame && !props.preview && scheme(platform) === "rotor") {
			cover.userData.id = frame.id;
			const shell = new T.Mesh(
				new RoundedBoxGeometry(
					mountsForBuild.bay.bounds.width + 8,
					mountsForBuild.bay.bounds.height + 6,
					mountsForBuild.bay.bounds.length + 8,
					3,
					3,
				),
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
					vent.position.set(
						side * 16,
						(mountsForBuild.bay.bounds.height + 6) / 2,
						-18 + j * 7,
					);
					cover.add(vent);
				}
			body.add(cover);
		}
		const harness = new T.Group();
		body.add(harness);
		for (const { edge, tracks, phase } of mountsForBuild.cables)
			for (const path of tracks) {
				const start = byId.get(edge.from.id),
					end = byId.get(edge.to.id);
				const bundle = new T.Group();
				bundle.userData.edge = edge;
				harness.add(bundle);
				const material = new T.MeshStandardMaterial({
					color: phase ? 0xbd9976 : edge.signal ? 0x5fbdea : 0xf06b54,
				});
				const tube = new T.Mesh(new T.BufferGeometry(), material);
				bundle.add(tube);
				const plugs = [0, 1].map(() => {
					const plug = new T.Mesh(
						new RoundedBoxGeometry(
							phase ? 3 : 6,
							phase ? 3 : 4,
							phase ? 4 : 7,
							2,
							0.8,
						),
						new T.MeshStandardMaterial({ color: 0xf5c660 }),
					);
					bundle.add(plug);
					return plug;
				});
				if (!start || !end) continue;
				const points = path.map((p) => new T.Vector3(p.x, p.h, -p.y));
				function terminal(entry: (typeof entries)[number], part: Part) {
					if (mountsForBuild.branches.has(part.id)) return [];
					if (mountsForBuild.bay.outside.has(part.id)) return [];
					if (mountsForBuild.deck.has(part.id)) return [entry.base.clone()];
					if (part.kind === "Battery") {
						const battery = entry.group;
						const scale = battery.scale.y;
						const y = battery.position.y + 40 * scale;
						const front = -Math.max(94, 92 * scale);
						return [
							new T.Vector3(0, y, -85 * scale),
							new T.Vector3(0, y, front),
							new T.Vector3(0, 14, front),
							new T.Vector3(0, 14, -68),
						];
					}
					if (part.kind === "Camera")
						return [
							entry.base.clone().add(new T.Vector3(0, 5, 17)),
							new T.Vector3(0, 0, -68),
						];
					if (part.kind === "Controller") {
						const pt = entry.base.clone();
						pt.x += edge.signal ? 14 : -14;
						return [
							pt,
							new T.Vector3(pt.x, pt.y, -88),
							new T.Vector3(pt.x, 14, -88),
						];
					}
					return [entry.base.clone()];
				}
				points.unshift(...terminal(start, edge.from));
				points.push(...terminal(end, edge.to).reverse());
				const clean = points.filter(
					(p, i) => !i || p.distanceTo(points[i - 1]) > 0.1,
				);
				if (clean.length < 2) {
					bundle.visible = false;
					continue;
				}
				// Round each corner locally, without bowing out into a propeller arc.
				const curve = new T.CurvePath<T.Vector3>();
				let prev = clean[0];
				for (let i = 1; i < clean.length - 1; i++) {
					const p = clean[i],
						next = clean[i + 1];
					const r = Math.min(
						7,
						prev.distanceTo(p) * 0.35,
						next.distanceTo(p) * 0.35,
					);
					const before = p.clone().lerp(prev, r / prev.distanceTo(p));
					const after = p.clone().lerp(next, r / next.distanceTo(p));
					curve.add(new T.LineCurve3(prev, before));
					curve.add(new T.QuadraticBezierCurve3(before, p, after));
					prev = after;
				}
				const last = clean[clean.length - 1];
				curve.add(new T.LineCurve3(prev, last));
				tube.geometry.dispose();
				tube.geometry = new T.TubeGeometry(
					curve,
					Math.max(6, clean.length * 9),
					phase ? 1.55 : edge.signal ? 1.4 : 2,
					7,
					false,
				);
				plugs[0].position.copy(clean[0]);
				plugs[1].position.copy(last);
				plugs[0].lookAt(clean[1]);
				plugs[1].lookAt(clean[clean.length - 2]);
			}
		const progress = { value: latest.current.spread ? 1 : 0 };
		function layout() {
			const t = progress.value;
			cover.position.y =
				25 + mountsForBuild.bay.bounds.height / 2 + t * (radius * 0.73 + 84);
			for (const { group, origin, offset } of entries) {
				group.position.copy(origin).addScaledVector(offset, t);
				if (group.userData.unplaced) group.visible = t > 0.25;
			}
			harness.position.y = frame ? -Math.max(120, radius * 0.42) * 0.52 * t : 0;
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
			const { view, slice, stage, isolate, cg } = latest.current;
			const isolated = view === "Isolate" && byId.has(isolate);
			section.constant = (radius * slice) / 100;
			cgMarker.visible = view === "CG" && !!cg;
			if (cg)
				cgMarker.position
					.set(cg[0], cg[2], -cg[1])
					.multiplyScalar(displayScale(parts, shown));
			for (const [i, { group }] of entries.entries()) {
				group.visible = isolated
					? group.userData.id === isolate
					: phase(parts[i]) <= stage &&
						(!group.userData.unplaced || progress.value > 0.25);
			}
			for (const group of body.children) {
				const lit = group.userData.id === (over || latest.current.active);
				group.traverse((child) => {
					if (!(child instanceof T.Mesh)) return;
					const ghost = view === "Transparent" && !lit;
					const m = child.material;
					if (m.userData.alpha === undefined) {
						m.userData.alpha = m.opacity;
						m.userData.blend = m.transparent;
						m.userData.depth = m.depthWrite;
					}
					m.opacity = ghost ? 0.24 : m.userData.alpha;
					m.transparent = ghost || m.userData.blend;
					m.depthWrite = ghost ? false : m.userData.depth;
					if ((m.clippingPlanes !== null) !== (view === "Section")) {
						m.clippingPlanes = view === "Section" ? [section] : null;
						m.needsUpdate = true;
					}
				});
				for (const child of group.children) {
					if (child instanceof T.Mesh)
						child.material.emissive.setHex(lit ? 0x155546 : 0);
				}
			}
			harness.visible =
				latest.current.wires && !!frame && !isolated && stage >= 3;
			cover.visible =
				!latest.current.wires &&
				progress.value < 0.96 &&
				!isolated &&
				stage === 5;
			renderer.render(scene, camera);
			const width = el.clientWidth,
				height = el.clientHeight;
			const visible = entries
				.flatMap(({ base, offset }, i) => {
					const tag = tags.current?.children[i] as HTMLElement | undefined;
					if (!tag || tag.hidden) return [];
					if (!entries[i].group.visible) {
						tag.style.visibility = "hidden";
						return [];
					}
					tag.style.visibility = "";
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
			cgMarker.geometry.dispose();
			cgMarker.material.dispose();
			renderer.dispose();
		};
	}, [parts, platform, props.preview, props.connections, cad]);
	useEffect(() => {
		animate.current(spread);
	}, [spread]);
	useEffect(() => {
		if (zoom || active || labels || wires || view || slice || stage || isolate)
			refresh.current();
	}, [zoom, active, wires, labels, view, slice, stage, isolate]);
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
						{props.capture && (
							<button
								type="button"
								title="Capture current view for report"
								onClick={() => {
									if (canvas.current) {
										refresh.current();
										canvas.current.toBlob(
											(blob) =>
												props.capture?.(blob ? URL.createObjectURL(blob) : ""),
											"image/png",
										);
									}
								}}
							>
								Capture
							</button>
						)}
						<select
							aria-label="Inspection view"
							title="Choose an assembly inspection mode"
							value={view}
							onChange={(e) => {
								viewAs(e.target.value);
								solo(active);
								play(false);
								setStep(0);
								if (e.target.value === "Sequence") explode(false);
							}}
						>
							<option>Standard</option>
							<option>Transparent</option>
							<option>Section</option>
							<option>Isolate</option>
							<option>CG</option>
							<option>Sequence</option>
							<option>CAD</option>
						</select>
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
								title="Label components by function"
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
					{view !== "Standard" && (
						<div className="inspectTools">
							{view === "Section" && (
								<label>
									Section X{" "}
									<input
										type="range"
										min="-100"
										max="100"
										value={slice}
										onChange={(e) => cut(Number(e.target.value))}
									/>
								</label>
							)}
							{view === "Transparent" && "Hover or select to highlight"}
							{view === "Isolate" && (
								<select
									aria-label="Isolated component"
									value={isolate}
									onChange={(e) => solo(e.target.value)}
								>
									<option value="">Select component</option>
									{parts.map((v) => (
										<option key={v.id} value={v.id}>
											{nameOf(v, parts)}
										</option>
									))}
								</select>
							)}
							{view === "CG" &&
								(props.cg
									? "Gold marker - calculated CG, project coordinates"
									: "CG needs all individual masses")}
							{view === "Sequence" && (
								<>
									<button
										type="button"
										onClick={() => {
											if (step >= 4) setStep(0);
											play(!playing);
										}}
									>
										{playing ? "Pause" : step === 4 ? "Restart" : "Play"}
									</button>
									<select
										aria-label="Assembly stage"
										value={step}
										onChange={(e) => {
											play(false);
											setStep(Number(e.target.value));
										}}
									>
										{phases.map(([name], i) => (
											<option key={name} value={i}>
												{i + 1}. {name}
											</option>
										))}
									</select>
									<small>{phases[step][1]}</small>
								</>
							)}
							{view === "CAD" && (
								<>
									{active ? (
										<label>
											Preview binary STL in mm for{" "}
											{parts.find((v) => v.id === active)?.name} (local view
											only)
											<input
												type="file"
												accept=".stl"
												onChange={async (e) => {
													const file = e.currentTarget.files?.[0];
													e.currentTarget.value = "";
													if (!file) return;
													try {
														if (file.size > 5000000 || file.size < 134)
															throw Error();
														const buf = await file.arrayBuffer();
														if (
															new DataView(buf).getUint32(80, true) * 50 +
																84 !==
															buf.byteLength
														)
															throw Error();
														const geometry = new STLLoader().parse(buf);
														geometry.computeBoundingSphere();
														const size = geometry.boundingSphere?.radius;
														if (!size || size > 5000) {
															geometry.dispose();
															throw Error();
														}
														geometry.center().rotateX(-Math.PI / 2);
														setCad({ id: active, geometry });
														error("");
													} catch {
														error(
															"Choose a valid binary STL in millimeters, under 5 MB.",
														);
													}
												}}
											/>
										</label>
									) : (
										"Select a component to preview a local manufacturer STL."
									)}
									{cad && (
										<button type="button" onClick={() => setCad(undefined)}>
											Clear CAD
										</button>
									)}
									{cadError && <span role="alert">{cadError}</span>}
								</>
							)}
							<button
								type="button"
								onClick={() => {
									play(false);
									viewAs("Standard");
								}}
							>
								Done
							</button>
						</div>
					)}
					{edge && <Connection edge={edge} close={() => inspect(undefined)} />}
				</>
			)}
		</>
	);
}
