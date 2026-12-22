import { BriefTools } from "./BriefTools";
import { Launch } from "./Launch";
import "@fontsource/ibm-plex-mono/latin-500.css";
import Lenis from "lenis";
import {
	ArrowUp,
	Camera,
	Flag,
	Folder,
	LockKeyhole,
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
		const reduced = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		const sequence = gsap.timeline({ paused: true });
		let inView = false;
		const syncPlayback = () =>
			sequence.paused(document.hidden || !document.hasFocus() || !inView);
		const observer = new IntersectionObserver(
			([entry]) => {
				inView = entry.intersectionRatio >= 0.75;
				syncPlayback();
			},
			{ threshold: 0.75 },
		);
		observer.observe(node.closest("h1") ?? node);
		document.addEventListener("visibilitychange", syncPlayback);
		window.addEventListener("focus", syncPlayback);
		window.addEventListener("blur", syncPlayback);
		node.textContent = "";
		if (!reduced) node.classList.add("typing");
		let time = 0.24;
		const spell = (text: string, start: number, end: number, delay: number) => {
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
		for (const phrase of ["Learn. Create. Build.", "DroneLab"]) {
			let length = 0;
			for (const word of phrase.split(" ")) {
				const next = length + word.length + (length ? 1 : 0);
				spell(phrase, length, next, 0.047);
				length = next;
				time += 0.21;
			}
			time += phrase === "DroneLab" ? 0.35 : 0.6;
			spell(phrase, length, 0, 0.018);
			time += 0.24;
		}
		spell(question, 0, question.length, 0.036);
		sequence.call(() => node.classList.remove("typing"), [], time + 0.48);
		return () => {
			observer.disconnect();
			document.removeEventListener("visibilitychange", syncPlayback);
			window.removeEventListener("focus", syncPlayback);
			window.removeEventListener("blur", syncPlayback);
			node.classList.remove("typing");
		};
	}, []);
	return (
		<h1 className="designHeadline" aria-label={question}>
			<span aria-hidden="true" ref={output} />
		</h1>
	);
}

// Adapted from Osmo's four-layer parallax component.
export function ParallaxComponent({
	image,
	attach,
	submit,
	dark,
	themeToggle,
	projects,
	locked,
	active,
}: {
	image: string;
	attach: (s: string) => void;
	dark: boolean;
	themeToggle: React.ReactNode;
	projects: () => void;
	locked: boolean;
	active: boolean;
	submit: (idea: string) => void;
}) {
	const [idea, setDraft] = useState(
		() => sessionStorage.getItem("dronelab.prompt") ?? "",
	);
	function edit(text: string) {
		sessionStorage.setItem("dronelab.prompt", text);
		setDraft(text);
	}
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
				<span className="wingMark" aria-hidden="true" />
				DRONELAB
			</div>
			<PageSwitch
				current="home"
				locked={locked}
				active={active}
				focus={() => input.current?.focus()}
			/>
			<div className="brief">
				<DesignHeadline />
				<p className="launchIntro">
					Turn a drone idea into a parts list, 3D assembly and wiring plan.
				</p>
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
						<button
							type="button"
							onClick={projects}
							disabled={locked}
							aria-label="Projects"
							aria-describedby={locked ? "prompt-lock" : undefined}
						>
							{locked ? <LockKeyhole /> : <Folder />}
							Projects
							{locked && (
								<span className="lockBubble" role="tooltip" id="prompt-lock">
									{lockHint}
								</span>
							)}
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
				<BriefTools text={idea} edit={edit} image={image} attach={attach} />
				<Launch submit={submit} />
				{image && (
					<img
						className="briefPhoto"
						src={image}
						alt="Local reference preview"
					/>
				)}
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

const lockHint =
	"Describe your drone and create a build to unlock Studio and Projects.";
export function PageSwitch({
	current,
	focus,
	locked = false,
	active = true,
}: {
	current: string;
	focus?: () => void;
	locked?: boolean;
	active?: boolean;
}) {
	return (
		<div className="tube">
			{[
				["home", "Design"],
				["studio", "Open studio"],
				["projects", "Projects"],
			].map(([key, name]) => {
				const reason =
					key === "home"
						? undefined
						: locked
							? lockHint
							: key === "studio" && !active
								? "Open a saved project from Projects first."
								: undefined;
				return (
					<a
						key={key}
						aria-disabled={reason ? true : undefined}
						role={reason ? "link" : undefined}
						tabIndex={reason ? 0 : undefined}
						aria-label={reason ? name : undefined}
						aria-describedby={reason ? `${key}-lock` : undefined}
						href={reason ? undefined : `#${key}`}
						aria-current={key === current ? "page" : undefined}
						onClick={key === "home" ? focus : undefined}
					>
						{reason && <LockKeyhole size={12} aria-hidden="true" />}
						{name}
						{reason && (
							<span className="lockBubble" role="tooltip" id={`${key}-lock`}>
								{reason}
							</span>
						)}
					</a>
				);
			})}
		</div>
	);
}
