import test from "node:test";
import assert from "node:assert/strict";
import {GeoLabelCache,geoCell,normalizeGeoLabel,fetchGeoLabel} from "../frontend/src/viewer/geoLabelCache.ts";
const label={city:"Nantes",country:"France",road:"Rue"};
test("cache bounded to 256 entries and retains recently used cells",()=>{
 const c=new GeoLabelCache(256,1000);
 for(let i=0;i<256;i++)c.set(String(i),label,0);
 assert.deepEqual(c.get("0",1),label);c.set("256",label,2);
 assert.equal(c.size,256);assert.equal(c.get("1",3),undefined);assert.deepEqual(c.get("0",3),label);
});
test("cache expiry and bounded labels",()=>{
 const c=new GeoLabelCache(2,100);c.set("x",label,0);assert.equal(c.get("x",100),undefined);assert.equal(c.size,0);
 assert.equal(normalizeGeoLabel({city:"a".repeat(300),country:4})?.city.length,200);
 assert.equal(normalizeGeoLabel({country:4})?.country,"");assert.equal(normalizeGeoLabel([]),null);
 assert.equal(geoCell(91,0),"");assert.equal(geoCell(NaN,0),"");assert.equal(geoCell(47.001, -1.001),geoCell(47.002,-1.002));
});
test("aborted responses never update the caller",async()=>{
 const ctrl=new AbortController();let calls=0;
 const r=await fetchGeoLabel("https://example.test/api",47,-1,ctrl.signal,async(url,options)=>{
  calls++;assert.equal(url,"https://example.test/api/reverse?lat=47.00000&lon=-1.00000");assert.equal(options?.signal,ctrl.signal);
  ctrl.abort();return new Response(JSON.stringify(label));
 });
 assert.equal(r,null);assert.equal(await fetchGeoLabel("https://example.test/api",47,-1,ctrl.signal,async()=>{calls++;return new Response("{}");}),null);assert.equal(calls,1);
});
test("valid response and HTTP failure",async()=>{
 const signal=new AbortController().signal;
 assert.deepEqual(await fetchGeoLabel("/api",47,-1,signal,async()=>new Response(JSON.stringify(label))),label);
 assert.equal(await fetchGeoLabel("/api",47,-1,signal,async()=>new Response("",{status:503})),null);
});
