import test from "node:test";import assert from "node:assert/strict";import {skySample,type SkySettings} from "../frontend/src/viewer/skyModel.ts";
const s:SkySettings={top:[.12,.28,.7],horizon:[.68,.78,.85],ground:[.12,.13,.09],sun:[1,.8,.55],sunDirection:[0,.6,-.8],clouds:.5,day:true};
test("sky bounded deterministic across all view directions",()=>{for(let i=0;i<180;i++){const a=i*.09,y=Math.sin(a),x=Math.cos(a)*Math.cos(a*2),z=Math.cos(a)*Math.sin(a*2);const c=skySample(x,y,z,s);assert(c.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.deepEqual(c,skySample(x,y,z,s));}});
test("weather coverage and sun direction affect sky",()=>{let changed=0;for(let i=0;i<24;i++){const a=i*Math.PI/12;const x=.8*Math.cos(a),z=.8*Math.sin(a);const a1=skySample(x,.6,z,{...s,clouds:0}),a2=skySample(x,.6,z,{...s,clouds:1});if(Math.abs(a1[0]-a2[0])>.01)changed++;}assert(changed>5);assert.notDeepEqual(skySample(0,.6,-.8,{...s,clouds:0}),skySample(0,.6,.8,{...s,clouds:0}));});

import {wallUV} from "../frontend/src/viewer/landscapeDetail.ts";
test("photographic plaster uses metric repeat instead of constant UV",()=>{assert.deepEqual(wallUV(0,0,true),[0,0]);assert.deepEqual(wallUV(4,6,true),[2,3]);assert.deepEqual(wallUV(7.2,6.6,false),[2,2]);assert.deepEqual(wallUV(6,4,false,3,2),[2,2]);});

import {CONIFER_PROFILE,canopyRadius,seededNoise} from "../frontend/src/viewer/landscapeDetail.ts";
test("agent vegetation: realistic upper branch tiers retain bounded instanced silhouette",()=>{const p=CONIFER_PROFILE;assert.deepEqual(p[0],[0,0]);assert.deepEqual(p.at(-1),[0,2.6]);assert(p.length>=14&&p.length<=20);for(let i=1;i<p.length;i++){assert(p[i][1]>=p[i-1][1]);assert(p[i][0]>=0&&p[i][0]<=1);}const upper=p.filter(([r,y])=>y>1.02&&y<2.6);assert(upper.length>=4);assert(upper.some(([r,y],i)=>i>0&&i<upper.length-1&&r>upper[i-1][0]&&r>upper[i+1][0]));assert(canopyRadius(.1,.2,.3)>0);assert.equal(seededNoise(3)(),seededNoise(3)());});
