import test from "node:test";
import assert from "node:assert/strict";
import { promptName } from "../src/projects.ts";

test("mission summaries preserve hardware context and avoid collisions", () => {
 const brief = "I need a drone for inspecting long bridges with GPS and a video camera";
 assert.equal(promptName(brief, []), "Inspection drone");
 assert.equal(promptName(brief, [{name:"Inspection drone"}, {name:"Inspection drone (2)"}]), "Inspection drone (3)");
 assert.equal(promptName("Hexacopter for mapping with lidar", []), "Mapping hexacopter");
 assert.equal(promptName("Indoor FPV racing", []), "Racing drone");
 assert.equal(promptName("Underwater ROV", []), "Underwater ROV");
});
