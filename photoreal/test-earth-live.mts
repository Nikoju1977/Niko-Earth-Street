import test from "node:test";
import assert from "node:assert/strict";
import {parseEarthquakes,fetchEarthquakes,EARTHQUAKE_FEED} from "../frontend/src/viewer/earthLive.ts";
const feature=(id:string,mag:number,lon=2,lat=48)=>({type:"Feature",id,geometry:{type:"Point",coordinates:[lon,lat,10]},properties:{mag,time:1700000000000,place:"Example"}});
const feed=(features:unknown[])=>({type:"FeatureCollection",metadata:{generated:1700000001000},features});
test("valid coordinates, sorting, deduplication and invalid magnitudes",()=>{
 const data=parseEarthquakes(feed([feature("a",3),feature("b",5),feature("b",5),feature("c",2),feature("d",7,181),feature("e",5,0,91)]));
 assert.deepEqual(data.events.map(e=>e.id),["b","a"]);assert.equal(data.events[0].lat,48);assert.equal(data.events[0].lon,2);
});
test("maximum thirty results and invalid envelope",()=>{
 assert.equal(parseEarthquakes(feed(Array.from({length:50},(_,i)=>feature(String(i),4)))).events.length,30);
 assert.throws(()=>parseEarthquakes({features:[]}));
});
test("fetch uses fixed public URL, no credentials, no location query",async()=>{
 const signal=new AbortController().signal;
 const data=await fetchEarthquakes(signal,async(input,opts)=>{assert.equal(input,EARTHQUAKE_FEED);assert.equal(opts?.credentials,"omit");assert.equal(opts?.signal,signal);return new Response(JSON.stringify(feed([feature("a",3)])));});
 assert.equal(data.events.length,1);
 await assert.rejects(fetchEarthquakes(signal,async()=>new Response("",{status:503})));
});
