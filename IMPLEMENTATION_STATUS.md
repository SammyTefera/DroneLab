# Studio update

> Historical baseline. See [current acceptance status](docs/DEVELOPMENT_PROGRESS.md) for subsequent changes including offline support, project archives and the local catalog.


The landing page and workbench have separate hash routes. The planner creates editable custom stacks, supports 24 platform options including Custom, and retains optional reference aircraft. The 903 catalog rows include 865 supplier listings, plus reference parts and synthetic examples. Listings can overlap across suppliers or variants. Catalog names and links are a local snapshot. Category labels are inferred and may need correction. Many listings have no published ratings captured in the app.

The assembly inspector displays available metrics without numeric editing. Wire and Power share a project connection graph with a zoomable 2D diagram and numbered legend. The simulator does not solve converter losses, multi-source loads, wire sizing, or signal protocols. Diagrams are conceptual, not manufacturing instructions. Views use schematic shapes. Specialized platforms share simplified geometry. There is no flight certification, remote storage or multi-tab conflict resolution.

Named revisions are stored per project in IndexedDB v2. The upgrade preserves v1 projects. Restore validates the snapshot and uses session undo. Browser smoke coverage includes upgrade, persistence, restore, undo and import isolation. The project schema accepts older backups. New platform, signal and component fields may prevent opening a new backup in an older release.

The studio includes GSAP assembly transitions, projected labels, optional routing overlays and standalone catalog previews. Models share procedural geometry. Enclosures are illustrative on rotor frames. Wire and Power show source and destination details, with top-view socket highlights for mapped Pixhawk 6C connections. Cable paths illustrate assignments only. They do not verify solder pads or connector compatibility.
