import test from "node:test";
import assert from "node:assert/strict";
import {makeGarageStudio,showroomDistance} from "../frontend/src/viewer/garageStudio.ts";
test("showroom geometry bounded and finite, resources disposable",()=>{
 const studio=makeGarageStudio();assert(studio.group.children.length<=40);
 for(const o of studio.group.children){assert(o.position.toArray().every(Number.isFinite));}
 studio.dispose();assert.equal(studio.group.children.length,0);
});
test("camera framing stays finite on extreme aspect ratios",()=>{
 for(const a of [0,.15,.4,1,1.78,4,NaN,Infinity])assert(Number.isFinite(showroomDistance(a))&&showroomDistance(a)>=8.7);
 assert(showroomDistance(.4)>showroomDistance(1.78));
});
