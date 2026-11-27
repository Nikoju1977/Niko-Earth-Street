import {global,coords,Z,wrap,clamp,IMAGERY,regionalCandidates,sourceURL} from '../geo.mjs';
export const TILE=256,MIN_Z=2,MAX_Z=19;
export function mapPoint(lat,lon,z){const [x,y]=global(lat,lon);return [x*2**(z-Z)*TILE,y*2**(z-Z)*TILE];}
export function mapCoords(x,y,z){return coords(x/TILE*2**(Z-z),y/TILE*2**(Z-z));}
export function normalizedCenter(x,y,z){const n=TILE*2**z;return [wrap(x,n),clamp(y,0,n-1e-6)];}
export function zoomCenter(center,z,next,dx=0,dy=0){const s=2**(next-z);return normalizedCenter((center[0]+dx)*s-dx,(center[1]+dy)*s-dy,next);}
export function photoTiles(center,z,w,h){const n=2**z,x0=center[0]-w/2,y0=center[1]-h/2,out=[];for(let y=Math.floor(y0/TILE);y<=Math.floor((y0+h)/TILE);y++)for(let x=Math.floor(x0/TILE);x<=Math.floor((x0+w)/TILE);x++){if(y<0||y>=n)continue;out.push({x:wrap(x,n),y,dx:x*TILE-x0,dy:y*TILE-y0,p:Math.hypot((x+.5)*TILE-center[0],(y+.5)*TILE-center[1])});}return out.sort((a,b)=>a.p-b.p);}
export function photoRequests(t,z,onlySatellite=false){const [lat,lon]=mapCoords((t.x+.5)*TILE,(t.y+.5)*TILE,z);const sources=(!onlySatellite&&z>=10?regionalCandidates(lat,lon):[]).concat('EOX');return sources.map(source=>{const sz=Math.min(z,IMAGERY[source].maxZoom),factor=2**(z-sz),x=Math.floor(t.x/factor),y=Math.floor(t.y/factor);return {source,z:sz,x,y,u:(t.x%factor)/factor,v:(t.y%factor)/factor,s:1/factor,url:sourceURL(source,sz,x,y)};});}
export function parseMapZoom(value){if(value===null||String(value).trim()==='')return 17;const z=Number(value);return Number.isFinite(z)?clamp(Math.round(z),MIN_Z,MAX_Z):17;}
