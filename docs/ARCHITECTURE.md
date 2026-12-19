# Architecture

React owns one active Project. The hash switches Design, Open studio and Projects. Studio navigation and ephemeral selection stay in main.tsx. Rendering the homepage does not instantiate an assembly. No API or login is needed. Inter, the catalog, WebP layers and lazy Orbit chunk are local.

## Storage and identity

The project UUID is the IndexedDB key. The legacy version 1 envelope is retained. projects.migrate validates it before recording schemaVersion 2. Additive fields are optional for older snapshots. Unknown shapes or fields are rejected. Projects inline rating snapshots, placements and user annotations. Part.id identifies an installed component. Part.name and origin identify its model, alias labels an instance. A copied project remaps component and connection IDs. Custom definitions have a separate local IndexedDB store. Editing a copy cannot alter the shared definition.

Project edits go through strict parsing, timestamping, bounded session history and a database transaction. The UI reports saved only for the exact snapshot that completed. Invalid records are left in storage. Revisions use compound keys and immutable project data. Revisions can be exported alone or in an archive with the project. Archive imports use one transaction and a fresh project key. Ordinary JSON imports do not bring history. Local storage holds small preferences, last project and notice acknowledgements.

## Engineering flow

Legacy source and controller links are part.from and part.signal. Explicit port edges live in project.connections. wires.paths derives schedule rows and routes. Validation checks IDs, direction and types. Port coordinates for wiring are separate from physical XYZ. disconnect removes links during component removal or conservative replacement. model.analyze computes legacy results. checks.distribution evaluates typed and legacy power branches. physics.flight computes supported metrics, bench.empirical matches a dataset, checks.validate emits structured results. report.ts consumes those projections. No saved chart samples or scores.

## Production

The npm build invokes offline.mjs after Vite. A SHA-256 digest of paths and bytes identifies the cache under the registration scope. The browser installs a complete replacement before activation, cleans only older caches for this scope, and serves local navigation from index.html. Close older tabs to let an update activate. Browser eviction can remove caches or local projects. Export backups.
