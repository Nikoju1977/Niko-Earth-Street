import type { RoadPoint } from "./roadGeometry";

// Same public destination as the existing “Explorer la zone pilote” button.
// Appearance only: the source supplies road axes and footprints, not surveyed curbs.
export const STREET_PILOT = {lat:47.559508,lon:-1.401836,radius:290} as const;
export const PILOT_SLAB_LIMIT = 680;
const URBAN = new Set(["minor","tertiary","secondary","primary"]);
export const pilotStreetKind = (kind:string,bridge:boolean,tunnel:boolean) => !bridge&&!tunnel&&URBAN.has(kind);
export const inPilot = (x:number,z:number,center:RoadPoint) => Math.hypot(x-center[0],z-center[1]) <= STREET_PILOT.radius;

export function facadeBayCount(span:number,nominal:number) {
  // A complete cell on each face keeps painted doors and windows off the corners.
  return Math.max(1,Math.round(span/nominal));
}

export function facadeFloorUV(base:number,top:number,origin:number,storey:number,ground:boolean):[number,number] {
  // Start the painted door at ground level, not at the buried foundation.
  // Align the eaves to the top of a full storey so the roof cannot cut through a window.
  if(ground){
    const scale=Math.max(.15,top-origin);
    return [(base-origin)/scale,1];
  }
  return [0,Math.max(1,Math.round((top-base)/storey))];
}

type Point = RoadPoint;
export type Slab = { innerA:Point; innerB:Point; outerA:Point; outerB:Point; roadA:Point };
export function pilotSlabs(a:Point,b:Point,width:number,center:Point,usable:(point:Point)=>boolean,budget:number):Slab[] {
  const out:Slab[]=[];
  if (![...a,...b,width,budget].every(Number.isFinite)||width<=0||budget<1)return out;
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  if(len<4)return out;
  const nx=-dz/len,nz=dx/len;
  const count=Math.ceil((len-1.6)/2.8);
  const step=(len-1.6)/count;
  for(let i=0;i<count&&out.length<budget;i++){
    const start=.8+i*step,end=start+step;
    const at=(d:number,s:number):Point=>[a[0]+dx/len*d+nx*s,a[1]+dz/len*d+nz*s];
    if(!inPilot(...at(start,0),center)||!inPilot(...at(end,0),center)) continue;
    for(const dir of [-1,1]){
      const near=(width/2+.065)*dir,far=near+dir*1.12;
      const innerA=at(start,near),innerB=at(end,near),outerA=at(start,far),outerB=at(end,far);
      const mid=(start+end)/2;
      if(![innerA,innerB,outerA,outerB,at(mid,near),at(mid,far),at(mid,(near+far)/2)].every(usable))continue;
      out.push({innerA,innerB,outerA,outerB,roadA:at(start,0)});
      if(out.length>=budget)break;
    }
  }
  return out;
}
