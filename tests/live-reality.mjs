import {LYON,searchURL,nearestPicture} from '../reality/core.mjs';
const jobs=[
 ['Panoramax',async()=>{const r=await fetch(searchURL(48.8566,2.3522),{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(!Array.isArray(j.features))throw Error('Invalid STAC');return {features:j.features.length,nearby:!!nearestPicture(j.features,48.8566,2.3522)};}],
 ['Lyon tileset',async()=>{const r=await fetch(LYON.url,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(!j.asset||!j.root)throw Error('Invalid 3D Tiles');return {version:j.asset.version};}],
 ['Panoramax viewer bundle',async()=>{const r=await fetch('https://cdn.jsdelivr.net/npm/@panoramax/web-viewer@5.0.0/build/cjs/index.js',{method:'HEAD',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);return {status:r.status};}]
];
const results=await Promise.all(jobs.map(async ([name,fn])=>{try{return {name,ok:true,...await fn()};}catch(e){return {name,ok:false,error:String(e.message||e)};}}));console.log(JSON.stringify(results));if(results.some(x=>!x.ok))process.exitCode=1;
