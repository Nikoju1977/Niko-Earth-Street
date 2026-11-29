import {validateArchive,type SceneArchive,type ScenePart} from "./sceneArchive.ts";
import {stitchTriangles,transform,type Pose,type Tri,type V3} from "./meshStitch.ts";
function faces(p:ScenePart){
 const n=p.index?.length??p.position.length/3,out:{ids:V3;tri:Tri;material:number}[]=[];let group=0;
 for(let i=0;i<n;i+=3){while(group+1<p.groups.length&&i>=p.groups[group].start+p.groups[group].count)group++;
 const ids=[0,1,2].map(j=>p.index?p.index[i+j]:i+j) as V3;
 const tri=ids.map(k=>[p.position[k*3],p.position[k*3+1],p.position[k*3+2]]) as Tri;
 out.push({ids,tri,material:p.groups[group]?.materialIndex??0});}
 return out;
}
export function archivePoints(a:SceneArchive):V3[]{
 validateArchive(a);const total=a.parts.reduce((n,p)=>n+p.position.length/3,0),step=Math.max(1,Math.ceil(total/10000)),out:V3[]=[];
 let i=0;for(const p of a.parts)for(let k=0;k<p.position.length;k+=3){if(i++%step===0)out.push([p.position[k],p.position[k+1],p.position[k+2]]);}
 return out;
}
/** Pose maps incoming local coordinates into the reference local coordinates, from surveyed common landmarks. */
export function mergeArchives(reference:SceneArchive,incoming:SceneArchive,pose:Pose){
 const a=validateArchive(reference),b=validateArchive(incoming);
 if(![pose.x,pose.y,pose.z,pose.yaw].every(Number.isFinite)||Math.hypot(pose.x,pose.z)>100||Math.abs(pose.y)>15)throw Error("Raccord hors limites");
 const previous=a.parts.flatMap(p=>faces(p).map(f=>f.tri));let count=previous.length,removed=0;
 const parts=[...a.parts];
 for(const p of b.parts){
  const source=faces(p),triangles=source.map(f=>f.tri.map(v=>transform(v,pose)) as Tri);
  if(count>=120000)throw Error("Budget global de triangles atteint");
  const result=stitchTriangles(previous,triangles,120000-count);removed+=result.removed;
  if(!result.pieces.length)continue;
  const byMaterial=new Map<number,typeof result.pieces>();for(const piece of result.pieces){const id=source[piece.face].material,list=byMaterial.get(id)??[];list.push(piece);byMaterial.set(id,list);}
  const position:number[]=[],uv:number[]=[],color:number[]=[],groups:ScenePart["groups"]=[],materials:ScenePart["materials"]=[];
  for(const [id,pieces] of byMaterial){const start=position.length/3,materialIndex=materials.length;materials.push(p.materials[id]);
   for(const piece of pieces){const f=source[piece.face];position.push(...piece.triangle.flat());for(const w of piece.weights){if(p.uv)for(let j=0;j<2;j++)uv.push(w.reduce((s,v,i)=>s+v*p.uv![2*f.ids[i]+j],0));if(p.color)for(let j=0;j<3;j++)color.push(w.reduce((s,v,i)=>s+v*p.color![3*f.ids[i]+j],0));}}
   groups.push({start,count:position.length/3-start,materialIndex});
  }
  parts.push({position:new Float32Array(position),index:null,uv:p.uv?new Float32Array(uv):null,color:p.color?new Float32Array(color):null,groups,materials});
  for(const piece of result.pieces)previous.push(piece.triangle);count+=result.pieces.length;
 }
 const added=count-a.parts.reduce((n,p)=>n+(p.index?.length??p.position.length/3)/3,0);
 return {archive:validateArchive({version:1,saved:Date.now(),anchor:{...a.anchor},parts}),added,removed,total:count};
}
