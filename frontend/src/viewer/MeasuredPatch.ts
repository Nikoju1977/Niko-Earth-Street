import * as THREE from "three";
import {refinePose} from "./scanRegistration";
import {stitchTriangles,transform,type Tri,type V3,type Pose} from "./meshStitch";
import type {LocalMesh} from "./localMesh";
import type {LocalAppearance} from "./photoMesh";
export function appendMeasuredPatch(group:THREE.Group,mesh:LocalMesh,appearance:LocalAppearance|undefined,pose:Pose){
 if(!Object.values(pose).every(Number.isFinite)||Math.hypot(pose.x,pose.z)>100||Math.abs(pose.y)>15)throw Error("Transformation hors limites");
 const previous:Tri[]=[];
 for(const child of group.children){if(!(child instanceof THREE.Mesh))throw Error("Le premier relevé doit être un maillage triangulé");
  const p=child.geometry.getAttribute("position"),idx=child.geometry.index,n=idx?.count??p.count;
  for(let i=0;i+2<n;i+=3){const t=[0,1,2].map(j=>{const k=idx?idx.getX(i+j):i+j;return [p.getX(k),p.getY(k),p.getZ(k)] as V3;}) as Tri;previous.push(t);}
 }
 const max=120000-previous.length;if(max<1)throw Error("Budget global de maillage atteint");
 const registration=refinePose(previous.flat(),mesh.vertices as V3[],pose);
 const verts=mesh.vertices.map(p=>transform(p as V3,registration.pose));
 const incoming=mesh.faces.map(f=>f.map(i=>verts[i]) as Tri);
 const {pieces,removed}=stitchTriangles(previous,incoming,max);
 if(!pieces.length)return {added:0,removed,total:previous.length,registration};
 const geometry=new THREE.BufferGeometry(),positions:number[]=[],uv:number[]=[],colors:number[]=[],materials:THREE.Material[]=[];
 const color=new THREE.Color();
 const bins=new Map<number,typeof pieces>();
 for(const piece of pieces){const id=appearance?appearance.faceMaterial[piece.face]:0;const b=bins.get(id)??[];b.push(piece);bins.set(id,b);}
 for(const [id,list] of bins){
  const start=positions.length/3,matIndex=materials.length;
  if(appearance){const texture=new THREE.CanvasTexture(appearance.images[id]);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;materials.push(new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false}));}
  else materials.push(new THREE.MeshStandardMaterial({color:mesh.colors?0xffffff:0xc2d8d0,vertexColors:!!mesh.colors,side:THREE.DoubleSide,roughness:.9}));
  for(const p of list){positions.push(...p.triangle.flat());const face=mesh.faces[p.face];
   for(const w of p.weights){
    if(appearance)for(let j=0;j<2;j++)uv.push(w.reduce((s,v,i)=>s+v*appearance.uv[face[i]][j],0));
    if(mesh.colors){const rgb=[0,1,2].map(j=>w.reduce((s,v,i)=>s+v*mesh.colors![face[i]][j]/255,0));color.setRGB(rgb[0],rgb[1],rgb[2],THREE.SRGBColorSpace);colors.push(color.r,color.g,color.b);}
   }
  }
  geometry.addGroup(start,positions.length/3-start,matIndex);
 }
 geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
 if(uv.length)geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
 if(colors.length)geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const next=new THREE.Mesh(geometry,materials);next.name="measured-gap-patch";group.add(next);
 return {added:pieces.length,removed,total:previous.length+pieces.length,registration};
}
