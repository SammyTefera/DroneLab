# Preliminary models

Unless stated otherwise examples below are synthetic checks in tests/engineering.mjs. SI analysis uses kg, m, N and seconds. The project stores grams, mm, angular degrees, static gf, V, A and Ah. Conversion scales are in physics.units. Coordinates are +X right, +Y forward, +Z up. SVG inverts Y. Three maps to (x,z,−y). Stored coordinates are schematic placements, including origin defaults. Verify actual locations.

| Model | Definition and example | Applicability |
|---|---|---|
| Mass and CG | M = Σm, c = Σ(mr)/M. 1 kg at 0 and 3 kg at 0.2 m yield 0.15 m. | All individual masses needed for CG. A bundled kit total may exist separately. |
| Inertia | For each axis sum m[(b²+c²)/12 + d²] with perpendicular dimensions b,c and center distance d from the axis. Two 0.1 m, 1 kg cubes centered at x = ±0.1 m give Iyy = 0.02333 kg m². | Axis-aligned uniform boxes only. No products of inertia. |
| XY gap | Center distance minus sum of radii. Two 0.2 m disks 0.3 m apart leave 0.1 m. | Static projected geometry. No flex or dynamic clearance. |
| Weight and hover | W = mg, T = W/N. At 2 kg, g = 9.81 m/s² and N = 4, W = 19.62 N and T = 4.905 N. Default g = 9.80665. | Symmetric equal load assumed. Legacy static ratio divides entered total gf by grams under standard gravity. No inference from KV. |
| Disks | A = ΣπR², loading W/A. Four 200 mm props give 0.12566 m² and 156.13 N/m² at 19.62 N. | Matching motor centers, upright separated disks, no coaxial interference. |
| Hover | v = √(W/(2ρA)), ideal power Wv. Previous case at 1.225 kg/m³ gives about 7.98 m/s and 156.6 W. | Steady ideal actuator disk. No profile, interaction, transmission or electrical losses. |
| Atmosphere | Direct density or p/(287.05 T) using Pa and K. 86115 Pa at 300 K gives 1 kg/m³. | Dry air, no weather inference. |
| Drag | D = ρV²CdA/2, power DV. At 1.225 kg/m³, 10 m/s and 0.1 m² the results are 6.125 N and 61.25 W. | Constant drag area. No CFD or addition to hover input. |
| Tip speed and Reynolds | 2πR RPM/60 gives 0.628 m/s for R=0.1 m at 60 RPM. Re = ρVL/μ gives 1,225,000 for the drag example at 1 m and 0.00001 Pa·s. | Rotation only and a single reference length. |
| Measured series | Linear interpolation y₀+(x−x₀)(y₁−y₀)/(x₁−x₀). (10,100),(20,200) give 150 at 15. Thrust efficiency T/P in N/W. Shaft power τω at 60 RPM and 1 N m is 2π W. Divide by 20 W input for efficiency 0.314. | Exact names, nominal test voltage and ESC when supplied. Reject duplicate thrust and extrapolation. User imports are unverified. |
| Battery | E = V Ah. 22.2 V × 5 Ah = 111 Wh. t = 60 E f/P minutes. 100 usable Wh and 200 W yield 30 min. | Performance requires explicit usable fraction. Legacy direct DC estimate uses 80%. No discharge curve, sag or reserve stacking. |
| Rails | Full V = series count × cell maximum. 6 × 4.2 = 25.2 V. Sum known amps, margin = limit − demand, utilization = 100 demand/limit. 4 A on a 3 A rail means −1 A. P = VI. | Unknown branches suppress complete totals. Converter input Pout/η, Iin = Pin/Vin. 20 W at 80% from 10 V draws 2.5 A. Distributor passes current through. |
| Wiring | IR drop and I²R loss at 4 A and 0.05 Ω round trip yield 0.2 V and 0.8 W. | User-provided loop resistance at operating temperature. No thermal sizing. |
| Residual | Measured − predicted. Absolute percentage = 100 times absolute residual divided by absolute measured value, unavailable at zero. Pairs (3,0),(1,5) give MAE 3.5 and RMSE √12.5 W. | Paired observations only. No statistical certification. |

Sensitivity uses 21 positive samples up to the selected bound without writing to storage. No manufactured confidence intervals. Payload varies disk loading, never an unsupported endurance curve.
