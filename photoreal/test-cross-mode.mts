import test from "node:test";import assert from "node:assert/strict";
import {renderBudget} from "../frontend/src/viewer/motion.ts";
import {driveCar,initialDrive} from "../frontend/src/viewer/car.ts";
test("graphics budget survives invalid device metrics and caps pixels",()=>{const r=renderBudget(4000,4000,4,"auto",0,true);assert.ok(r.ratio*r.ratio*16000000<=1600000.001);assert.ok(Number.isFinite(renderBudget(NaN,0,NaN,"auto",NaN,true).ratio));});
test("vehicle survives invalid touch and gearbox input",()=>{const r=driveCar({x:1,z:2,yaw:0,speed:NaN,steer:0,...initialDrive,gear:99},{throttle:NaN,steer:NaN,brake:false,boost:false},.016,()=>false);assert.ok(Object.values(r).every(Number.isFinite));assert.equal(r.gear,1);});

import {withSceneExposure,SCENE_EXPOSURE} from "../frontend/src/viewer/worldLook.ts";
import {AVATAR_STYLES,normalizeAvatar} from "../frontend/src/viewer/avatarProfile.ts";
test("separate scene exposure restores world setting even on render failure",()=>{const r={toneMappingExposure:.27};for(const scene of ["garage","stadium","interior"] as const){assert.equal(withSceneExposure(r,scene,()=>r.toneMappingExposure),SCENE_EXPOSURE[scene]);assert.equal(r.toneMappingExposure,.27);assert.throws(()=>withSceneExposure(r,scene,()=>{throw Error("GPU");}));assert.equal(r.toneMappingExposure,.27);}});
test("character styles preserve the validated profile contract",()=>{assert.equal(Object.keys(AVATAR_STYLES).length,4);for(const p of Object.values(AVATAR_STYLES))assert.deepEqual(normalizeAvatar(p),p);});

import {sampleFrame,nextQuality} from "../frontend/src/viewer/adaptiveQuality.ts";
test("render timing measures every scene, discards hidden and long gaps",()=>{
 let w={start:-1,frames:0},fps:number|null=null;
 for(let i=0;i<=60;i++){const r=sampleFrame(w,i*1000/60,true);w=r.window;fps=r.fps;}
 assert(fps!==null&&fps>=59&&fps<=61);
 const pause=sampleFrame(w,1100,false);assert.equal(pause.fps,null);assert.equal(pause.window.start,-1);
 const resumed=sampleFrame(pause.window,20000,true);assert.equal(resumed.fps,null);
 assert.equal(sampleFrame(resumed.window,25000,true).fps,null);
});
test("adaptive quality responds to sustained slow frames and recovers gradually",()=>{
 let q={level:0,slow:0,fast:0};q=nextQuality(q,25);assert.equal(q.level,0);q=nextQuality(q,25);assert.equal(q.level,1);
 for(let i=0;i<5;i++)q=nextQuality(q,60);assert.equal(q.level,1);q=nextQuality(q,60);assert.equal(q.level,0);
});

import {waitForDestination} from "../frontend/src/viewer/resourceLifecycle.ts";
test("destination wait completes without retaining its long watchdog",async()=>{
 const signal=new AbortController().signal;
 assert.equal(await waitForDestination([Promise.resolve()],signal,60000),"ready");
});
test("disposed engine lifetime cancels an outstanding tile wait",async()=>{
 const ctrl=new AbortController();
 let finish!:()=>void;
 const tile=new Promise<void>(r=>{finish=r;});
 const result=waitForDestination([tile],ctrl.signal,60000);
 ctrl.abort();
 assert.equal(await result,"cancelled");
 finish();
 assert.equal(await waitForDestination([],ctrl.signal),"cancelled");
});
test("destination timeout and rejected tasks settle correctly",async()=>{
 assert.equal(await waitForDestination([new Promise<void>(()=>{})],new AbortController().signal,5),"timeout");
 await assert.rejects(waitForDestination([Promise.reject(Error("tile failed"))],new AbortController().signal,60000),/tile failed/);
});
