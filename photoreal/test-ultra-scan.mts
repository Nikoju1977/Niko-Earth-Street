import test from "node:test";import assert from "node:assert/strict";
import {depthGridSize,cleanDepthGrid} from "../frontend/src/viewer/acquisition.ts";
import {DepthSurface} from "../frontend/src/viewer/depthSurface.ts";
import type {Point} from "../frontend/src/viewer/depthCloud.ts";
test("ultra mode samples at most 19200 actual pixels and respects sensor limits",()=>{assert.deepEqual(depthGridSize(false,640,480,1,true),{columns:160,rows:120});assert.deepEqual(depthGridSize(false,64,48,1,true),{columns:64,rows:48});assert.deepEqual(depthGridSize(false,640,480,.5,true),{columns:80,rows:60});const r=cleanDepthGrid(Array(19200).fill(2),160,120);assert.equal(r.valid,19200);});
test("ultra grid feeds bounded confirmed surface",()=>{const w=160,h=120,depth=Array(w*h).fill(2),p=Array.from({length:w*h},(_,i):Point=>[(i%w)*.025,.2+Math.floor(i/w)*.025,-2]);const s=new DepthSurface(.02,60000,120000);s.addGrid(p,w,h,depth);assert.equal(s.liveGeometry().indices.length,0);s.addGrid(p,w,h,depth);const g=s.liveGeometry();assert(g.positions.length/3>12000);assert(g.indices.length>0&&g.indices.every(i=>i<60000));});
