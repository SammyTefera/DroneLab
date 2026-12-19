# Local profile

Run `node tests/profile.ts`. Windows x64, 12 logical processors, Node 24.12.0 native TypeScript execution. Synthetic 100 components, 200 UART connections and five observations. One warmup then 20 timed runs per operation. Sorted samples 11 and 19 give upper median and nearest-rank p95.

|Operation|Median ms|p95 ms|
|---|---:|---:|
|Validation|1.435|1.744|
|Paths|0.243|0.286|
|Flight|0.015|0.017|
|Report text|1.799|2.098|
|Project parse|0.865|1.498|
|Clone three snapshots|1.382|1.797|

These CPU measurements exclude DOM rendering, IndexedDB writes and startup. Chrome 159 was used separately for functional testing. Three.js is loaded on demand. Large bundles remain a first-load concern. Profile catalog rendering, sustained diagram interactions and multi-revision storage before deciding on virtualization or workers.
