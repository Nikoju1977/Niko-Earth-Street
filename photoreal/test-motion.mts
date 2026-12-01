import test from "node:test";import assert from "node:assert/strict";import {driveCar,initialDrive,engineTorque} from "../frontend/src/viewer/car.ts";import {stick,renderBudget} from "../frontend/src/viewer/motion.ts";
const initial={x:0,z:0,yaw:0,speed:0,steer:0,...initialDrive};const go={throttle:1,steer:0,brake:false,boost:false};const free=()=>false;
test("car accelerates, steers and brakes",()=>{let s=initial;for(let i=0;i<120;i++)s=driveCar(s,go,1/60,free);assert(s.speed>5&&s.z<0);const n=driveCar(s,{...go,steer:1},.05,free);assert(n.yaw<s.yaw);let b=n;for(let i=0;i<120;i++)b=driveCar(b,{...go,brake:true},1/60,free);assert.equal(b.speed,0);});
test("collision stops car before crossing",()=>{let s=initial;for(let i=0;i<600;i++)s=driveCar(s,go,1/60,(_,z)=>z< -2);assert(s.z>=-2);assert(s.speed<.1);});
test("reverse and joystick",()=>{const s=driveCar(initial,{...go,throttle:-1},.05,free);assert(s.z>0);assert.deepEqual(stick(.01,.01),{x:0,y:0});const j=stick(2,2);assert(Math.abs(Math.hypot(j.x,j.y)-1)<1e-8);});
test("pixel budget",()=>{const b=renderBudget(1920,1080,3,"detail",0,true);assert(1920*1080*b.ratio*b.ratio<=1600001);assert(renderBudget(800,600,2,"auto",3,false).ratio<renderBudget(800,600,2,"auto",0,false).ratio);});

test("V8 torque curve and automatic transmission",()=>{assert.equal(engineTorque(4500),850);assert(engineTorque(6500)<850);let s=initial;const gears=new Set();for(let i=0;i<3600;i++){s=driveCar(s,go,1/60,free);gears.add(s.gear);assert(s.rpm>=850&&s.rpm<=6500);assert(Number.isFinite(s.speed));}assert(gears.size>=3);assert(s.speed<=61.1);});
