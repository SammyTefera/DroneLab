# Validation guide

checks.validate returns rule, status, affected IDs and explanation. Filter Verify by status, rule or model. The original project checks remain separately labeled. Schema errors reject writes before analysis.

| Rule | Interpretation |
|---|---|
| Data.mass / Data.source | Present mass vs unknown. Review source and revision independently. |
| Mechanical.clearance | Compare minimum XY gap to clearance in mm. Touching fails. Missing geometry or unsupported airframe is unknown. |
| Mechanical.bounds / envelope | Missing sizes unknown. Rotated boxes unknown. Axis-aligned intersection warns, separation passes the simplified check. |
| Mechanical.shaft / mount / hole | Compare paired scalar dimensions within 0.001 mm. Missing pairs unknown. Pattern geometry and press fits require independent review. |
| Electrical.source / multiple | Missing source unknown. Multiple distinct feeds fail. Cycles rejected on import and edit. |
| Electrical.required / conflict / can | Missing required port or multiple drivers at one input fail. CAN termination requires review. |
| Electrical.current | Known overload fails even with other loads missing. No complete pass with unknown branches or limit. |
| Electrical.voltage | Known high or low excursions fail. Missing bounds prevent a complete pass. |
| Electrical.logic / connector / pinout | Unequal documented labels or levels fail the equality test. Missing data unknown. User mappings require review. |
| Electrical.wire | Reports fixed-resistance drop and loss for review. |
| Performance.hover / area / ratio / energy / power / ideal | Missing or unsupported data produce unknowns. |

Verify is deterministic for the same snapshot. A pass applies only to the named test. The checklist does not change results. No universal airworthiness score.
