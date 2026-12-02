import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { lonLatToWorld, worldToLonLat } from "./geo";
import type { TileManager } from "./TileManager";

export const MAX_ASSET_BYTES=16*1024*1024;
import { validateGlb } from "./realityAssetFormat.mjs";
function release(root:THREE.Object3D){
 const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>(),ts=new Set<THREE.Texture>();
 root.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points||o instanceof THREE.Line){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const t of Object.values(m))if(t instanceof THREE.Texture)ts.add(t);}}});
 gs.forEach(g=>g.dispose());ts.forEach(t=>{const im=t.source.data;if(typeof ImageBitmap!=="undefined"&&im instanceof ImageBitmap)im.close();t.dispose();});ms.forEach(m=>m.dispose());
}
export class RealityAssetLayer{
 private asset:{group:THREE.Group;lat:number;lon:number}|null=null;
 private revision=0;
 private readonly scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;}
 clear(){this.revision++;if(this.asset){this.scene.remove(this.asset.group);release(this.asset.group);this.asset=null;}}
 async place(file:File,size:number,camera:THREE.Camera,tiles:TileManager,rotation=0){
  if(!Number.isFinite(rotation))throw Error("Rotation invalide.");
  if(!Number.isFinite(size)||size<0.2||size>30)throw Error("Dimension entre 0,2 et 30 m.");
  if(file.size>MAX_ASSET_BYTES)throw Error("GLB : taille maximale 16 Mo.");
  const ticket=++this.revision,d=camera.getWorldDirection(new THREE.Vector3());d.y=0;if(d.lengthSq()<0.001)d.set(0,0,-1);d.normalize();
  const p=camera.position.clone().addScaledVector(d,Math.max(8,size*1.5)),ll=worldToLonLat(tiles.origin,p.x,p.z);
  const bytes=await file.arrayBuffer();validateGlb(bytes);if(ticket!==this.revision)throw Error("Import annulé.");
  const manager=new THREE.LoadingManager();manager.setURLModifier(url=>{if(url.startsWith("blob:"))return url;throw Error("Ressource externe interdite.");});
  const gltf=await new GLTFLoader(manager).parseAsync(bytes,""),root=gltf.scene;
  try{
   if(ticket!==this.revision)throw Error("Import annulé.");
   let triangles=0,meshes=0;
   root.traverse(o=>{if(o instanceof THREE.Mesh){meshes++;const g=o.geometry;triangles+=Math.ceil((g.index?.count??g.attributes.position?.count??0)/3)*(o instanceof THREE.InstancedMesh?o.count:1);for(const m of Array.isArray(o.material)?o.material:[o.material])for(const t of Object.values(m))if(t instanceof THREE.Texture){const im=t.source.data;if(im&&(im.width>2048||im.height>2048))throw Error("Textures limitées à 2048 px.");}}});
   if(!meshes||triangles>100000||meshes>150)throw Error("Maximum : 100 000 triangles et 150 maillages.");
   const box=new THREE.Box3().setFromObject(root),extent=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),max=Math.max(extent.x,extent.y,extent.z);
   if(!Number.isFinite(max)||max<1e-6||!Number.isFinite(center.x+center.y+center.z))throw Error("Dimensions invalides.");
   const inner=new THREE.Group(),group=new THREE.Group();inner.add(root);inner.position.set(-center.x,-box.min.y,-center.z);group.add(inner);group.scale.setScalar(size/max);group.rotation.y=rotation*Math.PI/180;
   const anchor=lonLatToWorld(tiles.origin,ll.lat,ll.lon),ground=tiles.heightAt(anchor.x,anchor.z);
   if(Math.hypot(anchor.x-camera.position.x,anchor.z-camera.position.z)>250)throw Error("Position modifiée pendant l’import.");
   if(ground===null||!Number.isFinite(ground))throw Error("Terrain non chargé : rapprochez-vous.");
   this.clear();this.asset={group,...ll};this.scene.add(group);this.update(camera,tiles);
   return {triangles,lat:ll.lat,lon:ll.lon};
  }catch(e){release(root);throw e;}
 }
 update(camera:THREE.Camera,tiles:TileManager){
  const a=this.asset;if(!a)return;
  const p=lonLatToWorld(tiles.origin,a.lat,a.lon);
  if(Math.hypot(p.x-camera.position.x,p.z-camera.position.z)>250){a.group.visible=false;return;}
  const y=tiles.heightAt(p.x,p.z);a.group.visible=y!==null&&Number.isFinite(y);if(y!==null&&Number.isFinite(y))a.group.position.set(p.x,y,p.z);
 }
}
