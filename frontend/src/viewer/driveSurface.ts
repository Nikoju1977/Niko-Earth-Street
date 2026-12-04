/** Collision shapes in the source tile's coordinate system (same as the painted water). */
type Point = readonly [number, number];
type Line = {kind:string;pts:number[];bridge?:boolean;tunnel?:boolean};
type Area = {kind:string;rings:number[][]};
type Bounds = [number,number,number,number];
export type WaterMask = {
  polygons: {bounds:Bounds;rings:number[][]}[];
  channels: {bounds:Bounds;a:Point;b:Point;r:number}[];
};
const WATERWAY_WIDTH:Record<string,number>={river:9,canal:6,stream:2.5,ditch:1.5,drain:1.5};
export const waterwayWidth=(kind:string)=>Object.hasOwn(WATERWAY_WIDTH,kind)?WATERWAY_WIDTH[kind]:3;
export const roadCarriesCar=(kind:string)=>!["rail","path","pedestrian"].includes(kind);
export function distanceToSegment(x:number,z:number,ax:number,az:number,bx:number,bz:number){
  const u=bx-ax,v=bz-az,d=u*u+v*v;
  const t=d>0?Math.max(0,Math.min(1,((x-ax)*u+(z-az)*v)/d)):0;
  return Math.hypot(x-ax-t*u,z-az-t*v);
}
export function makeWaterMask(areas:Area[],lines:Line[],unitsPerMetre:number):WaterMask{
  const polygons:WaterMask["polygons"]=[];
  for(const a of areas){
    if(a.kind!=="water")continue;
    const rings=a.rings.filter(r=>r.length>=6&&r.length%2===0&&r.every(Number.isFinite));
    const outer=a.rings[0];
    if(!outer||rings[0]!==outer)continue;
    const bounds:Bounds=[Infinity,Infinity,-Infinity,-Infinity];
    for(let i=0;i<outer.length;i+=2){
      bounds[0]=Math.min(bounds[0],outer[i]);bounds[1]=Math.min(bounds[1],outer[i+1]);
      bounds[2]=Math.max(bounds[2],outer[i]);bounds[3]=Math.max(bounds[3],outer[i+1]);
    }
    polygons.push({bounds,rings});
  }
  const channels:WaterMask["channels"]=[];
  for(const l of lines){
    if(l.tunnel)continue;
    const r=waterwayWidth(l.kind)*unitsPerMetre/2;
    for(let i=0;i+3<l.pts.length;i+=2){
      const [x,z,u,v]=l.pts.slice(i,i+4);
      if(![x,z,u,v,r].every(Number.isFinite)||r<=0||(x===u&&z===v))continue;
      channels.push({a:[x,z],b:[u,v],r,bounds:[Math.min(x,u)-r,Math.min(z,v)-r,Math.max(x,u)+r,Math.max(z,v)+r]});
    }
  }
  return {polygons,channels};
}
function inBounds(x:number,z:number,b:Bounds){return x>=b[0]&&z>=b[1]&&x<=b[2]&&z<=b[3];}
function inWaterPolygon(p:WaterMask["polygons"][number],x:number,z:number){
  if(!inBounds(x,z,p.bounds))return false;
  let inside=false;
  for(const ring of p.rings)for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
    const ax=ring[i],az=ring[i+1],bx=ring[j],bz=ring[j+1];
    if(ax===bx&&az===bz)continue;
    if(x>=Math.min(ax,bx)&&x<=Math.max(ax,bx)&&z>=Math.min(az,bz)&&z<=Math.max(az,bz)&&
      Math.abs((x-ax)*(bz-az)-(z-az)*(bx-ax))<1e-5)return true;
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
  }
  return inside;
}
export function waterAt(mask:WaterMask,x:number,z:number){
  return mask.polygons.some(p=>inWaterPolygon(p,x,z))||
    mask.channels.some(c=>inBounds(x,z,c.bounds)&&distanceToSegment(x,z,...c.a,...c.b)<=c.r);
}

