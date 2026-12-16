# Engineering scope

All quantities are entered assumptions unless explicitly attributed. A dash denotes an unknown or inapplicable result. Values display rounded to two decimals. The model uses grams, millimeters, nominal DC volts, amperes and ampere-hours.

## Reference assembly

The synthetic quad has a 410 g frame, 560 g battery, 42 g controller, 132 g camera and four 85 g motors with 18 g propellers. Total mass is 1556 g. Center of gravity is the vector sum of mass times position divided by total mass. The camera at Y = 75 mm shifts Y CG by 6.36 mm. Origin is frame center, +Y forward, +X right. Z is an entered coordinate. Body artwork is schematic.

Minimum projected rotor gap equals center distance minus the sum of radii, minimized over all pairs. Adjacent centers 354 mm apart with 304.8 mm propellers give 49.2 mm. Zero counts as contact. No vertical offsets, deflection or frame collision model. Static thrust ratio uses entered installed thrust in gram-force divided by total mass in grams under standard gravity. Four 950 gf estimates give 2.44. Re-enter thrust for the actual motor, propeller and supply combination after any change. No performance curve or hover solution is inferred.

A battery feeds only direct parallel loads. The demo draws 20.8 A, giving 307.84 W at 14.8 V. Nominal energy is 14.8 × 6 = 88.8 Wh. Constant-load minutes equal 60 × 0.8 × Ah / A, or 13.85. The 80% allowance is illustrative. A disconnected load is excluded from its former rail and suppresses whole-project runtime. Estimates can remain visible with findings. Review Verify separately. No discharge curve, peak load, regulator, harness losses or charged-voltage analysis.

Test accepts predicted_W,measured_W decimal CSV from independent sources. Residual is prediction minus measurement. MAE averages absolute residuals. RMSE takes the square root of mean squared residual. Maximum error uses absolute magnitude. Signed relative percent divides by measured watts only when nonzero. Two pairs (3,0) and (1,5) give MAE 3.5 and RMSE √12.5 W.

## Catalog provenance

- [Holybro Pixhawk 6C](https://docs.holybro.com/autopilot/pixhawk-6c/technical-specification) aluminum 59.3 g and plastic 34.6 g.
- [Holybro Pixhawk 6C Mini](https://docs.holybro.com/autopilot/pixhawk-6c-mini/technical-specification) Model A Current 42.4 g and Model B 46.8 g.

Both specifications list 6 V maximum input. This is an upper bound only. Minimum voltage, pinouts and current remain unknown. Six synthetic catalog entries represent the frame, motor, propeller, battery, controller and camera. No manufacturer images, measured datasets or datasheets are bundled.
