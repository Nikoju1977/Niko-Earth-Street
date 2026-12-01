import {transform,type Pose,type V3} from "./meshStitch.ts";
type Pair={scan:V3;world:V3;d:number};
export function refinePose(reference:V3[],incoming:V3[],initial:Pose){
 const fallback={pose:initial,matches:0,error:null as number|null,refined:false};
 if(reference.length<30||incoming.length<30||!Object.values(initial).every(Number.isFinite))return fallback;
 const radius=.12,bin=.12,key=(p:V3)=>p.map(v=>Math.floor(v/bin)).join(":");
 const buckets=new Map<string,V3[]>();
 const step=Math.max(1,Math.ceil(reference.length/60000));
 for(let i=0;i<reference.length;i+=step){const p=reference[i];if(!p.every(Number.isFinite))continue;const k=key(p),list=buckets.get(k)??[];if(list.length<64){list.push(p);buckets.set(k,list);}}
 const sampleStep=Math.max(1,Math.ceil(incoming.length/2400)),samples=incoming.filter((p,i)=>i%sampleStep===0&&p.every(Number.isFinite));
 function matches(pose:Pose){
  const pairs:Pair[]=[];
  for(const scan of samples){const q=transform(scan,pose),base=q.map(v=>Math.floor(v/bin));let best:V3|null=null,d=radius;
   for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)for(const p of buckets.get([base[0]+x,base[1]+y,base[2]+z].join(":"))??[]){const e=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);if(e<d){best=p;d=e;}}
   if(best)pairs.push({scan,world:best,d});
  }
  pairs.sort((a,b)=>a.d-b.d);return pairs.slice(0,Math.ceil(pairs.length*.8));
 }
 const sufficient=(p:Pair[])=>p.length>=30&&p.length>=samples.length*.2;
 const error=(p:Pair[])=>Math.sqrt(p.reduce((s,v)=>s+v.d*v.d,0)/p.length);
 const start=matches(initial);if(!sufficient(start))return fallback;
 const initialError=error(start);let pose=initial,best=start,bestError=initialError;
 for(let iter=0;iter<6;iter++){
  const pairs=matches(pose);if(!sufficient(pairs))break;
  const avg=(k:"scan"|"world")=>[0,1,2].map(j=>pairs.reduce((s,p)=>s+p[k][j],0)/pairs.length) as V3;
  const a=avg("scan"),b=avg("world");let xx=0,zz=0,xz=0,d=0,e=0;
  for(const p of pairs){const x=p.scan[0]-a[0],z=p.scan[2]-a[2],u=p.world[0]-b[0],v=p.world[2]-b[2];xx+=x*x;zz+=z*z;xz+=x*z;d+=x*u+z*v;e+=z*u-x*v;}
  if((xx+zz)/pairs.length<.05||(xx*zz-xz*xz)/(xx+zz)**2<.01||Math.hypot(d,e)<1e-6)break;
  const yaw=Math.atan2(e,d),q=transform(a,{x:0,y:0,z:0,yaw}),next={x:b[0]-q[0],y:b[1]-q[1],z:b[2]-q[2],yaw};
  const angle=Math.atan2(Math.sin(yaw-initial.yaw),Math.cos(yaw-initial.yaw));
  if(Math.abs(angle)>Math.PI/60||Math.hypot(next.x-initial.x,next.y-initial.y,next.z-initial.z)>.08)break;
  const p=matches(next);if(!sufficient(p)||p.length<start.length*.95)break;
  const err=error(p);if(err>=bestError-1e-5)break;pose=next;best=p;bestError=err;
 }
 if(bestError>initialError*.85||bestError>.045)return {...fallback,matches:start.length,error:initialError};
 return {pose,matches:best.length,error:bestError,refined:true};
}
