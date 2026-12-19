import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { CustomBounce } from "gsap/CustomBounce";
import { CustomEase } from "gsap/CustomEase";
import { CustomWiggle } from "gsap/CustomWiggle";
import { Draggable } from "gsap/Draggable";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { EaselPlugin } from "gsap/EaselPlugin";
import { ExpoScaleEase, RoughEase, SlowMo } from "gsap/EasePack";
import { Flip } from "gsap/Flip";
import { GSDevTools } from "gsap/GSDevTools";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { MotionPathHelper } from "gsap/MotionPathHelper";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { Observer } from "gsap/Observer";
import { Physics2DPlugin } from "gsap/Physics2DPlugin";
import { PhysicsPropsPlugin } from "gsap/PhysicsPropsPlugin";
import { PixiPlugin } from "gsap/PixiPlugin";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { TextPlugin } from "gsap/TextPlugin";

gsap.registerPlugin(
	useGSAP,
	CustomEase,
	CustomBounce,
	CustomWiggle,
	Draggable,
	DrawSVGPlugin,
	EaselPlugin,
	Flip,
	GSDevTools,
	InertiaPlugin,
	MotionPathHelper,
	MotionPathPlugin,
	MorphSVGPlugin,
	Observer,
	Physics2DPlugin,
	PhysicsPropsPlugin,
	PixiPlugin,
	ScrambleTextPlugin,
	ScrollTrigger,
	ScrollToPlugin,
	SplitText,
	TextPlugin,
	RoughEase,
	ExpoScaleEase,
	SlowMo,
);

export { gsap, ScrollTrigger, useGSAP };
