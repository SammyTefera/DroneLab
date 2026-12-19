import "@fontsource/ibm-plex-mono/latin-500.css";
import Lenis from "lenis";
import {
	ArrowUp,
	Camera,
	Drone,
	Flag,
	Folder,
	Map as MapIcon,
	Paperclip,
	Plane,
	Ship,
} from "lucide-react";
import { useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP } from "./animation";
import "./parallax.css";

const question = "What do you want to fly?";

function DesignHeadline() {
	const output = useRef<HTMLSpanElement>(null);
	useGSAP(() => {
		if (!output.current) return;
		const node = output.current;
		const media = gsap.matchMedia();
		media.add("(prefers-reduced-motion: no-preference)", () => {
			const sequence = gsap.timeline();
			node.textContent = "";
			node.classList.add("typing");
			let time = 0.24;
			const spell = (
				text: string,
				start: number,
				end: number,
				delay: number,
			) => {
				const step = Math.sign(end - start);
				for (let i = start; i !== end; i += step) {
					const frame = text.slice(0, i + step);
					sequence.call(
						() => {
							node.textContent = frame;
						},
						[],
						time,
					);
					time += delay;
				}
			};
			for (const phrase of ["Learn. Create. Build.", "DroneLab", question]) {
				let length = 0;
				for (const word of phrase === question ? [phrase] : phrase.split(" ")) {
					const next = length + word.length + (length ? 1 : 0);
					spell(phrase, length, next, phrase === question ? 0.055 : 0.085);
					length = next;
					time += 0.48;
				}
				if (phrase !== question) {
					time += 0.22;
					spell(phrase, length, 0, 0.032);
					time += 0.24;
				}
			}
			sequence.call(() => node.classList.remove("typing"), [], time);
			return () => {
				node.textContent = question;
				node.classList.remove("typing");
			};
		});
		return () => media.revert();
	}, []);
	return (
		<h1 className="designHeadline" aria-label={question}>
			<span aria-hidden="true" ref={output}>
				{question}
			</span>
		</h1>
	);
}

// Adapted from Osmo's four-layer parallax component.
export function ParallaxComponent({
	submit,
	dark,
	themeToggle,
	projects,
}: {
	dark: boolean;
	themeToggle: React.ReactNode;
	projects: () => void;
	submit: (idea: string) => void;
}) {
	const [idea, edit] = useState("");
	const [message, notify] = useState("");
	const input = useRef<HTMLTextAreaElement>(null);
	const root = useRef<HTMLDivElement>(null);
	useGSAP(
		() => {
			const trigger = root.current;
			if (!trigger) return;

			const media = gsap.matchMedia();
			media.add("(prefers-reduced-motion: no-preference)", () => {
				gsap.from(".brief > *", {
					opacity: 0,
					y: 12,
					stagger: 0.055,
					duration: 0.42,
					ease: "power2.out",
					clearProps: "all",
				});
				const timeline = gsap.timeline({
					scrollTrigger: {
						trigger,
						start: "top top",
						end: "bottom top",
						scrub: true,
					},
				});
				[70, 55, 40, 10].forEach((yPercent, i) => {
					timeline.to(
						trigger.querySelectorAll(`[data-parallax-layer="${i + 1}"]`),
						{ yPercent, ease: "none" },
						0,
					);
				});
				const lenis = new Lenis({
					anchors: false,
					prevent: (el) => el.closest("article,aside,dialog,nav") !== null,
				});
				const tick = (time: number) => lenis.raf(time * 1000);
				lenis.on("scroll", ScrollTrigger.update);
				gsap.ticker.add(tick);
				return () => {
					gsap.ticker.remove(tick);
					lenis.destroy();
				};
			});
			return () => media.revert();
		},
		{ scope: root },
	);
	return (
		<div
			id="home"
			className={dark ? "parallax dark" : "parallax light"}
			ref={root}
		>
			{themeToggle}
			<div data-parallax-layers="" className="landscape">
				<img
					src="./osmo/layer1.webp"
					data-parallax-layer="1"
					alt=""
					loading="eager"
				/>
				<img
					src="./osmo/layer2.webp"
					data-parallax-layer="2"
					alt=""
					loading="eager"
				/>
				<div data-parallax-layer="3" className="wordmark">
					<h1>DRONELAB</h1>
				</div>
				<img
					src="./osmo/layer3.webp"
					data-parallax-layer="4"
					alt=""
					loading="eager"
				/>
			</div>
			<div className="brand">
				<Drone />
				DRONELAB
			</div>
			<PageSwitch current="home" focus={() => input.current?.focus()} />
			<div className="brief">
				<DesignHeadline />
				<form
					onSubmit={(e) => {
						e.preventDefault();
						if (idea.trim()) submit(idea.trim());
					}}
				>
					<textarea
						aria-label="Drone idea"
						placeholder="Describe your drone, where it will fly, and what it needs to carry..."
						maxLength={2000}
						ref={input}
						value={idea}
						onChange={(e) => edit(e.target.value)}
						onKeyDown={(e) => {
							if (
								e.key === "Enter" &&
								!e.shiftKey &&
								!e.nativeEvent.isComposing
							) {
								e.preventDefault();
								e.currentTarget.form?.requestSubmit();
							}
						}}
					/>
					<div>
						<label title="Load text brief">
							<Paperclip />
							<input
								aria-label="Load text brief"
								type="file"
								accept=".txt,.md"
								onChange={async (e) => {
									const file = e.target.files?.[0];
									if (!file) return;
									e.target.value = "";
									try {
										if (file.size > 8000) throw Error();
										const text = await file.text();
										if (text.length > 2000 || !/\.(txt|md)$/i.test(file.name))
											throw Error();
										edit(text);
										notify(file.name);
									} catch {
										notify(
											"Choose a .txt or .md brief up to 2,000 characters.",
										);
									}
								}}
							/>
						</label>
						<small role="status">{message}</small>
						<button type="button" onClick={projects}>
							<Folder />
							Projects
						</button>
						<button
							aria-label="Find parts"
							type="submit"
							disabled={!idea.trim()}
						>
							<ArrowUp />
						</button>
					</div>
				</form>
				<div className="ideas">
					{(
						[
							[Camera, "Cinema", "A quiet cinewhoop for indoor video"],
							[Flag, "FPV racing", "An indoor FPV racing drone"],
							[MapIcon, "Mapping", "A hexacopter for aerial mapping with GPS"],
							[
								Plane,
								"Fixed wing",
								"A fixed wing aircraft for long distance photography",
							],
							[
								Ship,
								"Underwater",
								"An underwater ROV with lights and a camera",
							],
						] as const
					).map(([Icon, name, text]) => (
						<button
							type="button"
							key={name}
							onClick={() => {
								edit(text);
								notify("");
								input.current?.focus();
							}}
						>
							<Icon />
							{name}
						</button>
					))}
				</div>
			</div>
			<a
				className="credit"
				href="https://www.osmo.supply/"
				target="_blank"
				rel="noreferrer"
			>
				Parallax by Osmo
			</a>
		</div>
	);
}

export function PageSwitch({
	current,
	focus,
}: {
	current: string;
	focus?: () => void;
}) {
	return (
		<div className="tube">
			{[
				["home", "Design"],
				["studio", "Open studio"],
				["projects", "Projects"],
			].map(([key, name]) => (
				<a
					key={key}
					href={`#${key}`}
					aria-current={key === current ? "page" : undefined}
					onClick={key === "home" ? focus : undefined}
				>
					{name}
				</a>
			))}
		</div>
	);
}
