import * as THREE from "three";
import type {DropInViewer} from "@mkkellogg/gaussian-splats-3d";
import {inspectSplat} from "./localSplat";
type Anchor={lat:number;lon:number};
type Active={viewer:DropInViewer;anchor:Anchor};
export class WorldSplatLayer{
 private active:Active|null=null;
 private revision=0;
 private loading=false;
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;}
 clear(){this.revision++;const a=this.active;this.active=null;if(a){this.scene.remove(a.viewer);void a.viewer.dispose().catch(()=>{});}}
 async load(file:File,anchor:Anchor,mobile:boolean,size:number,axis:"y"|"z"){
  if(this.loading)throw Error("Un import est déjà en cours");
  if(!/\.splat$/i.test(file.name)||file.size>(mobile?80000:250000)*32)throw Error("Exportez un .splat compact dans SuperSplat (budget mobile limité)");
  if(!Number.isFinite(size)||size<.1||size>20)throw Error("Dimension maximale : 0,1 à 20 mètres");
  this.loading=true;const rev=++this.revision;let viewer:DropInViewer|null=null,url="";
  try{
   const data=await file.arrayBuffer(),info=inspectSplat(data,mobile);
   const {DropInViewer,SceneFormat}=await import("@mkkellogg/gaussian-splats-3d");
   if(rev!==this.revision)throw Error("Import annulé");
   const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),axis==="z"?-Math.PI/2:0);
   const box=new THREE.Box3();
   for(const x of [info.min[0],info.max[0]])for(const y of [info.min[1],info.max[1]])for(const z of [info.min[2],info.max[2]])box.expandByPoint(new THREE.Vector3(x,y,z).applyQuaternion(q));
   const center=box.getCenter(new THREE.Vector3()),factor=size/info.span;
   const shift=[-center.x*factor,-box.min.y*factor,-center.z*factor];
   viewer=new DropInViewer({sharedMemoryForWorkers:false,gpuAcceleratedSort:false,dynamicScene:true,halfPrecisionCovariancesOnGPU:true,sphericalHarmonicsDegree:0,inMemoryCompressionLevel:1,freeIntermediateSplatData:true});
   url=URL.createObjectURL(new Blob([data],{type:"application/octet-stream"}));
   await viewer.addSplatScene(url,{format:SceneFormat.Splat,showLoadingUI:false,position:shift,rotation:q.toArray(),scale:[factor,factor,factor],splatAlphaRemovalThreshold:5});
   if(rev!==this.revision)throw Error("Import annulé");
   const prev=this.active;if(prev){this.scene.remove(prev.viewer);void prev.viewer.dispose().catch(()=>{});}
   viewer.visible=false;this.scene.add(viewer);this.active={viewer,anchor};viewer=null;
   return info.count;
  }finally{if(url)URL.revokeObjectURL(url);if(viewer)await viewer.dispose().catch(()=>{});this.loading=false;}
 }
 update(resolve:(a:Anchor)=>THREE.Vector3|null){
  if(!this.active)return;const p=resolve(this.active.anchor);
  this.active.viewer.visible=p!==null;if(p)this.active.viewer.position.copy(p);
 }
}
