# Engineering scope

> Historical baseline. See [current acceptance status](DEVELOPMENT_PROGRESS.md) for subsequent changes including offline support, project archives and the local catalog.


All quantities are entered assumptions unless explicitly attributed. A dash denotes an unknown or inapplicable result. Values display rounded to two decimals. The model uses grams, millimeters, nominal DC volts, amperes and ampere-hours.

## Reference assembly

The synthetic quad has a 410 g frame, 560 g battery, 42 g controller, 132 g camera and four 85 g motors with 18 g propellers. Total mass is 1556 g. Center of gravity is the vector sum of mass times position divided by total mass. The camera at Y = 75 mm shifts Y CG by 6.36 mm. Origin is frame center, +Y forward, +X right. Z is an entered coordinate. Body artwork is schematic. The 3D preview uses motor and propeller XY positions, entered propeller diameters and illustrative body geometry. It does not model actual mounting heights or clearances. Repeated body parts may occupy the same display position. Use Assembly to select overlapping parts.

Minimum projected rotor gap equals center distance minus the sum of radii, minimized over all pairs. Adjacent centers 354 mm apart with 304.8 mm propellers give 49.2 mm. Zero counts as contact. No vertical offsets, deflection or frame collision model. Static thrust ratio uses entered installed thrust in gram-force divided by total mass in grams under standard gravity. Four 950 gf estimates give 2.44. Re-enter thrust for the actual motor, propeller and supply combination after any change. No performance curve or hover solution is inferred.

The direct-rail budget counts only loads assigned directly to a battery. Intermediate electronics suppress whole-project power and runtime estimates. The demo draws 20.8 A, giving 307.84 W at 14.8 V. Nominal energy is 14.8 × 6 = 88.8 Wh. Constant-load minutes equal 60 × 0.8 × Ah / A, or 13.85. The 80% allowance is illustrative. A disconnected load is excluded from its former rail and suppresses whole-project runtime. Estimates can remain visible with findings. Review Verify separately. No discharge curve, peak load, regulator, harness losses or charged-voltage analysis.

Test accepts predicted_W,measured_W decimal CSV from independent sources. Residual is measurement minus prediction. MAE averages absolute residuals. RMSE takes the square root of mean squared residual. Maximum error uses absolute magnitude. Absolute percentage error divides by measured watts only when nonzero. Two pairs (3,0) and (1,5) give MAE 3.5 and RMSE √12.5 W.

## Catalog provenance

- [Holybro Pixhawk 6C](https://docs.holybro.com/autopilot/pixhawk-6c/technical-specification) aluminum 59.3 g and plastic 34.6 g.
- [Holybro Pixhawk 6C Mini](https://docs.holybro.com/autopilot/pixhawk-6c-mini/technical-specification) Model A Current 42.4 g and Model B 46.8 g.

Both specifications list 6 V maximum input. This is an upper bound only. Minimum voltage, pinouts and current remain unknown. Six synthetic catalog entries represent the frame, motor, propeller, battery, controller and camera. No manufacturer images, measured datasets or datasheets are bundled.

## Idea-based projects

The local catalog in src/kits.ts records part and product links. Air65 and Air75 structure groups include hardware by subtracting named components from published dry mass. Propeller weights are per set divided by four. Battery mass is added once. Crazyflie stock weight already includes its battery. Add-on decks are counted once. DJI Neo is an integrated camera aircraft with an approximate takeoff mass, not an assembly recipe. The Neo diagram uses illustrative coordinates only.

An unchanged reference parts list uses the published assembly mass plus any separate pack or decks. The total is recomputed from individual ratings after component changes and is unknown if any mass is missing. Bundled weights cannot be used to calculate CG. Diagram positions are schematic. Direct electrical connections, static thrust, and runtime are not inferred from product names.

## Custom stacks and wiring

The supplier directory is a local snapshot of product names and canonical links from Holybro, Bitcraze, BETAFPV, FlyFishRC and RadioMaster. Product descriptions, manuals and images are not redistributed. Numeric fields are sparse. Some diameters and battery capacities are parsed from product titles. A subtotal of known mass is not an estimate of the complete vehicle. Assembly editing cannot supply missing ratings.

A custom project records the brief, platform, count and independent part IDs. Coordinates are schematic defaults unless otherwise identified. Each load can have one supply parent and a separate optional controller signal. The schema rejects circular supply paths and references to missing sources. Both diagrams are projections of this graph. The 3D view uses an orthographic projection with adjustable yaw and tilt. It does not represent physical cable lengths, routing, pad orientation or pin numbering. Unassigned loads need individual review. Verify motor order, connector keying, polarity and limits for the exact hardware revision.

Specific references include the [PX4 Pixhawk 6C guide](https://docs.px4.io/v1.15/en/assembly/quick_start_pixhawk6c), [Holybro PM02 V3](https://holybro.com/products/pm02-v3-12s-power-module), [Tekko32 F4 45A](https://holybro.com/products/tekko32-f4-45a-esc) and [Holybro X650 overview](https://docs.holybro.com/drone-development-kit/x650-development-kit/overview). Recommendations describe candidate interfaces. Neither these references nor the generated links confirm a custom assembly.
