import test from "node:test";
import assert from "node:assert/strict";
import {stick,damping,renderBudget} from "../frontend/src/viewer/motion.ts";
import {driveCar,initialDrive,engineTorque} from "../frontend/src/viewer/car.ts";
import {verticalFlight} from "../frontend/src/viewer/carFlight.ts";
import {normalizeGarage,DEFAULT_GARAGE} from "../frontend/src/viewer/garageProfile.ts";
import {playbackOffset,bassEnergy,streamUrl} from "../frontend/src/viewer/raveProtocol.ts";
import {DepthSurface} from "../frontend/src/viewer/depthSurface.ts";
import {acceptFix,emptyTrail} from "../frontend/src/viewer/radarLogic.ts";
import {walkStep,walkable} from "../frontend/src/viewer/interiorPlan.ts";
import {stadiumStep} from "../frontend/src/viewer/stadiumLogic.ts";
import {nextQuality,sampleFrame} from "../frontend/src/viewer/adaptiveQuality.ts";
test("pedestrian joystick invalid deadzone and damping recover",()=>{
 for(const dead of [NaN,1,-1,Infinity]){const v=stick(.4,.4,dead);assert(Number.isFinite(v.x)&&Number.isFinite(v.y));assert(Math.hypot(v.x,v.y)<=1);}
 assert.equal(damping(NaN,4),0);assert.equal(damping(.02,NaN),0);assert.equal(damping(.02,-4),0);
});
test("shared renderer extreme viewport obeys pixel budget",()=>{
 const w=100000,h=100000,r=renderBudget(w,h,4,"detail",0,true);
 assert(r.ratio>0);assert(w*h*r.ratio*r.ratio<=1600000.001);
});
test("car invalid torque and slip recover",()=>{
 assert.equal(engineTorque(NaN),engineTorque(850));
 const s=driveCar({x:1,z:2,yaw:0,speed:5,steer:0,...initialDrive,slip:NaN},{throttle:0,steer:0,brake:false,boost:false},.016,()=>false);
 assert(Object.values(s).every(Number.isFinite));
});
test("flight ignores missing terrain and invalid input",()=>{
 const s={phase:"hover" as const,y:110,vy:0,speed:0};
 assert.equal(verticalFlight(s,NaN,.016,0,true),s);
 const a=verticalFlight(s,100,NaN,NaN,true);assert(a);assert.equal(a.y,110);
 const b=verticalFlight({...s,vy:NaN,y:NaN,speed:NaN},100,.016,NaN,true);assert(b);assert([b.y,b.vy,b.speed].every(Number.isFinite));
});
test("garage ignores inherited and array properties",()=>{
 const p=Object.create({chassis:"sport",color:"#ffffff",finish:"matte",rims:"bronze"});
 assert.deepEqual(normalizeGarage(p),DEFAULT_GARAGE);
 assert.deepEqual(normalizeGarage(Object.assign([], {chassis:"sport"})),DEFAULT_GARAGE);
});
test("rave playback invalid clocks and FFT stay finite",()=>{
 assert.equal(playbackOffset(NaN,1000,10),0);assert.equal(playbackOffset(0,Infinity,10),0);
 assert.equal(bassEnergy(new Uint8Array(1024),48000,NaN),0);
 assert.equal(streamUrl("https://a.local./music.mp3"),null);assert.equal(streamUrl("https://a.internal./x"),null);
});
test("scanner rejects nonpositive measured depth",()=>{
 const grid=Array.from({length:100},(_,i)=>[(i%10)*.09,.4+Math.floor(i/10)*.09,-2] as [number,number,number]);
 for(const depth of [0,-1]){const m=new DepthSurface(.04);m.addGrid(grid,10,10,grid.map(()=>depth));m.addGrid(grid,10,10,grid.map(()=>depth));assert.equal(m.size,0);}
});
test("GPS exact 120 seconds rejects impossible jump but retains plausible motion",()=>{
 const p={lat:47.55,lon:-1.4,accuracy:8,time:1000},t=acceptFix(emptyTrail(),p);
 assert.equal(acceptFix(t,{...p,lat:48.55,time:121000}),t);
 assert(acceptFix(t,{...p,lat:47.551,time:121000}).distance>100);
 assert.equal(acceptFix(t,{...p,lat:48.55,time:122000}).distance,0);
});
test("interior movement cannot tunnel through a wall",()=>{
 assert(walkable(-1,1.5));assert(walkable(1,1.5));
 const p=walkStep(-1,1.5,2,0);assert(p.x<0);assert(walkable(p.x,p.z));
 assert.deepEqual(walkStep(-1,1.5,NaN,0),{x:-1,z:1.5});assert(!walkable(0,0,-1));
});
test("stadium invalid controller retains current position",()=>{
 assert.deepEqual(stadiumStep(5,6,0,NaN,0,false,.016),{x:5,z:6});
 const p=stadiumStep(5,6,0,Number.MAX_VALUE,Number.MAX_VALUE,true,.05);
 assert(Math.hypot(p.x-5,p.z-6)<=.250001);
});
test("quality control recovers corrupt counters",()=>{
 const s=nextQuality({level:NaN,slow:NaN,fast:Infinity},30);assert.deepEqual(s,{level:0,slow:1,fast:0});
 assert.deepEqual(sampleFrame({start:0,frames:NaN},1000,true),{window:{start:1000,frames:1},fps:null});
});

