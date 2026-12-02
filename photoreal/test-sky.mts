import test from "node:test";import assert from "node:assert/strict";import {skySample,type SkySettings} from "../frontend/src/viewer/skyModel.ts";
const s:SkySettings={top:[.12,.28,.7],horizon:[.68,.78,.85],ground:[.12,.13,.09],sun:[1,.8,.55],sunDirection:[0,.6,-.8],clouds:.5,day:true};
test("sky bounded deterministic across all view directions",()=>{for(let i=0;i<180;i++){const a=i*.09,y=Math.sin(a),x=Math.cos(a)*Math.cos(a*2),z=Math.cos(a)*Math.sin(a*2);const c=skySample(x,y,z,s);assert(c.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert.deepEqual(c,skySample(x,y,z,s));}});
test("weather coverage and sun direction affect sky",()=>{let changed=0;for(let i=0;i<24;i++){const a=i*Math.PI/12;const x=.8*Math.cos(a),z=.8*Math.sin(a);const a1=skySample(x,.6,z,{...s,clouds:0}),a2=skySample(x,.6,z,{...s,clouds:1});if(Math.abs(a1[0]-a2[0])>.01)changed++;}assert(changed>5);assert.notDeepEqual(skySample(0,.6,-.8,{...s,clouds:0}),skySample(0,.6,.8,{...s,clouds:0}));});

import {wallUV} from "../frontend/src/viewer/landscapeDetail.ts";
test("photographic plaster uses metric repeat instead of constant UV",()=>{assert.deepEqual(wallUV(0,0,true),[0,0]);assert.deepEqual(wallUV(4,6,true),[2,3]);assert.deepEqual(wallUV(7.2,6.6,false),[2,2]);assert.deepEqual(wallUV(6,4,false,3,2),[2,2]);});

import {CONIFER_PROFILE,canopyRadius,seededNoise} from "../frontend/src/viewer/landscapeDetail.ts";
test("agent vegetation: realistic upper branch tiers retain bounded instanced silhouette",()=>{const p=CONIFER_PROFILE;assert.deepEqual(p[0],[0,0]);assert.deepEqual(p.at(-1),[0,2.6]);assert(p.length>=14&&p.length<=20);for(let i=1;i<p.length;i++){assert(p[i][1]>=p[i-1][1]);assert(p[i][0]>=0&&p[i][0]<=1);}const upper=p.filter(([r,y])=>y>1.02&&y<2.6);assert(upper.length>=4);assert(upper.some(([r,y],i)=>i>0&&i<upper.length-1&&r>upper[i-1][0]&&r>upper[i+1][0]));assert(canopyRadius(.1,.2,.3)>0);assert.equal(seededNoise(3)(),seededNoise(3)());});

test("agent atmosphere: no below-horizon solar glow and normalized directions",()=>{const settings:SkySettings={...s,sunDirection:[0,.1,-Math.sqrt(.99)],clouds:0};const y=-.2,z=-Math.sqrt(.96);assert.deepEqual(skySample(0,y,z,settings),skySample(0,y,-z,settings));const a=skySample(0,.6,-.8,settings),b=skySample(0,6,-8,settings);assert(a.every((v,i)=>Math.abs(v-b[i])<1e-12));assert(skySample(0,0,0,settings).every(Number.isFinite));assert(skySample(NaN,1,1,settings).every(Number.isFinite));assert(skySample(0,.1,-Math.sqrt(.99),settings)[0]>skySample(0,.1,Math.sqrt(.99),settings)[0]);});

import {manualAtmosphere,normalizeManual,MANUAL_WEATHER} from "../frontend/src/viewer/weather.ts";
test("manual weather distinguishes every condition, local solar time and precipitation intensity",()=>{const date=new Date("2026-06-21T12:00:00Z");for(const kind of Object.keys(MANUAL_WEATHER)){const w=manualAtmosphere({kind,hour:12,intensity:.8,wind:30},47.55,-1.4,date);assert(w.label.startsWith("Simulation"));assert(w.elev>50);assert.equal(w.windSpeed,30);assert.equal(w.storm,kind==="storm");assert.equal(w.foggy,kind==="fog");assert.equal(w.precip,kind==="snow"?"snow":kind==="rain"||kind==="storm"?"rain":"none");}assert(manualAtmosphere({hour:0},47.55,-1.4,date).elev<0);assert.equal(manualAtmosphere({kind:"storm",intensity:0},0,0,date).storm,false);assert.equal(manualAtmosphere({kind:"rain",intensity:0},0,0,date).precip,"none");});
test("manual weather sanitizes invalid and extreme inputs",()=>{assert.deepEqual(normalizeManual({hour:Infinity,kind:"__proto__",intensity:-2,wind:999}),{hour:12,kind:"clear",intensity:0,wind:90});const w=manualAtmosphere({hour:23.75},NaN,Infinity,new Date(NaN));assert(Number.isFinite(w.elev)&&Number.isFinite(w.az));assert(w.label.includes("23:45"));});

import {nightReadability} from "../frontend/src/viewer/worldLook.ts";
test("night fill leaves daytime and dusk unchanged and tapers to a bounded moonlight floor",()=>{
 assert.deepEqual(nightReadability(.2),{blend:0,ambientFloor:0});
 assert.deepEqual(nightReadability(3.2),{blend:0,ambientFloor:0});
 assert(nightReadability(4).ambientFloor>0&&nightReadability(4).ambientFloor<.58);
 assert.deepEqual(nightReadability(5),{blend:1,ambientFloor:.58});
 assert.deepEqual(nightReadability(10),nightReadability(5));
});

import {inferResidentialRoof,inferredRoofFinish} from "../frontend/src/viewer/landscapeDetail.ts";
test("roof fallback keeps courtyard wings safe and varies plausible silhouettes and regional finish",()=>{
 const rectangle=[[0,0],[12,0],[12,8],[0,8]] as const;
 assert.equal(inferResidentialRoof(rectangle,.25),"gable");
 assert.equal(inferResidentialRoof(rectangle,.85),"hip");
 assert.equal(inferResidentialRoof([[0,0],[12,0],[12,3],[3,3],[3,9],[0,9]],.25),"flat");
 assert.equal(inferResidentialRoof([[0,0],[12,0],[8,8],[0,8]],.25),"hip");
 assert.equal(inferredRoofFinish(47.55,-1.4,.4),"slate");
 assert.equal(inferredRoofFinish(43,3,.4),"tile");
 assert.equal(inferredRoofFinish(47.55,-1.4,.9),"tile");
});
