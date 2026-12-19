# Local components

The working catalog contains 903 choices, including 865 directory names across 23 roles. These are not 903 validated engineering definitions. Zero records were independently verified end to end for all fields in this implementation. Some records include partial specifications and URLs, others include a name alone. Nominal capacity and diameter extracted from model names require manual checking. Synthetic examples are never test evidence.

Part.kind selects the primary editor and role refines it. Ratings are nullable, spec contains optional dimensions and electrical parameters, terminals contain IDs, direction, interface, plug label, logic voltage, pin names and required flag. Project measurements are overrides. Manufacturer links are selected by trusted catalog lookup. The two full-size Pixhawk 6C entries use a subset of the [Holybro port drawing](https://docs.holybro.com/autopilot/pixhawk-6c/pixhawk-6c-ports) for POWER1 and TELEM1, checked 2026-12-17. These are compound connectors. Check the original drawing for orientation and revisions. No generic plug compatibility follows.

Create a custom component, edit Placement and specifications and Ports in Assembly, then use Save to catalog. Local catalog imports custom JSON arrays matching model.part with origin User and no wiring, or simple unquoted CSV with header `name,kind,mass_g,volts,amps`. Use Frame, Controller, Motor, Battery, Camera, Propeller or Load. Empty numbers stay null. Up to 128 rows, 500 KB. Preview errors prevent batch commit. The stored library is independent of installed copies.

Performance JSON uses the strict dataset.ts schema. Required fields are motor, propeller, voltageV, conditions, source and points. Optional esc is an exact model name. Each of 2–500 points requires thrustN and electricalPowerW. Optional currentA, torqueNm, rpm and throttlePercent must refer to the same operating point. No default measured curves are provided.

Contributors should include manufacturer, part number, revision, exact variant, document URL, section, access date, test setup, units and license. Add a regression fixture and retain earlier snapshots when updating ratings. Per-field provenance and catalog version pinning remain incomplete.

## Product page references

The Dec 19, 2026 snapshot in src/productFacts.json matches all five supplier storefront feeds to the URLs in src/products.json. The Published metrics view includes 2,374 extracted specification lines for 735 of 865 directory listings. The other 130 retain product links. Coverage is by listing, not a count of verified models. Lines may refer to options or bundled accessories. Supplier descriptions have not been independently measured or exhaustively checked.

178 entries have a parsed mass from an explicit gram weight. The extraction excludes shipping metadata and filters ambiguous bundles and conflicting weights. Previous catalog masses take precedence. Saved snapshots with a missing mass can explicitly apply the new value in Assembly. Display-only reference text never supplies electrical limits, pin assignments or geometry to calculations. Review the linked product revision before relying on a value.
