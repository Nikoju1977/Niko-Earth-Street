import test from "node:test";import assert from "node:assert/strict";import {emptyTrail,acceptFix,distance,virtualRelative} from "../frontend/src/viewer/radarLogic.ts";
const p={lat:47.55,lon:-1.4,accuracy:8,time:1000};
test("GPS quality, no jitter distance, bounded cell inventory",()=>{let t=acceptFix(emptyTrail(),p);assert.equal(t.fixes,1);assert.equal(t.cells.length,1);assert.equal(acceptFix(t,{...p,accuracy:100,time:6000}),t);t=acceptFix(t,{...p,lat:p.lat+.00001,time:6000});assert.equal(t.distance,0);t=acceptFix(t,{...p,lat:p.lat+.0003,time:16000});assert(t.distance>25&&t.distance<40);assert.equal(acceptFix(t,{...p,lat:50,time:22000}),t);});
test("no route interpolation after time gap",()=>{const t=acceptFix(acceptFix(emptyTrail(),p),{...p,lat:48,time:300000});assert.equal(t.distance,0);});
test("virtual radar north/east",()=>{const a={lat:0,lon:0,heading:0};assert(Math.abs(virtualRelative(a,{lat:.001,lon:0}).angle)<1e-8);assert(Math.abs(virtualRelative(a,{lat:0,lon:.001}).angle-Math.PI/2)<1e-8);assert(distance(a,{lat:0,lon:.001})>110);});

test("reject implausible jump at exact 120 seconds",()=>{
 const initial=acceptFix(emptyTrail(),p);
 const next=acceptFix(initial,{...p,lat:p.lat+1,time:p.time+120000});
 assert.equal(next,initial);
 assert.equal(next.distance,0);
});
test("retain plausible movement at exact 120 seconds",()=>{
 const initial=acceptFix(emptyTrail(),p);
 const next=acceptFix(initial,{...p,lat:p.lat+.001,time:p.time+120000});
 assert(next.distance>100&&next.distance<120);
});
test("long gap beyond 120 seconds does not add route distance",()=>{
 const initial=acceptFix(emptyTrail(),p);
 const next=acceptFix(initial,{...p,lat:p.lat+1,time:p.time+121000});
 assert.equal(next.distance,0);
 assert.equal(next.last?.time,p.time+121000);
});
