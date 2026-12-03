/** When a footprint isn't a convex quadrilateral, let the caller use its exact flat cap. */
type P = readonly [number,number];
type V = [number,number,number];
type T = [V,V,V];
const mix=(a:P,b:P,t:number):P=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const dist=(a:P,b:P)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const cross=(a:P,b:P,c:P)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const lift=(p:P,y:number):V=>[p[0],y,p[1]];
const flatten=(a:P,b:P,c:P)=>{
 const d=dist(a,c);
 return d>.1&&Math.abs(cross(a,c,b))/d<.045&&dist(a,b)+dist(b,c)<d+.03;
};
export function containedRoof(ring:readonly P[],y:number,rise:number,kind:"gable"|"hip"){
 if(!Number.isFinite(y)||!Number.isFinite(rise)||rise<.18||ring.some(p=>!p.every(Number.isFinite)))return null;
 const q=ring.filter((p,i)=>dist(p,ring[(i+1)%ring.length])>.04);
 let removal=true;
 while(removal&&q.length>4){
  removal=false;
  for(let i=0;i<q.length;i++)if(flatten(q[(i+q.length-1)%q.length],q[i],q[(i+1)%q.length])){q.splice(i,1);removal=true;break;}
 }
 if(q.length!==4)return null;
 const signs=q.map((p,i)=>cross(p,q[(i+1)%4],q[(i+2)%4]));
 if(!(signs.every(v=>v>1)||signs.every(v=>v< -1)))return null;
 const lengths=q.map((p,i)=>dist(p,q[(i+1)%4]));
 const offset=lengths[0]+lengths[2]>=lengths[1]+lengths[3]?0:1;
 const [a,b,c,d]=[q[offset],q[(offset+1)%4],q[(offset+2)%4],q[(offset+3)%4]];
 const w=(dist(a,d)+dist(b,c))/2;
 const midA=mix(a,d,.5),midB=mix(b,c,.5),length=dist(midA,midB);
 if(w<1.6||length<1.6||Math.max(dist(a,d),dist(b,c))>2*Math.min(dist(a,d),dist(b,c)))return null;
 // All ridge points are convex combinations of vertices, never box projections.
 const ratio=kind==="hip"?Math.min(.46,w/(2*length)):0;
 const r1=mix(midA,midB,ratio),r2=mix(midB,midA,ratio);
 const effectiveRise=Math.min(rise,7,w*.85);
 const A=lift(a,y),B=lift(b,y),C=lift(c,y),D=lift(d,y),R=lift(r1,y+effectiveRise),S=lift(r2,y+effectiveRise);
 const roof:T[]=[[A,B,S],[A,S,R],[D,R,S],[D,S,C]];
 const sides:T[]=[];
 if(kind==="gable"){sides.push([A,R,D],[B,C,S]);}
 else roof.push([A,R,D],[B,C,S]);
 const chimney=mix(r1,r2,.20),axis=mix(r1,r2,.95),angle=Math.atan2(axis[1]-r1[1],axis[0]-r1[0]);
 return {roof,sides,effectiveRise,span:w,length,chimney,angle};
}

/** Architectural fallback for measured irregular footprints: clip the ridge into the
 * triangulated polygon. No roof or gable triangle can extend beyond its footprint. */
export function clippedGable(
 ring:readonly P[],faces:readonly (readonly number[])[],origin:P,axis:P,y:number,rise:number,
){
 const crosswise=(p:P)=>-(p[0]-origin[0])*axis[1]+(p[1]-origin[1])*axis[0];
 const half=Math.max(...ring.map(p=>Math.abs(crosswise(p))));
 if(half<.8||rise<.18||!Number.isFinite(half+rise+y)||!faces.length)return null;
 const h=(p:P)=>y+Math.min(rise,half*1.35,6.7)*Math.max(0,1-Math.abs(crosswise(p))/half);
 const cut=(a:P,b:P,da:number,db:number)=>mix(a,b,da/(da-db));
 const roof:T[]=[],sides:T[]=[];
 for(const ids of faces){
  if(ids.length!==3||ids.some(i=>i<0||i>=ring.length))return null;
  const tri=ids.map(i=>ring[i]);
  for(const sign of [-1,1]){
   const clipped:P[]=[];
   for(let i=0;i<3;i++){
    const a=tri[i],b=tri[(i+1)%3],da=crosswise(a)*sign,db=crosswise(b)*sign;
    if(da>=0)clipped.push(a);
    if(da*db<0)clipped.push(cut(a,b,da,db));
   }
   for(let i=1;i+1<clipped.length;i++){
    const [a,b,c]=[clipped[0],clipped[i],clipped[i+1]];
    if(Math.abs(cross(a,b,c))>1e-6)roof.push([lift(a,h(a)),lift(b,h(b)),lift(c,h(c))]);
   }
  }
 }
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],da=crosswise(a),db=crosswise(b);
  const pts=da*db<0?[a,cut(a,b,da,db),b]:[a,b];
  for(let j=1;j<pts.length;j++){
   const p=pts[j-1],q=pts[j],hp=h(p),hq=h(q);
   if(hq-y>.001)sides.push([lift(p,y),lift(q,hq),lift(q,y)]);
   if(hp-y>.001)sides.push([lift(p,y),lift(p,hp),lift(q,hq)]);
  }
 }
 return roof.length?{roof,sides}:null;
}
