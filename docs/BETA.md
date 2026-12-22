# DRONELAB 0.1.0 | Local beta review

## Reproduce the reference case

On Design choose Try an example build, Freestyle, then Review parts and create build. Create the build. In Performance, expand Data & assumptions.

The [iFlight XL5 V1.1 listing](https://shop.iflight.com/Nazgul-XL5-ECO-6S-Pro2193) describes the 245 mm diagonal, F7 and E55 stack, XING-E Pro 2207 1800 KV motors, 427 g aircraft and roughly 652 g takeoff mass with a 6S 1400 mAh battery. Confirm the actual revision before ordering. The model adds the 222 g battery and 2.2 g receiver to the base mass once. The 651.2 g estimate differs by −0.8 g from the rounded reference. Both values depend on manufacturer information. This does not establish the accuracy of the prediction for a physical build.

The [motor listing](https://shop.iflight.com/index.php?product_id=3191&route=product%2Fproduct) showed a promotional series price of USD 13.19 on December 21, 2026. This is an indicative unit price shared across the listing. Confirm the selected variant and current availability. With four motors plus the frame and receiver the priced subtotal is USD 138.74. It excludes other components, shipping and tax. Older projects keep their saved prices.

## Calculation checks

| Check | Reference result | Assumptions |
| --- | --- | --- |
| Weight | 0.6512 kg × 9.80665 m/s² ≈ 6.386 N | Standard gravity |
| Hover per rotor | 6.386 N / 4 ≈ 1.597 N | Symmetric level hover |
| Disk area | 4π(0.12954 m / 2)² ≈ 0.05272 m² | Four separate 5.1 inch disks |
| Nominal energy | 22.2 V × 1.4 Ah = 31.08 Wh | No discharge or reserve model |
| Opposite motor distance | 245 mm | Symmetric template with radius 122.5 mm |

See tests/release.mjs and tests/engineering.test.ts. Compare predictions only against the exact assembly, conditions and measurements. No motor test curve or flight time is inferred from KV. For the modeling limits see [Engineering](engineering.md).

## Physical validation worksheet

Save a named revision before recording results. Use Test → Test records → Start a comparison. The prediction is supplied when available. Record the actual result separately. Record the scale or instrument, units, resolution, revision, configuration, method, environmental conditions and observed variability. Repeat and document discrepancies, including unmodeled hardware and wiring. Check geometry and connector assignments against the as-built assembly. No physical tests have been conducted as part of this software release.

## Local review

Use npm run build and npm run preview. Verify the examples, 3D view, Wire and Power, download the drawing in Documentation and reload the project. Review the silent [walkthrough](../public/studio-tour.mp4) and [link preview](../public/studio-preview.png). The walkthrough uses timed screen captures from Chrome. The project and other edits stay in this browser. Back up before changing origin.

Publication is pending owner approval. Review asset rights including the supplied Osmo artwork before publication. Replace the provisional GitHub Pages URL in index.html if the final origin differs. Verify social card fetching, Safari, physical phones, offline reload and HTTPS on the actual host before advertising a public link.
