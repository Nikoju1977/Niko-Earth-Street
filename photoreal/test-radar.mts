import test from "node:test";import assert from "node:assert/strict";import {emptyTrail,acceptFix,distance,virtualRelative} from "../frontend/src/viewer/radarLogic.ts";
const p={lat:47.55,lon:-1.4,accuracy:8,time:1000};
test("GPS quality, no jitter distance, bounded cell inventory",()=>{let t=acceptFix(emptyTrail(),p);assert.equal(t.fixes,1);assert.equal(t.cells.length,1);assert.equal(acceptFix(t,{...p,accuracy:100,time:6000}),t);t=acceptFix(t,{...p,lat:p.lat+.00001,time:6000});assert.equal(t.distance,0);t=acceptFix(t,{...p,lat:p.lat+.0003,time:16000});assert(t.distance>25&&t.distance<40);assert.equal(acceptFix(t,{...p,lat:50,time:22000}),t);});
test("no route interpolation after time gap",()=>{const t=acceptFix(acceptFix(emptyTrail(),p),{...p,lat:48,time:300000});assert.equal(t.distance,0);});
test("virtual radar north/east",()=>{const a={lat:0,lon:0,heading:0};assert(Math.abs(virtualRelative(a,{lat:.001,lon:0}).angle)<1e-8);assert(Math.abs(virtualRelative(a,{lat:0,lon:.001}).angle-Math.PI/2)<1e-8);assert(distance(a,{lat:0,lon:.001})>110);});

test("agent GPS: stationary observations retain cadence and reject teleport after 150 seconds",()=>{let t=acceptFix(emptyTrail(),p);for(let n=1;n<=30;n++)t=acceptFix(t,{...p,time:p.time+n*5000});assert.equal(t.distance,0);assert.equal(t.fixes,31);assert.equal(acceptFix(t,{...p,time:152000}),t);assert.equal(acceptFix(t,{...p,lat:48,time:156000}),t);const m=acceptFix(t,{...p,lat:p.lat+.0003,time:156000});assert(m.distance>25&&m.distance<40);assert.equal(acceptFix(m,{...p,lat:48,time:400000}).distance,m.distance);});
test("GPS plausibility uses most recent actual coordinate independently of distance anchor",()=>{const origin={lat:0,lon:0,accuracy:35,time:1000};let t=acceptFix(emptyTrail(),origin);t=acceptFix(t,{...origin,lat:.00025,time:6000});assert.equal(t.distance,0);const next={...origin,lat:.0031,time:11000};assert(distance(origin,next)/5>65);assert(distance(t.recent!,next)/5<65);assert(acceptFix(t,next).distance>300);});

import {localMetric,preciseVirtualRelative,reportedAccuracy,parseRtk,compareRtk} from "../frontend/src/viewer/radarLogic.ts";
test("WGS84 numerical centimetre resolution at equator and midlatitude",()=>{
 const rad=180/Math.PI,a=6378137,e2=.0066943799901413165;
 for(const lat of [0,47.55,80]){const phi=lat/rad,n=a/Math.sqrt(1-e2*Math.sin(phi)**2),m=a*(1-e2)/(1-e2*Math.sin(phi)**2)**1.5;
 const o={lat,lon:-1.4};for(const d of [.01,.1,1,100]){const east=localMetric(o,{lat,lon:o.lon+d/(n*Math.cos(phi))*rad});assert(Math.abs(east.east-d)<1e-5);const north=localMetric(o,{lat:lat+d/m*rad,lon:o.lon});assert(Math.abs(north.north-d)<.00001);}}
 const p=preciseVirtualRelative({lat:0,lon:0,heading:90},{lat:0,lon:.01/a*rad});assert(Math.abs(p.distance-.01)<1e-6&&Math.abs(p.angle)<1e-8);
});
test("GPS and RTK uncertainty are never rounded down; claimed centimetre threshold needs two fixed solutions",()=>{
 assert.equal(reportedAccuracy(0),"incertitude inconnue");assert.equal(reportedAccuracy(.0101),"± 2 cm");assert.equal(reportedAccuracy(5.01),"± 5.1 m");
 const a=parseRtk({schema:"niko-rtk-v1",datum:"WGS84",solution:"fixed",lat:0,lon:0,horizontal95M:.005,timestamp:1000},2000);
 const b={...a,lon:.01/6378137*180/Math.PI};const r=compareRtk(a,b);assert(Math.abs(r.distance-.01)<1e-6&&r.centimetricDeclared);assert(!compareRtk(a,{...b,solution:"float"}).centimetricDeclared);assert(!compareRtk(a,{...b,horizontal95M:.015}).centimetricDeclared);
 assert.throws(()=>parseRtk({...a,horizontal95M:0},2000));
});

test("agent geodesy rejects distant and antipodal radar aliases",()=>{const a={lat:0,lon:0,heading:0};assert.throws(()=>preciseVirtualRelative(a,{lat:0,lon:180}));assert.throws(()=>preciseVirtualRelative(a,{lat:0,lon:1}));assert(Math.abs(preciseVirtualRelative(a,{lat:0,lon:1000/6378137*180/Math.PI}).distance-1000)<.00001);const p=localMetric({lat:0,lon:179.99999995},{lat:0,lon:-179.99999995});assert(p.distance>.01&&p.distance<.012);});

test("agent RTK rejects inherited metadata, malformed timestamps and out-of-range or forged uncertainty",()=>{const a={schema:"niko-rtk-v1",datum:"WGS84",solution:"fixed",lat:0,lon:0,horizontal95M:.005,timestamp:1000} as const;assert.throws(()=>parseRtk(Object.create(a),2000));assert.throws(()=>parseRtk({...a,timestamp:1000.5},2000));assert.throws(()=>parseRtk(a,NaN));const p=parseRtk(a,2000);assert.throws(()=>compareRtk(p,{...p,horizontal95M:-1}));assert.throws(()=>compareRtk(p,{...p,lon:180}));assert.throws(()=>compareRtk(p,{...p,lon:1000.5/6378137*180/Math.PI}));});
