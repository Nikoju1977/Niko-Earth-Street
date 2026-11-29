import test from "node:test";import assert from "node:assert/strict";
import {renderBudget} from "../frontend/src/viewer/motion.ts";
import {driveCar,initialDrive} from "../frontend/src/viewer/car.ts";
test("graphics budget survives invalid device metrics and caps pixels",()=>{const r=renderBudget(4000,4000,4,"auto",0,true);assert.ok(r.ratio*r.ratio*16000000<=1600000.001);assert.ok(Number.isFinite(renderBudget(NaN,0,NaN,"auto",NaN,true).ratio));});
test("vehicle survives invalid touch and gearbox input",()=>{const r=driveCar({x:1,z:2,yaw:0,speed:NaN,steer:0,...initialDrive,gear:99},{throttle:NaN,steer:NaN,brake:false,boost:false},.016,()=>false);assert.ok(Object.values(r).every(Number.isFinite));assert.equal(r.gear,1);});
