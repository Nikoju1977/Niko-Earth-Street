import test from "node:test";import assert from "node:assert/strict";
import {newDamage,impact,tickDamage,health,driveFactor,repairDamage} from "../frontend/src/viewer/carDamage.ts";
import {driveCar,initialDrive} from "../frontend/src/viewer/car.ts";
test("no fake damage on missing map or parking contact",()=>{const d=newDamage();assert.equal(impact(d,30,"unknown"),d);assert.equal(impact(d,1,"decor"),d);});
test("progressive impacts and cooldown",()=>{let d=impact(newDamage(),30,"decor");assert(d.front>0&&d.rear===0&&health(d)<100&&driveFactor(d)<1);assert.equal(impact(d,30,"decor"),d);for(let i=0;i<10;i++)d=tickDamage(d,.1);d=impact(d,-30,"traffic");assert(d.rear>0&&d.count===2);});
test("swept collision stops car and reports actual impact speed",()=>{let hit=0;const r=driveCar({x:0,z:0,yaw:0,speed:30,steer:0,...initialDrive},{throttle:1,steer:0,brake:false,boost:false},.05,()=>true,v=>hit=v);assert.equal(r.speed,0);assert(hit>29);assert.equal(r.z,0);});
test("severe repeated impacts can disable engine",()=>{let d=newDamage();for(let j=0;j<4;j++){d=impact(d,60,"decor");for(let i=0;i<10;i++)d=tickDamage(d,.1);}assert.equal(driveFactor(d),0);assert.equal(health(d),0);});

import {initialSuspension,suspensionPose} from "../frontend/src/viewer/vehicleSuspension.ts";
test("sprung body pitches under braking and rolls while cornering without unbounded excursions",()=>{const s=initialSuspension();const a=suspensionPose(s,10,0,.1);assert(a.pitch>0);const b=suspensionPose(a,7,1,.1);assert(b.pitch<a.pitch&&b.roll>0);let q=b;for(let i=0;i<100;i++)q=suspensionPose(q,60,1,.1);assert(Math.abs(q.pitch)<=.042&&Math.abs(q.roll)<=.0361&&q.heave>=-.018);for(let i=0;i<100;i++)q=suspensionPose(q,0,0,.1,true);assert(Math.abs(q.pitch)+Math.abs(q.roll)+Math.abs(q.heave)<1e-8);assert.deepEqual(suspensionPose(s,NaN,0,.1),s);});

test("agent repair restores all damage fields and invalid engine state cannot allow full power",()=>{const d=impact(newDamage(),60,"decor");const r=repairDamage(d);assert.deepEqual(r,newDamage());assert.notEqual(r,d);assert(d.engine>0);assert.equal(driveFactor(r),1);assert(Number.isFinite(health({...d,front:NaN})));assert.equal(driveFactor({...d,engine:NaN}),0);});
