# Verification

Run npm ci --ignore-scripts with Node 24. Run npm run typecheck, npm run lint, npm test and npm run build. For coverage run `node --experimental-test-coverage --test tests/*.mjs`. For browser testing run npm run preview on localhost port 4173 and in another shell install playwright==1.55.0 with pip, run python -m playwright install chromium and python tests/smoke.py. Use a disposable browser profile.

Local results on Windows with Node 24.12.0 and Chrome 159.0.8154.58

- Type check, Biome lint and production build passed. Vite warned about chunk size and ignored module directives.
- 44 Node tests passed, zero failed or skipped. tests/engineering.mjs covers benchmarks A through O including asymmetric CG, full pack voltage, converter demand, unknown mass, out-of-range interpolation and zero power. Synthetic data exercises graph and mechanical checks. tests/model.mjs and tests/studio.mjs cover existing project and studio behavior.
- Node coverage across loaded files including tests was 95.65% lines, 91.42% branches and 94.69% functions. Branch coverage was 90.58% in checks, 95.35% in physics, 97.27% in model and 96.77% in bench. Lower results include design 70%, report 79.55%, projects 84%, catalogIO 84.62% and wires 88.52%. Browser components are outside this measurement.
- Playwright smoke script passed including legacy storage opening, inspection project, edits, persistence, archive round trip, report download, catalog import, UART connection and offline reload/search. No hosted CI run. Quota failures, conflicting tabs, cache upgrades and comprehensive keyboard navigation remain unverified.
- Compared Design captures manually and reviewed selected studio and project screens. Animation timing varies. No automated visual baseline. See [control inventory](BUTTON_AUDIT.md).
