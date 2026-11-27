import {global,sourceURL,Z} from '../geo.mjs';
const cases=[['EOX',14,47.55,-1.4],['IGN',18,47.55,-1.4],['USGS',16,25.76,-80.19]];
for(const [source,z,lat,lon] of cases){
 const [x,y]=global(lat,lon),factor=2**(Z-z),url=sourceURL(source,z,Math.floor(x/factor),Math.floor(y/factor));
 try{const r=await fetch(url,{headers:{Origin:'https://nikoju1977.github.io'},signal:AbortSignal.timeout(15000)});const b=new Uint8Array(await r.arrayBuffer());const type=r.headers.get('content-type')||'';const jpeg=b[0]===255&&b[1]===216;const png=b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71;const cors=r.headers.get('access-control-allow-origin');if(!r.ok||!type.startsWith('image/')||b.length<200||!(jpeg||png)||!(cors==='*'||cors==='https://nikoju1977.github.io'))throw Error('HTTP '+r.status+' / '+type+' / CORS '+cors);console.log('PASS '+source+' real image '+b.length+' bytes; CORS '+cors);}catch(e){console.error('FAIL '+source+' '+e.message);process.exitCode=1;}
}
