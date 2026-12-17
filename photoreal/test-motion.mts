import test from "node:test";import assert from "node:assert/strict";import {driveCar,initialDrive,engineTorque} from "../frontend/src/viewer/car.ts";import {stick,renderBudget} from "../frontend/src/viewer/motion.ts";
const initial={x:0,z:0,yaw:0,speed:0,steer:0,...initialDrive};const go={throttle:1,steer:0,brake:false,boost:false};const free=()=>false;
test("car accelerates, steers and brakes",()=>{let s=initial;for(let i=0;i<120;i++)s=driveCar(s,go,1/60,free);assert(s.speed>5&&s.z<0);const n=driveCar(s,{...go,steer:1},.05,free);assert(n.yaw<s.yaw);let b=n;for(let i=0;i<120;i++)b=driveCar(b,{...go,brake:true},1/60,free);assert.equal(b.speed,0);});
test("collision stops car before crossing",()=>{let s=initial;for(let i=0;i<600;i++)s=driveCar(s,go,1/60,(_,z)=>z< -2);assert(s.z>=-2);assert(s.speed<.1);});
test("reverse and joystick",()=>{const s=driveCar(initial,{...go,throttle:-1},.05,free);assert(s.z>0);assert.deepEqual(stick(.01,.01),{x:0,y:0});const j=stick(2,2);assert(Math.abs(Math.hypot(j.x,j.y)-1)<1e-8);});
test("pixel budget",()=>{const b=renderBudget(1920,1080,3,"detail",0,true);assert(1920*1080*b.ratio*b.ratio<=1600001);assert(renderBudget(800,600,2,"auto",3,false).ratio<renderBudget(800,600,2,"auto",0,false).ratio);});
test("automatic mobile keeps edges sharper under load without changing the peak budget or smooth mode",()=>{
  const w=320,h=658,dpr=4.5;
  const steps=[0,1,2,3,4].map(q=>renderBudget(w,h,dpr,"auto",q,true));
  assert.equal(steps[0].ratio,1.15);
  assert.equal(Math.floor(steps[4].ratio*w),209);
  assert(Math.floor(steps[4].ratio*h)>Math.floor(1.15*.48*h));
  assert(steps.every((s,i)=>!s.shadow&&s.ratio*s.ratio*w*h<=1050000&&(!i||s.ratio<steps[i-1].ratio)));
  assert.equal(renderBudget(w,h,dpr,"smooth",4,true).ratio,.48);
  assert.equal(renderBudget(w,h,dpr,"auto",4,false).ratio,1.75*.48);
  assert(renderBudget(4000,4000,4,"auto",4,true).ratio**2*16000000<=1050000.001);
});

test("V8 torque curve and automatic transmission",()=>{assert.equal(engineTorque(4500),850);assert(engineTorque(6500)<850);let s=initial;const gears=new Set();for(let i=0;i<3600;i++){s=driveCar(s,go,1/60,free);gears.add(s.gear);assert(s.rpm>=850&&s.rpm<=6500);assert(Number.isFinite(s.speed));}assert(gears.size>=3);assert(s.speed<=61.1);});

import {buildGlobeProjection} from "../frontend/src/viewer/globeProjection.ts";
test("ASCII globe caches bounded projected cells and invariant lighting",()=>{
 for(const size of [320,640,1040]){
  const p=buildGlobeProjection(size),cols=Math.max(36,Math.min(96,Math.round(size/9)));
  const rows=Math.floor(size/(size/cols*1.45));
  assert(p.cells.length>0&&p.cells.length<=cols*rows);
  assert(p.cells.every(c=>Object.values(c).filter(v=>typeof v==="number").every(Number.isFinite)));
  assert(p.cells.every(c=>c.lat>=-Math.PI/2&&c.lat<=Math.PI/2&&c.light>=0&&c.light<=1.0001));
  assert.deepEqual(buildGlobeProjection(size),p);
 }
 assert.throws(()=>buildGlobeProjection(0));assert.throws(()=>buildGlobeProjection(Infinity));
});
test("cached globe projection matches the original per-frame equations",()=>{
 const p=buildGlobeProjection(640),R=Math.min(p.width,p.height)/2;
 for(const c of p.cells){
  const dx=(c.px-p.width/2)/R,dy=(p.height-c.py-p.height/2)/R,dz=Math.sqrt(Math.max(0,1-dx*dx-dy*dy));
  assert(Math.abs(c.v1z-(-dy*Math.sin(.42)+dz*Math.cos(.42)))<1e-10);
  assert(Math.abs(c.lat-Math.asin(Math.max(-1,Math.min(1,dy*Math.cos(.42)+dz*Math.sin(.42)))))<1e-10);
 }
});

import {detailedCanopy} from "../frontend/src/viewer/motion.ts";
test("canopy geometry follows render budget and preserves detail when available",()=>{
 for(const mode of ["auto","detail"] as const){assert(detailedCanopy(mode,0,"detail",false));assert(detailedCanopy(mode,1,"detail",false));assert(!detailedCanopy(mode,2,"detail",false));assert(!detailedCanopy(mode,4,"detail",false));assert(!detailedCanopy(mode,0,"coarse",false));assert(!detailedCanopy(mode,0,"detail",true));}
 assert(!detailedCanopy("smooth",0,"detail",false));assert(!detailedCanopy("auto",NaN,"detail",false));
});

import {canopyTier} from "../frontend/src/viewer/motion.ts";
test("emergency canopy tier is bounded and recovers detail",()=>{
 assert.equal(canopyTier("auto",0,"detail",false),"detail");
 assert.equal(canopyTier("detail",1,"detail",false),"detail");
 assert.equal(canopyTier("auto",2,"detail",false),"coarse");
 assert.equal(canopyTier("auto",0,"detail",true),"coarse");
 for(const q of [3,4,NaN])assert.equal(canopyTier("auto",q,"detail",false),"minimal");
 assert.equal(canopyTier("smooth",0,"detail",false),"minimal");
 assert.equal(canopyTier("auto",1,"detail",false),"detail");
});
