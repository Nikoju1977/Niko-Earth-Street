import test from "node:test";import assert from "node:assert/strict";import {walkable,walkStep} from "../frontend/src/viewer/interiorPlan.ts";
test("spawn, outer walls, furniture and door openings",()=>{assert(walkable(-1.3,4.2));assert(!walkable(-4,0));assert(!walkable(-2.95,2.5));assert(!walkable(0,1.4));assert(walkable(0,-.85));assert(walkable(2.65,-1.6));});
test("collision stops movement and permits free motion",()=>{const p=walkStep(-.4,1.5,.1,0);assert.equal(p.x,-.4);const q=walkStep(-1.3,4.2,0,-.1);assert(q.z<4.2);});
