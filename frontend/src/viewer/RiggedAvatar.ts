import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import basisJS from "three/addons/libs/basis/basis_transcoder.js?url";
import basisWasm from "three/addons/libs/basis/basis_transcoder.wasm?url";
import {locomotionMode} from "./avatarProfile";
import {inspectAvatarGLB} from "./avatarGLB";
export class RiggedAvatar{
 readonly group=new THREE.Group();
 private mixer:THREE.AnimationMixer;
 private idle:THREE.AnimationAction;
 private walk:THREE.AnimationAction;
 private run:THREE.AnimationAction|null;
 private active:THREE.AnimationAction;
 private disposed=false;
 private locomotion:"idle"|"walk"|"run"="idle";
 private baseHeight:number;
 readonly measuredHeight:number|null;
 private model:THREE.Object3D;
 static async load(bytes:ArrayBuffer,mobile:boolean,renderer:THREE.WebGLRenderer){
  inspectAvatarGLB(bytes,mobile);
  const manager=new THREE.LoadingManager();
  manager.setURLModifier(url=>{if(url.startsWith("blob:")||url.startsWith("data:"))return url;throw Error("Ressource externe interdite");});
  const codecs=new THREE.LoadingManager();
  codecs.setURLModifier(url=>{if(url==="niko-basis/basis_transcoder.js")return basisJS;if(url==="niko-basis/basis_transcoder.wasm")return basisWasm;if(url.startsWith("blob:")||url.startsWith("data:"))return url;throw Error("Ressource de décodage non autorisée");});
  const ktx=new KTX2Loader(codecs).setTranscoderPath("niko-basis/").setWorkerLimit(mobile?1:2).detectSupport(renderer);
  try{
   const gltf=await new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx).parseAsync(bytes,"");
   try{return new RiggedAvatar(gltf.scene,gltf.animations,mobile);}
   catch(e){release(gltf.scene);throw e;}
  }finally{ktx.dispose();}
 }
 private constructor(model:THREE.Object3D,clips:THREE.AnimationClip[],mobile:boolean){
  this.model=model;
  let skinned=false;
  model.traverse(o=>{if(o instanceof THREE.SkinnedMesh){skinned=true;o.frustumCulled=false;}if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  if(!skinned)throw Error("Maillage skinné requis");
  const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  if(![size.x,size.y,size.z,center.x,center.y,center.z].every(Number.isFinite)||size.y<.01||size.y>1000)throw Error("Dimensions avatar invalides");
  model.position.sub(new THREE.Vector3(center.x,box.min.y,center.z));
  const pivot=new THREE.Group();pivot.rotation.y=Math.PI;pivot.add(model);this.group.add(pivot);
  this.baseHeight=size.y;let measured=false;model.traverse(o=>{if(o.userData?.source==="Niko Earth Street RGB-D"&&o.userData?.measured===true&&o.userData?.rigged===true&&o.userData?.complete===true)measured=true;});this.measuredHeight=measured&&size.y>=1.1&&size.y<=2.3?size.y:null;this.setSize(this.measuredHeight??1.75,1);
  const find=(r:RegExp)=>clips.find(c=>r.test(c.name)&&c.duration>0&&Number.isFinite(c.duration));
  const idle=find(/(^|[ _|.-])idle([ _|.-]|$)/i),walk=find(/(^|[ _|.-])walk([ _|.-]|$)/i),run=find(/(^|[ _|.-])run([ _|.-]|$)/i);
  if(!idle||!walk)throw Error("Animations Idle et Walk requises (sur place)");
  this.mixer=new THREE.AnimationMixer(model);
  this.idle=this.mixer.clipAction(idle);this.walk=this.mixer.clipAction(walk);this.run=run?this.mixer.clipAction(run):null;
  this.active=this.idle;this.active.play();
  model.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])for(const v of Object.values(m)){if(v instanceof THREE.Texture){const img=v.image;if(img&&((img.width??0)>4096||(img.height??0)>4096||(mobile&&((img.width??0)>2048||(img.height??0)>2048))))throw Error("Texture trop grande");}}});
 }
 setSize(height:number,build:number){const s=height/this.baseHeight;this.group.scale.set(s*build,s,s*build);}
 update(speed:number,dt:number){
  if(this.disposed)return;
  this.locomotion=locomotionMode(this.locomotion,speed,!!this.run);const next=this.locomotion==="idle"?this.idle:this.locomotion==="run"&&this.run?this.run:this.walk;
  if(next!==this.active){next.reset().setEffectiveWeight(1).play();if(this.active!==this.idle&&next!==this.idle){const phase=this.active.time/this.active.getClip().duration;next.time=(phase%1)*next.getClip().duration;}this.active.crossFadeTo(next,.28,false);this.active=next;}
  if(next!==this.idle)next.setEffectiveTimeScale(THREE.MathUtils.clamp(speed/(next===this.run?3.5:1.55),.55,2));
  this.mixer.update(Math.max(0,Math.min(.1,dt)));
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.mixer.stopAllAction();this.mixer.uncacheRoot(this.model);release(this.model);this.group.removeFromParent();}
}
function release(model:THREE.Object3D){
 const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>(),ts=new Set<THREE.Texture>(),ss=new Set<THREE.Skeleton>();
 model.traverse(o=>{if(o instanceof THREE.SkinnedMesh)ss.add(o.skeleton);if(o instanceof THREE.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const v of Object.values(m))if(v instanceof THREE.Texture)ts.add(v);}}});
 gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>{(t.image as ImageBitmap|undefined)?.close?.();t.dispose();});ss.forEach(s=>s.dispose());
}
