const assert=require('node:assert/strict');
const {parseRoute,fetchWorldRoute}=require(process.argv[2]+'/worldRoute.js');
const {WORLD_LOOKS}=require(process.argv[2]+'/worldLook.js');
const fixture={code:'Ok',routes:[{geometry:{type:'LineString',coordinates:[[-1.4,47.5],[-1.41,47.51]]},distance:1500,duration:180}]};
(async()=>{
assert.deepEqual(parseRoute(fixture),fixture.routes[0]);
for(const bad of [null,{}, {code:'Ok',routes:[null]}, {code:'Ok',routes:[{...fixture.routes[0],distance:-1}]}, {code:'Ok',routes:[{...fixture.routes[0],geometry:{type:'LineString',coordinates:[[181,0],[0,0]]}}]}]) assert.throws(()=>parseRoute(bad));
const from={lat:47.5,lon:-1.4},to={lat:47.51,lon:-1.41}; let calls=[];
global.fetch=async(url)=>{calls.push(url);return calls.length===1?{ok:false,status:503}:{ok:true,json:async()=>fixture}};
assert.equal((await fetchWorldRoute(from,to,new AbortController().signal)).distance,1500);
assert.equal(calls.length,2);assert.match(calls[0],/-1\.400000,47\.500000;-1\.410000,47\.510000/);
const ctrl=new AbortController();ctrl.abort();await assert.rejects(fetchWorldRoute(from,to,ctrl.signal),{name:'AbortError'});assert.equal(calls.length,2);
await assert.rejects(fetchWorldRoute({lat:90,lon:0},to,new AbortController().signal),/Coordonnées invalides/);
global.fetch=async(_,opts)=>new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true}));
const live=new AbortController();const pending=fetchWorldRoute(from,to,live.signal);live.abort();await assert.rejects(pending,{name:'AbortError'});
assert.equal(WORLD_LOOKS.natural.exposure,1);assert.equal(WORLD_LOOKS.natural.tintMix,0);for(const l of Object.values(WORLD_LOOKS))assert.ok(l.exposure>0&&l.ambient>0&&l.tintMix>=0&&l.tintMix<=1);
console.log('PASS: parse, invalid payloads, fallback provider, lon/lat order, cancellation before and during fetch, coordinate bounds, visual profiles. Network mocked.');
})().catch(err=>{console.error(err);process.exitCode=1;});
