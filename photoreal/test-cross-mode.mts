import test from "node:test";import assert from "node:assert/strict";
import {renderBudget} from "../frontend/src/viewer/motion.ts";
import {driveCar,initialDrive} from "../frontend/src/viewer/car.ts";
test("graphics budget survives invalid device metrics and caps pixels",()=>{const r=renderBudget(4000,4000,4,"auto",0,true);assert.ok(r.ratio*r.ratio*16000000<=1600000.001);assert.ok(Number.isFinite(renderBudget(NaN,0,NaN,"auto",NaN,true).ratio));});
test("vehicle survives invalid touch and gearbox input",()=>{const r=driveCar({x:1,z:2,yaw:0,speed:NaN,steer:0,...initialDrive,gear:99},{throttle:NaN,steer:NaN,brake:false,boost:false},.016,()=>false);assert.ok(Object.values(r).every(Number.isFinite));assert.equal(r.gear,1);});

import {withSceneExposure,SCENE_EXPOSURE} from "../frontend/src/viewer/worldLook.ts";
import {AVATAR_STYLES,normalizeAvatar} from "../frontend/src/viewer/avatarProfile.ts";
test("separate scene exposure restores world setting even on render failure",()=>{const r={toneMappingExposure:.27};for(const scene of ["garage","stadium","interior"] as const){assert.equal(withSceneExposure(r,scene,()=>r.toneMappingExposure),SCENE_EXPOSURE[scene]);assert.equal(r.toneMappingExposure,.27);assert.throws(()=>withSceneExposure(r,scene,()=>{throw Error("GPU");}));assert.equal(r.toneMappingExposure,.27);}});
test("character styles preserve the validated profile contract",()=>{assert.equal(Object.keys(AVATAR_STYLES).length,4);for(const p of Object.values(AVATAR_STYLES))assert.deepEqual(normalizeAvatar(p),p);});
