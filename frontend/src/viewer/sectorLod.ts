import type {SectorInfo} from "./sceneArchive";
export type TextureLevel=512|1024|2048;
export function sectorDistance(s:SectorInfo,lat:number,lon:number){
 const a=s.anchor,b=s.bounds,x=(((lon-a.lon+540)%360)-180)*111195*Math.cos((lat+a.lat)*Math.PI/360),z=(a.lat-lat)*111195;
 if(!b)return Math.hypot(x,z);
 return Math.hypot(Math.max(b.minX-x,0,x-b.maxX),Math.max(b.minZ-z,0,z-b.maxZ));
}
/** Preserve all measured geometry; only the texture sampling resolution changes. */
export function texturePlan(sectors:SectorInfo[],lat:number,lon:number,mobile:boolean,fps:number,previous:ReadonlyMap<string,TextureLevel>){
 const out=new Map<string,TextureLevel>(),budget=mobile?12*1024*1024:24*1024*1024;let pixels=0;
 const sorted=[...sectors].sort((a,b)=>sectorDistance(a,lat,lon)-sectorDistance(b,lat,lon));
 // Reserve a baseline for every sector before allocating higher resolutions.
 for(const s of sorted){out.set(s.id,512);pixels+=(s.photos??24)*512**2;}
 for(const s of sorted){
  const n=s.photos??24,d=sectorDistance(s,lat,lon),old=previous.get(s.id)??512;
  const near=d<(old>=2048?21:15),mid=d<(old>=1024?65:50);
  const target:TextureLevel=(!mobile&&near&&fps>=40)?2048:mid&&fps>=23?1024:512;
  for(const size of [2048,1024] as const){if(size>target)continue;const delta=n*(size**2-512**2);if(pixels+delta<=budget){out.set(s.id,size);pixels+=delta;break;}}
 }
 return out;
}
