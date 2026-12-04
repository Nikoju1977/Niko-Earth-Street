import {lonLatToGlobal} from "./geo.ts";
import type {TileBuilding} from "../lib/types.ts";
export const VILLAGE_BOUNDS=[-1.4058,47.5575,-1.3989,47.5610] as const;
export type VillageRecord=[eave:number|null,rise:number|null,floors:number|null,use:number,wall:number,roof:number,rings:number[][]];
export interface VillageBuilding extends TileBuilding { village?: {eave:number|null,rise:number|null,floors:number|null,use:number,wall:number,roof:number} }
const [west,south,east,north]=VILLAGE_BOUNDS;
const nw=lonLatToGlobal(north,west),se=lonLatToGlobal(south,east);
export function useVillageBuildings(original:readonly TileBuilding[],records:readonly VillageRecord[],x:number,y:number,extent:number,lod:"detail"|"coarse"="detail"):VillageBuilding[]{
 if(lod==="coarse")return [];
 if (x!==Math.floor(nw.gx)||y!==Math.floor(nw.gy)||!records.length||!Number.isFinite(extent)||extent<=0)return [...original];
 const xmin=(nw.gx-x)*extent,xmax=(se.gx-x)*extent,ymin=(nw.gy-y)*extent,ymax=(se.gy-y)*extent;
 const inside=(ring:number[])=>ring.length>=8&&ring.every((v,i)=>i%2?v>ymin&&v<ymax:v>xmin&&v<xmax);
 const reference:VillageBuilding[]=[];
 for(const [eave,rise,floors,use,wall,roof,rings] of records){
  const converted=rings.map(r=>{
   const out:number[]=[];
   for(let i=0;i<r.length;i+=2){const g=lonLatToGlobal(r[i+1],r[i]);out.push((g.gx-x)*extent,(g.gy-y)*extent);}
   return out;
  });
  if(!converted.length||!converted.every(inside))continue;
  reference.push({h:eave??(use===2?2.45:5),mh:0,church:use===1,rings:converted,village:{eave,rise,floors,use,wall,roof}});
 }
 if(reference.length<100)return [...original];
 // At the seam, avoid drawing one building twice when footprints cross the coverage boundary.
 const box=(r:number[])=>{
  const b=[Infinity,Infinity,-Infinity,-Infinity];
  for(let i=0;i<r.length;i+=2){b[0]=Math.min(b[0],r[i]);b[1]=Math.min(b[1],r[i+1]);b[2]=Math.max(b[2],r[i]);b[3]=Math.max(b[3],r[i+1]);}
  return b;
 };
 const refs=reference.map(b=>box(b.rings[0]));
 const outside=original.filter(b=>{
  const ring=b.rings[0];if(!ring?.length)return true;
  if(inside(ring))return false;
  const [a,c,d,e]=box(ring),area=(d-a)*(e-c);
  if(area<=0||d<=xmin||a>=xmax||e<=ymin||c>=ymax)return true;
  return !refs.some(([u,v,w,t])=>{
   const overlap=Math.max(0,Math.min(w,d)-Math.max(u,a))*Math.max(0,Math.min(t,e)-Math.max(v,c));
   return overlap>=.55*area&&overlap>=.50*(w-u)*(t-v);
  });
 });
 return [...outside,...reference];
}
