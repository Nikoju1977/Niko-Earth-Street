import test from "node:test";import assert from "node:assert/strict";
import {depthGridSize,cleanDepthGrid} from "../frontend/src/viewer/acquisition.ts";
import {DepthSurface} from "../frontend/src/viewer/depthSurface.ts";
import type {Point} from "../frontend/src/viewer/depthCloud.ts";
test("ultra mode samples at most 19200 actual pixels and respects sensor limits",()=>{assert.deepEqual(depthGridSize(false,640,480,1,true),{columns:160,rows:120});assert.deepEqual(depthGridSize(false,64,48,1,true),{columns:64,rows:48});assert.deepEqual(depthGridSize(false,640,480,.5,true),{columns:80,rows:60});const r=cleanDepthGrid(Array(19200).fill(2),160,120);assert.equal(r.valid,19200);});
test("ultra grid feeds bounded confirmed surface",()=>{const w=160,h=120,depth=Array(w*h).fill(2),p=Array.from({length:w*h},(_,i):Point=>[(i%w)*.025,.2+Math.floor(i/w)*.025,-2]);const s=new DepthSurface(.02,60000,120000);s.addGrid(p,w,h,depth);assert.equal(s.liveGeometry().indices.length,0);s.addGrid(p,w,h,depth);const g=s.liveGeometry();assert(g.positions.length/3>12000);assert(g.indices.length>0&&g.indices.every(i=>i<60000));});

import {readDepthGrid,trackedPose} from "../frontend/src/viewer/acquisition.ts";
import {cloudPreview} from "../frontend/src/viewer/depthCloud.ts";
import {validHome,validDensePoints} from "../frontend/src/viewer/homeModel.ts";
test("failed depth pixel does not destroy remaining measured frame",()=>{
 const r=readDepthGrid(80,60,(u,v)=>{assert(u>0&&u<1&&v>0&&v<1);if(u<.02)throw Error("pixel");return 2;});
 assert(r.errors>0&&r.errors<200);
 assert.equal(r.raw.length,4800);assert.equal(r.raw.filter(Number.isFinite).length,4800-r.errors);
});
test("reject singular or corrupt tracked matrices before fusing depth",()=>{
 const p=[1,0,0,0,0,1,0,0,0,0,-1,-1,0,0,-.2,0];
 const m=[1,0,0,0,0,1,0,0,0,0,1,0,0,1.65,0,1];
 assert(trackedPose(p,m));assert(!trackedPose(p,m.map((x,i)=>i===12?NaN:x)));assert(!trackedPose(p.map((x,i)=>i===0?0:x),m));
});
test("saturated triangle budget can still confirm existing measured vertices",()=>{
 const w=10,h=10,grid=Array.from({length:w*h},(_,i):Point=>[(i%w)*.08,.5+Math.floor(i/w)*.08,-2]);
 const s=new DepthSurface(.04,100,20);s.addGrid(grid,w,h,Array(100).fill(2));
 assert.equal(s.size,20);assert.equal(s.liveGeometry().indices.length,0);
 const vertices=s.vertexCount;s.addGrid(grid,w,h,Array(100).fill(2));
 assert.equal(s.vertexCount,vertices);assert.equal(s.liveGeometry().indices.length,60);
 assert(s.result([0,1.65,0])?.confirmed);
});
test("dense point preview retains 30000 measured coordinates without changing legacy model",()=>{
 const p=Array.from({length:30000},(_,i):Point=>[(i%150)*.025,.1+Math.floor(i/150)*.025,-2]);
 const v=cloudPreview(p,[0,1.65,0]);assert(v);assert(validHome(v.model));assert(v.model.points.length<=1500);assert.equal(v.densePoints.length,30000);assert(validDensePoints(v.densePoints,v.model));
 assert(!validDensePoints([[NaN,0,0]],v.model));
});
