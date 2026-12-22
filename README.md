# DRONELAB | UAV Engineering Studio

**0.1.0 beta ? Local review**

Describe a civilian drone, compare hardware, inspect the assembly and trace electrical connections. The local rules engine works in the browser without a backend, accounts or AI services.

![Freestyle quadcopter in the Studio](docs/assembly-beta.png)

[Watch the silent walkthrough](public/studio-tour.mp4) ? [Reference case and validation worksheet](docs/BETA.md) ? [Studio workflows](docs/STUDIO_UPGRADES.md)

See [Design](docs/design-beta.png) and the [exploded assembly](docs/exploded-beta.png).

Choose **Try an example build** on Design. Rotate a freestyle quad, indoor racer or survey hexacopter, then review the proposed parts. Creating a build saves an independent project. The optional inspection example is synthetic.

## System architecture

```mermaid
flowchart LR
    A[Design brief] --> B[Local rules and catalog]
    B --> C[Editable proposal]
    C --> D[Validated project graph]
    D <--> E[IndexedDB and revisions]
    D --> F[Placement and power paths]
    F --> G[Three.js assembly and SVG diagrams]
    D --> H[Physics and validation]
    H --> I[Reports and comparisons]
    D --> I
```

| Wiring review | Performance |
| --- | --- |
| ![Local wiring graph](docs/wire-beta.png) | ![Engineering calculations](docs/performance-beta.png) |

### Start from an idea

Describe a drone on the opening screen, in the empty workbench or under Projects, using Start from an idea. Review the suggested models and quantities, then choose Create this build. The project saves separately with your brief. Documentation keeps the parts list and manufacturer links.

The local planner combines platform geometry, use-case terms, requested equipment and named catalog products. Review the editable stack, change counts, switch models or add a requirement. A requirement represents hardware that still needs to be selected. Stock configurations remain optional for relevant prompts. The planner cannot validate every natural-language constraint, verify stock or certify a build.

See [Studio workflows](docs/STUDIO_UPGRADES.md) for build comparisons, pricing, inspection, engineering studies and recovery.

### Run locally

Use Node.js 24 and npm. Run `npm ci --ignore-scripts`, then `npm run dev`. The base URL opens the landing page. Create or open a build to use the Studio. The project menu supports named projects, type selection, duplication, revisions and import.

Use the top switcher to move between Design, Open studio and Projects. Open Build summary in the Assembly sidebar for mass, power and parts metrics. Choose Assembly and select a component to inspect its read-only ratings. Compare offers replacements. Catalog can be filtered by supplier and category. Unavailable metrics are omitted. Open Data & assumptions in Performance for source links. Drag to orbit the illustrative 3D assembly or choose Plan. Switch between Assembled and Exploded, filter labels by hardware or electrical parts, and use the cable button to toggle routes. Use 3D in Catalog to inspect a model. These models represent component families and are not dimensioned CAD. Select a route in Wire or Power to inspect endpoints and available manufacturer drawings. Unverified connections need review against both manuals.

Wire is the editable source of supply and signal assignments. Power shows the supply paths only. Both pages provide zoomable 2D diagrams, component tracing and a separate Connection schedule tab. Pinch on a trackpad to zoom the map, drag to pan, or use Reset diagram to fit the project again. Select a row for details or expand Edit connections in Wire to update assignments. The safety reminder appears once per project in this browser and can be reopened with the shield button. Read the matching manufacturer drawings before handling hardware. Documentation exports a parts CSV and project report.

Projects autosave to IndexedDB on this origin. Clearing site data removes them. Export JSON backups before changing browser, hostname or port. Avoid concurrent editing in multiple tabs. No accounts, telemetry, paid services or remote project storage.

Open Projects → Revisions to save a named snapshot including wiring and test data. Restoring replaces the current state and can be undone during the session. Deleting a project removes its local revisions. Export an individual revision or use the project archive to include history. Plain project JSON contains the current state only.

### Engineering workflow

From Projects choose Create inspection example for an independent illustrative project. Review missing specifications in Verify. Edit installed parts and ports in Assembly, connect them in Wire and explore operating assumptions in Performance. Use Test to record observations and Documentation for reports. This example has no flight-test evidence.

Production builds cache the application shell, catalog and assets on HTTPS or localhost. Allow the first online load to finish before reopening offline on the same origin. Clearing site data removes the cache and local designs.

Read the [architecture](docs/ARCHITECTURE.md), [catalog format](docs/COMPONENT_CATALOG.md), [models](docs/ENGINEERING_MODELS.md), [rules](docs/VALIDATION_RULES.md), [testing guide](docs/TESTING.md) and [limitations](docs/LIMITATIONS.md).

### Development and deployment

Run `npm ci --ignore-scripts`, `npm run dev` and `npm run typecheck` with Node 24.

- `npm test` runs Node engineering tests. `npm run lint` runs Biome.
- `npm run build` runs strict TypeScript and Vite. Serve dist/ at an HTTPS static origin with a dedicated origin preferred for local data isolation. Relative assets support subpaths.
- Run `npx vite preview` and then `python tests/smoke.py` in another terminal with Python Playwright and port 4173 free. Set CHROMIUM_PATH or use system Chromium, Windows Chrome or Edge, or Playwright’s installed Chromium.
- src/model.ts contains Zod schemas, the initial catalog and pure analysis routines. src/main.tsx coordinates React views, edits, history and IndexedDB. src/Parallax.tsx adapts the [Osmo](https://www.osmo.supply/) opening sequence using GSAP, ScrollTrigger and Lenis. The supplied landscape layers are served from public/osmo. src/Orbit.tsx renders the illustrative Three.js model, and src/Airframe.tsx renders SVG geometry. src/Tests.tsx compares measured and predicted power. src/style.css defines themes and layout.

Read [engineering notes](docs/engineering.md), [status](IMPLEMENTATION_STATUS.md), [roadmap](ROADMAP.md), [contributing](CONTRIBUTING.md) and [security](SECURITY.md). Original code is available under the [ISC license](LICENSE). Dependencies retain their own licenses.
