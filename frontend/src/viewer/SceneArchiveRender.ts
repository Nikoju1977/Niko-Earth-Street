import * as THREE from "three";
import {validateArchive,type SceneArchive,type ScenePart,type SceneMaterial} from "./sceneArchive";
type Anchor=SceneArchive["anchor"];
async function encode(canvas:HTMLCanvasElement){
 if(!canvas.width||!canvas.height||canvas.width>2048||canvas.height>2048)throw Error("Texture hors limites");
 return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Encodage texture impossible")),"image/png"));
}
export async function archiveGroup(group:THREE.Group,anchor:Anchor):Promise<SceneArchive>{
 const tasks:Promise<ScenePart>[]=[];
 for(const child of group.children){
  if(!(child instanceof THREE.Mesh))throw Error("Un décor triangulé est requis");
  const g=child.geometry,p=g.getAttribute("position"),uv=g.getAttribute("uv"),col=g.getAttribute("color");
  const arr=(a:THREE.BufferAttribute|THREE.InterleavedBufferAttribute)=>Float32Array.from(a.array);
  const position=arr(p),index=g.index?Uint32Array.from(g.index.array):null,texCoords=uv?arr(uv):null,color=col?arr(col):null;
  const groups=g.groups.map((q:{start:number;count:number;materialIndex?:number})=>({start:q.start,count:q.count,materialIndex:q.materialIndex??0}));
  const mats=Array.isArray(child.material)?child.material:[child.material];
  const materials=mats.map(async(m):Promise<SceneMaterial>=>{
   if(!(m instanceof THREE.MeshBasicMaterial||m instanceof THREE.MeshStandardMaterial))throw Error("Matériau non sauvegardable");
   const canvas=m.map?.image;
   if(m.map&&!(canvas instanceof HTMLCanvasElement))throw Error("Texture non sauvegardable");
   const basic=m instanceof THREE.MeshBasicMaterial,vertexColors=m.vertexColors,c=m.color.getHex();
   return {basic,vertexColors,color:c,photo:canvas?await encode(canvas):null};
  });
  tasks.push(Promise.all(materials).then(materials=>({position,index,uv:texCoords,color,groups,materials})));
 }
 return validateArchive({version:1,saved:Date.now(),anchor:{...anchor},parts:await Promise.all(tasks)});
}
export function disposeArchiveGroup(group:THREE.Group){group.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){(m as THREE.MeshBasicMaterial).map?.dispose();m.dispose();}}});}
async function decode(blob:Blob,maxDimension=2048){
 // Inspect PNG dimensions before decoding to limit memory consumption.
 const h=new DataView(await blob.slice(0,24).arrayBuffer());
 if(h.byteLength!==24||h.getUint32(0)!==0x89504e47||h.getUint32(4)!==0x0d0a1a0a||h.getUint32(12)!==0x49484452)throw Error("PNG invalide");
 const w=h.getUint32(16),height=h.getUint32(20);if(w<1||height<1||w>2048||height>2048)throw Error("Texture trop grande");
 const url=URL.createObjectURL(blob);
 try{const img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==w||img.naturalHeight!==height)throw Error("Dimensions incohérentes");const canvas=document.createElement("canvas");const factor=Math.min(1,maxDimension/Math.max(w,height));canvas.width=Math.max(1,Math.round(w*factor));canvas.height=Math.max(1,Math.round(height*factor));const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas indisponible");ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas;}finally{URL.revokeObjectURL(url);}
}
export async function restoreGroup(raw:SceneArchive,maxDimension=2048){
 const a=validateArchive(raw),group=new THREE.Group();group.name="private-measured-world-overlay";group.rotation.y=a.anchor.yaw;
 try{for(const p of a.parts){
  const g=new THREE.BufferGeometry(),materials:THREE.Material[]=[];
  const child:THREE.Mesh<THREE.BufferGeometry,THREE.Material|THREE.Material[]>=new THREE.Mesh(g,materials);group.add(child);
  g.setAttribute("position",new THREE.BufferAttribute(p.position,3));if(p.index)g.setIndex(new THREE.BufferAttribute(p.index,1));if(p.uv)g.setAttribute("uv",new THREE.BufferAttribute(p.uv,2));if(p.color)g.setAttribute("color",new THREE.BufferAttribute(p.color,3));
  for(const q of p.groups)g.addGroup(q.start,q.count,q.materialIndex);
  for(const m of p.materials){
   const map=m.photo?new THREE.CanvasTexture(await decode(m.photo,maxDimension)):null;if(map){map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;map.wrapS=map.wrapT=p.uv&&p.uv.every(v=>v>=0&&v<=1)?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;}
   const opt={color:m.color,vertexColors:m.vertexColors,map,side:THREE.DoubleSide};
   materials.push(m.basic?new THREE.MeshBasicMaterial({...opt,toneMapped:!map}):new THREE.MeshStandardMaterial({...opt,roughness:.9}));
  }
  g.computeVertexNormals();g.computeBoundingSphere();if(materials.length===1&&!p.groups.length)child.material=materials[0];
 }return group;}catch(e){disposeArchiveGroup(group);throw e;}
}
