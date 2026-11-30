import * as THREE from "three";
import {MuscleCar} from "./MuscleCar";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {ContactPatch} from "./ContactPatch";
import type {GarageProfile} from "./garageProfile";
import {makeGarageStudio,showroomDistance} from "./garageStudio";
export class GarageStage{
 readonly scene=new THREE.Scene();
 readonly camera=new THREE.PerspectiveCamera(42,1,.1,80);
 private car=new MuscleCar();
 private platform=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.35,.13,48),new THREE.MeshStandardMaterial({color:0x252b34,roughness:.62,metalness:.22}));
 private angle=.7;
 private rim=new THREE.Mesh(new THREE.RingGeometry(3.04,3.10,64),new THREE.MeshBasicMaterial({color:0x9bd6ee,toneMapped:false}));
 private showroom=makeGarageStudio();
 private studio:THREE.WebGLRenderTarget|null=null;
 private studioTried=false;
 private contact=new ContactPatch(this.scene);
 constructor(profile:GarageProfile){
  this.scene.background=new THREE.Color(0x10141b);
  this.scene.add(this.showroom.group);
  this.scene.add(new THREE.HemisphereLight(0xe4efff,0x44404a,.88));
  for(const [x,y,z,power,color] of [[-4,6,3,2.5,0xffeee0],[4,4,-3,1.8,0xc0e2ff],[0,5,-5,2.1,0xffffff]]){
   const light=new THREE.DirectionalLight(color,power);light.position.set(x,y,z);this.scene.add(light);
  }
  this.platform.position.y=-.065;this.rim.rotation.x=-Math.PI/2;this.rim.position.y=.006;this.scene.add(this.platform,this.rim,this.car.group);this.car.group.visible=true;this.car.setGarage(profile);
 }
 setProfile(profile:GarageProfile){this.car.setGarage(profile);}
 setDamage(front:number,rear:number){this.car.setDamage(front,rear);}
 rotate(delta:number){if(Number.isFinite(delta))this.angle+=delta;}
 render(renderer:THREE.WebGLRenderer,_aspect:number,env:THREE.Texture|null){
  if(!this.studioTried){this.studioTried=true;let room:RoomEnvironment|undefined,pmrem:THREE.PMREMGenerator|undefined;try{room=new RoomEnvironment();pmrem=new THREE.PMREMGenerator(renderer);this.studio=pmrem.fromScene(room,.06);}catch{this.studio=null;}finally{room?.dispose();pmrem?.dispose();}}
  this.scene.environment=this.studio?.texture??env;this.scene.environmentIntensity=this.studio?.texture?1.05:.85;
  this.contact.update(0,0,0,true,0,0,()=>0);
  const size=renderer.getSize(new THREE.Vector2()),canvas=renderer.domElement.getBoundingClientRect(),panel=document.querySelector<HTMLDialogElement>(".niko-garage[open]")?.getBoundingClientRect();
  const landscape=!!panel&&panel.left>canvas.left+size.x*.30&&panel.height>size.y*.65;
  const width=Math.max(1,landscape?Math.floor(panel!.left-canvas.left):size.x);
  const height=Math.max(1,!landscape&&panel?Math.floor(panel.top-canvas.top):size.y);
  this.camera.clearViewOffset();this.camera.aspect=width/height;this.camera.updateProjectionMatrix();
  const r=showroomDistance(this.camera.aspect,this.camera.fov);
  // Portrait view may pull the camera beyond the studio walls. Hide the shell rather than occlude the vehicle.
  this.showroom.group.visible=r<10.5;
  this.camera.position.set(Math.sin(this.angle)*r,r*.28,Math.cos(this.angle)*r);this.camera.lookAt(0,.75,0);
  const previous=renderer.getViewport(new THREE.Vector4()),scissor=renderer.getScissor(new THREE.Vector4()),scissorTest=renderer.getScissorTest();
  try{renderer.setScissorTest(false);renderer.setViewport(0,size.y-height,width,height);renderer.render(this.scene,this.camera);}finally{renderer.setViewport(previous);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);}
 }
 dispose(){this.scene.environment=null;this.studio?.dispose();this.showroom.dispose();this.contact.dispose();this.car.dispose();this.platform.geometry.dispose();this.platform.material.dispose();this.rim.geometry.dispose();this.rim.material.dispose();this.scene.clear();}
}
