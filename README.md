# DroneLab
Open-source UAV hardware integration and engineering validation platform

## DRONELAB · UAV Engineering Studio

Build smarter. Fly better.

A browser-local multirotor workbench for inspecting a preliminary assembly, tracing direct power connections and documenting assumptions. The initial inspection quad is synthetic. Never use these estimates as flight approval.

![Build view of the synthetic inspection quad](docs/studio.png)

### Run locally

Use Node.js 24 and npm. Run `npm ci --ignore-scripts`, then `npm run dev`. Open the printed localhost URL. Use the project name menu to create a blank quad, hex or octo, try a template, duplicate a project or import a backup. Select a component to edit its properties and save the component before switching selections. Use Wire to connect DC loads, then check Power and Verify. Documentation exports a CSV bill of materials and a plain-text report.

Projects autosave to IndexedDB on this origin. Clearing site data removes them. Export JSON backups before changing browser, hostname or port. Avoid concurrent editing in multiple tabs. No accounts, telemetry, paid services or remote project storage.

### Development and deployment

- `npm test` runs Node engineering tests. `npm run lint` runs Biome.
- `npm run build` runs strict TypeScript and Vite. Serve dist/ at an HTTPS static origin with a dedicated origin preferred for local data isolation. Relative assets support subpaths.
- Run `npx vite preview` and then `python tests/smoke.py` in another terminal with Python Playwright, Chromium at /usr/bin/chromium and port 4173 free.
- src/model.ts contains Zod schemas, the initial catalog and pure analysis routines. src/main.tsx coordinates React views, edits, history and IndexedDB. src/Airframe.tsx renders SVG geometry. src/Tests.tsx compares measured and predicted power. src/style.css defines themes and layout.

Read [engineering notes](docs/engineering.md), [status](IMPLEMENTATION_STATUS.md), [roadmap](ROADMAP.md), [contributing](CONTRIBUTING.md) and [security](SECURITY.md). Original code is available under the [ISC license](LICENSE). Dependencies retain their own licenses.
