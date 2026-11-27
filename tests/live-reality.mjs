import {LYON,LILLE,NETHERLANDS,searchPhotos,VIEWER_BUNDLES} from '../reality/core.mjs';
const jobs=[
 ['Panoramax',async()=>{const j=await searchPhotos(48.8566,2.3522,AbortSignal.timeout(23000));return {endpoint:j.endpoint,features:j.features.length,nearby:!!j.found};}],
 ['Lyon tileset',async()=>{const r=await fetch(LYON.url,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(!j.asset||!j.root)throw Error('Invalid 3D Tiles');return {version:j.asset.version};}],
 ['Panoramax viewer bundle',async()=>{for(const url of VIEWER_BUNDLES){try{const r=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(7000)});if(r.ok)return {status:r.status,url};}catch{}}throw Error('No reachable viewer bundle');}]
];
for(const c of [LILLE,NETHERLANDS])jobs.push([c.name,async()=>{const r=await fetch(c.url,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(!j.asset||!j.root)throw Error('Invalid 3D Tiles');return {version:j.asset.version,cors:r.headers.get('access-control-allow-origin')};}]);
const results=await Promise.all(jobs.map(async ([name,fn])=>{try{return {name,ok:true,...await fn()};}catch(e){return {name,ok:false,error:String(e.message||e)};}}));console.log(JSON.stringify(results));if(results.some(x=>!x.ok))process.exitCode=1;