import {cameraClearance,streamingPriority} from "../frontend/src/viewer/immersionPolicy.ts";
test("destination tile always precedes speculative terrain",()=>{
 const centre=streamingPriority(0,1200,-1,1800);
 for(let ring=1;ring<=4;ring++)for(const along of [-1,0,1])assert(centre<streamingPriority(ring,500,along,1800,-200));
 assert(streamingPriority(1,1000,1,1800)<streamingPriority(1,1000,-1,1800));
});
test("camera tests its final position and retracts with a collision margin",()=>{
 assert.equal(cameraClearance(7.1,1,.25,.6,()=>false),7.1);
 const d=cameraClearance(7.1,1,.25,.6,x=>x>=7.09);
 assert(d>6&&d<7.09);
 const wall=cameraClearance(7.1,1,.25,.6,x=>x>=3&&x<=3.35);
 assert(wall<3&&wall>=1.2);
 assert.equal(cameraClearance(NaN,1,.25,.6,()=>false),0);
 assert.equal(cameraClearance(7,.25,.25,.6,x=>x<.4),0);
});

test("agent flight: zero time cannot complete landing; positive time clamps speed",()=>{
 const s={phase:"landing" as const,y:100.05,vy:-.3,speed:0};
 assert.deepEqual(verticalFlight(s,100,0,0,true),s);
 assert.deepEqual(verticalFlight(s,100,NaN,0,true),s);
 assert.equal(verticalFlight(s,100,.05,0,true),null);
 const h={phase:"hover" as const,y:110,vy:0,speed:1e90};
 assert(verticalFlight(h,100,.05,0,true)!.speed<=221/3.6);
 assert(verticalFlight({...h,speed:-100},100,.05,0,true)!.speed>=0);
});
test("agent graphics: extreme joystick inputs retain direction and budget stays positive",()=>{
 const p=stick(Number.MAX_VALUE,Number.MAX_VALUE);
 assert(p.x>.70&&p.y>.70&&Math.hypot(p.x,p.y)<=1.0000001);
 assert.deepEqual(stick(.01,.01),{x:0,y:0});
 const r=renderBudget(Number.MAX_VALUE,Number.MAX_VALUE,2,"auto",0,true);
 assert(Number.isFinite(r.ratio)&&r.ratio>0);
 const s=renderBudget(1920,1080,2,"auto",0,true);assert(1920*1080*s.ratio*s.ratio<=1600000.001);
});
test("agent Rave: FFT bins genuinely overlap bass band",()=>{
 assert.equal(bassEnergy(new Uint8Array(8).fill(255),48000,16),0);
 assert.equal(bassEnergy(new Uint8Array(1024).fill(255),48000,2048.5),0);
 assert.equal(bassEnergy(new Uint8Array(1024).fill(255),48000,2048),1);
 assert.equal(playbackOffset(0,2000,10),2);
 assert(Number.isFinite(playbackOffset(-Number.MAX_VALUE,Number.MAX_VALUE,10)));
});

test("agent automobile: finite corrupt values are physically bounded even at zero time",()=>{
 const s={x:1,z:2,yaw:0,speed:1,steer:0,...initialDrive};const input={throttle:0,steer:0,brake:false,boost:false};
 const r=driveCar({...s,speed:1e90,rpm:1e90,steer:1e90,shift:1e90,slip:1e90},input,0,()=>false);
 assert(r.speed<=61.1&&r.speed>=-6);assert(r.rpm>=initialDrive.rpm&&r.rpm<=10000);assert(Math.abs(r.steer)<=1&&r.shift>=0&&r.shift<=.22&&r.slip>=0&&r.slip<=1);
 assert.deepEqual(driveCar(s,input,0,()=>false),s);assert(driveCar(s,{...input,throttle:1},.05,()=>false).speed>1);
});
