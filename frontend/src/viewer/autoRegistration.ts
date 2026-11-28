import {transform,type Pose,type V3} from "./meshStitch.ts";
import {refinePose} from "./scanRegistration.ts";
const dist=(a:V3,b:V3)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
/** A local search around a single known correspondence; never a global relocalizer. */
export function suggestRegistration(reference:V3[],incoming:V3[],seed:{scan:V3;world:V3;yaw:number}){
 if(reference.length<30||incoming.length<30||![...seed.scan,...seed.world,seed.yaw].every(Number.isFinite))throw Error("Deux relevés suffisamment denses et un repère commun requis");
 const bin=.14,keys=(p:V3)=>p.map(v=>Math.floor(v/bin)),index=new Map<string,V3[]>();
 const step=Math.max(1,Math.ceil(reference.length/12000));
 for(let i=0;i<reference.length;i+=step){const p=reference[i];if(!p.every(Number.isFinite))continue;const k=keys(p).join(":"),list=index.get(k)??[];if(list.length<32){list.push(p);index.set(k,list);}}
 const stride=Math.max(1,Math.ceil(incoming.length/360)),sample=incoming.filter((p,i)=>i%stride===0&&p.every(Number.isFinite));
 if(sample.length<30)throw Error("Relevé trop peu dense");
 function evaluate(pose:Pose){
  let sum=0,count=0;const unique=new Set<V3>();const matched:V3[]=[];
  const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
  for(const p of sample){const q:V3=[c*p[0]+s*p[2]+pose.x,p[1]+pose.y,-s*p[0]+c*p[2]+pose.z],a=keys(q);let best=.12,nearest:V3|null=null;
   for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)for(const r of index.get([a[0]+x,a[1]+y,a[2]+z].join(":"))??[]){const d=dist(q,r);if(d<best){best=d;nearest=r;}}
   if(nearest){sum+=best*best;count++;unique.add(nearest);matched.push(p);}
  }
  const ratio=count/sample.length,error=count?Math.sqrt(sum/count):Infinity;
  return {pose,count,unique:unique.size,ratio,error,score:ratio-error*3,matched};
 }
 const candidates:ReturnType<typeof evaluate>[]=[];
 for(let angle=-15;angle<=15;angle+=5){const yaw=seed.yaw+angle*Math.PI/180,q=transform(seed.scan,{x:0,y:0,z:0,yaw});
  for(const dx of [-.1,0,.1])for(const dz of [-.1,0,.1])for(const dy of [-.06,0,.06]){
   const p={yaw,x:seed.world[0]-q[0]+dx,y:seed.world[1]-q[1]+dy,z:seed.world[2]-q[2]+dz};
   const e=evaluate(p);if(e.ratio>=.25&&e.unique>=20)candidates.push(e);
  }
 }
 candidates.sort((a,b)=>b.score-a.score);const best=candidates[0];
 if(!best)throw Error("Aucun recouvrement suffisamment fiable : utilisez plusieurs repères.");
 const refined=refinePose(reference,incoming,best.pose),final=evaluate(refined.pose);
 if(final.ratio<.35||final.unique<25||final.unique<final.count*.45||final.error>.055)throw Error("Recouvrement insuffisant : recalage automatique refusé.");
 // Reject line-like or single flat horizontal geometry: a plausible match is not a unique match.
 const a=final.matched,mean=[0,1,2].map(j=>a.reduce((s,p)=>s+p[j],0)/a.length);
 let xx=0,zz=0,xz=0,yy=0;for(const p of a){const x=p[0]-mean[0],z=p[2]-mean[2];xx+=x*x;zz+=z*z;xz+=x*z;yy+=(p[1]-mean[1])**2;}
 if((xx+zz)/a.length<.05||(xx*zz-xz*xz)/(xx+zz)**2<.015||yy/a.length<.005)throw Error("Géométrie trop uniforme : choisissez des repères distinctifs.");
 const rival=candidates.find(v=>Math.abs(v.pose.yaw-final.pose.yaw)>7*Math.PI/180||Math.hypot(v.pose.x-final.pose.x,v.pose.y-final.pose.y,v.pose.z-final.pose.z)>.15);
 if(rival&&rival.score>=final.score-.035)throw Error("Plusieurs alignements plausibles : utilisez les repères manuels.");
 if(dist(transform(seed.scan,final.pose),seed.world)>.18)throw Error("Recalage incohérent avec le repère choisi.");
 return {pose:final.pose,error:final.error,overlap:final.ratio,matches:final.count};
}