/** A broad edge-connected polygon with consistently near-zero elevations is sea/estuary.
 * Discard radar/DEM spikes over that polygon only, not over land, islands or high lakes.
 */
export function levelCoastalWater(h:Float32Array,size:number,extent:number,mask:WaterMask){
  if(size<17||h.length!==size*size||!(extent>0))return h;
  const n=size-1,unit=extent/n,stride=Math.max(1,Math.floor(n/32));
  let out:Float32Array|undefined;
  for(const p of mask.polygons){
    const [a,b,c,d]=p.bounds;
    if(c-a<extent/9||d-b<extent/9||!(a<=0||b<=0||c>=extent||d>=extent))continue;
    const i0=Math.max(0,Math.ceil(a/unit)),i1=Math.min(n,Math.floor(c/unit));
    const j0=Math.max(0,Math.ceil(b/unit)),j1=Math.min(n,Math.floor(d/unit));
    let wet=0,low=0,edge=0;
    for(let i=0;i<=n;i+=stride){
      for(const [x,z] of [[i,0],[i,n],[0,i],[n,i]]){
        if(Math.abs(h[z*size+x])<=2.5&&inWaterPolygon(p,x*unit,z*unit))edge++;
      }
    }
    if(edge<5)continue;
    for(let j=j0;j<=j1;j+=stride)for(let i=i0;i<=i1;i+=stride){
      if(!inWaterPolygon(p,i*unit,j*unit))continue;
      wet++;if(h[j*size+i]<=2.5)low++;
    }
    if(wet<20||low/wet<.65)continue;
    out??=h.slice();
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      if(inWaterPolygon(p,i*unit,j*unit))out[j*size+i]=0;
    }
  }
  return out??h;
}
export function onRoadDeck(decks:{pts:number[];hw:number;drive?:boolean}[],x:number,z:number){
  for(const d of decks){
    if(!d.drive)continue;
    for(let i=0;i+3<d.pts.length;i+=2){
      const ax=d.pts[i],az=d.pts[i+1],bx=d.pts[i+2],bz=d.pts[i+3];
      const u=bx-ax,v=bz-az,len=u*u+v*v;
      if(len===0)continue;
      const t=((x-ax)*u+(z-az)*v)/len;
      if(t>=0&&t<=1&&Math.abs((x-ax)*v-(z-az)*u)<=d.hw*Math.sqrt(len))return true;
      // Retain round joints inside the polyline, but no extension into water past its ends.
      if(i>0&&Math.hypot(x-ax,z-az)<=d.hw)return true;
    }
  }
  return false;
}
export function blocksRoadWater(mask:WaterMask,decks:Parameters<typeof onRoadDeck>[0],x:number,z:number,extent:number,metres:number){
  return waterAt(mask,x,z)&&!onRoadDeck(decks,x*metres/extent,z*metres/extent);
}
/** Keep the most important coincident carriageway; opposite encoding direction is not a second road. */
export function uniqueRoadLines<T extends Line>(roads:readonly T[],priority:(r:T)=>number):T[]{
  const chosen=new Map<string,T>();
  for(const road of roads){
    if(road.pts.length<4||road.pts.length%2!==0)continue;
    const pts:string[]=[];
    for(let i=0;i<road.pts.length;i+=2){
      const pair=road.pts[i]+","+road.pts[i+1];
      if(pair!==pts.at(-1))pts.push(pair);
    }
    if(pts.length<2)continue;
    const a=pts.join(";"),b=pts.reverse().join(";");
    const key=(road.bridge?"bridge":road.tunnel?"tunnel":"ground")+":"+(road.kind==="rail"?"rail:":"")+(a<b?a:b);
    const prev=chosen.get(key);
    if(!prev||priority(road)>priority(prev))chosen.set(key,road);
  }
  return [...chosen.values()];
}
