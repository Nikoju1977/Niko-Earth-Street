import type {Point} from "./depthCloud";
type V2=[number,number];
type Triangle=[Point,Point,Point];
type RecordFace={p:Triangle;normal:Point;axis:number;min:Point;max:Point};
const cross=(a:Point,b:Point):Point=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a:Point,b:Point):Point=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a:Point,b:Point)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const area2=(a:V2,b:V2,c:V2)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const project=(p:Point,axis:number):V2=>axis===0?[p[1],p[2]]:axis===1?[p[0],p[2]]:[p[0],p[1]];
function overlap(a:V2[],b:V2[]){
 let polygon=a;const sign=Math.sign(area2(b[0],b[1],b[2]));if(!sign)return 0;
 for(let k=0;k<3&&polygon.length;k++){
  const out:V2[]=[],u=b[k],v=b[(k+1)%3];let prev=polygon[polygon.length-1],d0=sign*area2(u,v,prev);
  for(const p of polygon){const d1=sign*area2(u,v,p);if((d0>=0)!==(d1>=0)){const t=d0/(d0-d1);out.push([prev[0]+t*(p[0]-prev[0]),prev[1]+t*(p[1]-prev[1])]);}if(d1>=0)out.push(p);prev=p;d0=d1;}polygon=out;
 }
 let area=0;for(let i=1;i+1<polygon.length;i++)area+=area2(polygon[0],polygon[i],polygon[i+1]);return Math.abs(area)*.5;
}
function record(p:Triangle):RecordFace|null{
 const n=cross(sub(p[1],p[0]),sub(p[2],p[0])),l=Math.hypot(...n);if(l<1e-8||!Number.isFinite(l))return null;
 const normal=n.map(v=>v/l) as Point;const axis=[0,1,2].sort((a,b)=>Math.abs(normal[b])-Math.abs(normal[a]))[0];
 return {p:p.map(v=>[...v]) as Triangle,normal,axis,min:[0,1,2].map(i=>Math.min(...p.map(v=>v[i]))) as Point,max:[0,1,2].map(i=>Math.max(...p.map(v=>v[i]))) as Point};
}
/** A bounded spatial index of already accepted surfaces. No invented hole filling. */
export class SurfaceCoverage{
 private buckets=new Map<string,number[]>();private faces:RecordFace[]=[];
 public rejected=0;
 private tolerance:number;private bin:number;
 constructor(tolerance=.025,bin=.16){this.tolerance=tolerance;this.bin=bin;}
 private keys(f:RecordFace,pad:number){const lo=f.min.map(v=>Math.floor((v-pad)/this.bin)),hi=f.max.map(v=>Math.floor((v+pad)/this.bin));const keys:string[]=[];for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++)keys.push(x+":"+y+":"+z);return keys;}
 accept(p:Triangle){
  const f=record(p);if(!f)return false;const seen=new Set<number>(),a=f.p.map(v=>project(v,f.axis)),area=Math.abs(area2(a[0],a[1],a[2]))*.5;
  for(const key of this.keys(f,this.tolerance))for(const id of this.buckets.get(key)??[]){
   if(seen.has(id))continue;seen.add(id);const g=this.faces[id];
   if(Math.abs(dot(f.normal,g.normal))<.96)continue;
   if([0,1,2].some(i=>f.min[i]>g.max[i]+this.tolerance||g.min[i]>f.max[i]+this.tolerance))continue;
   if(f.p.some(v=>Math.abs(dot(sub(v,g.p[0]),g.normal))>this.tolerance)||g.p.some(v=>Math.abs(dot(sub(v,f.p[0]),f.normal))>this.tolerance))continue;
   const b=g.p.map(v=>project(v,f.axis));
   // Shared edges are not overlap. Reject partial overlaps rather than invent a clipped surface.
   if(overlap(a,b)>Math.max(1e-9,area*.005)){this.rejected++;return false;}
  }
  const id=this.faces.length;this.faces.push(f);for(const key of this.keys(f,0)){const bucket=this.buckets.get(key);if(bucket)bucket.push(id);else this.buckets.set(key,[id]);}return true;
 }
}
