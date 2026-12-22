# LinkedIn draft

What happens to a drone design when you change a single component?

I built DRONELAB to follow those changes across a parts list, 3D assembly, wiring diagrams and preliminary performance calculations. The beta runs locally in a browser using TypeScript, React, Three.js and IndexedDB.

One detail I caught while checking a reference quad was surprisingly small. Rounding motor coordinates to whole millimeters changed the modeled wheelbase. I moved rounding to the display and added a regression test against the published 245 mm diagonal.

The attached walkthrough shows how a short design brief becomes a build you can inspect and revise. My next step is to compare predictions against physical measurements on a documented assembly.

If you work on hardware integration, which checks would you want to see before committing to a parts order?

#AerospaceEngineering #Robotics #SystemsEngineering

## Portfolio entry

**DRONELAB | UAV systems integration**

- Developed a browser-based UAV design studio linking catalog selection, 3D assembly, wiring, cost and preliminary performance analysis.
- Implemented local project history and engineering reports with explicit separation of estimates and observations.
- Added automated checks for geometry, mass, electrical compatibility and persistence, including reference comparisons and browser workflows.

## Interview demo

Start with Freestyle. Show the estimated mass and its source. Explain the difference between a reference comparison and measurement. Compare the smaller battery alternative, including the capacity tradeoff. Export a drawing and show how a saved revision can be recovered. Explain the limits of rule-based matching and the assumptions behind hover analysis.
