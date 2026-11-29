import test from "node:test";
import assert from "node:assert/strict";
import {CarHeadlights,beamSettings,nextHeadlightMode} from "../frontend/src/viewer/carHeadlights.ts";
test("automatic dipped beams only at night; manually selected beams available by day",()=>{
 assert.equal(beamSettings("auto",0,true,false).active,false);
 assert.equal(beamSettings("auto",1,true,false).active,true);
 assert.equal(beamSettings("high",0,true,false).active,true);
 assert.equal(beamSettings("off",1,true,false).active,false);
 assert.equal(beamSettings("high",1,false,false).active,false);
 assert.equal(beamSettings("high",1,true,true).active,false);
 let m="auto" as const;assert.equal(nextHeadlightMode(m),"low");assert.equal(nextHeadlightMode("low"),"high");assert.equal(nextHeadlightMode("high"),"off");assert.equal(nextHeadlightMode("off"),"auto");
});
test("two bounded forward beams with different range and vertical aim",()=>{
 const rig=new CarHeadlights();
 rig.update("low",1,true,false);const low=rig.lights[0];assert.equal(low.distance,65);assert(low.target.position.z<low.position.z);assert(low.target.position.y<low.position.y);assert.equal(low.castShadow,false);
 rig.update("high",1,true,false);assert.equal(low.distance,140);assert(low.intensity>2000);rig.update("high",1,true,false,1);assert(low.intensity<500);
 rig.update("off",1,true,false);assert.equal(low.intensity,0);assert.equal(rig.group.visible,false);rig.dispose();assert.equal(rig.group.children.length,0);
});
