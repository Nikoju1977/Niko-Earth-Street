import * as THREE from "three";
import {MuscleCar} from "./MuscleCar";
import type {GarageProfile} from "./garageProfile";
export class GarageStage{
 readonly scene=new THREE.Scene();
 readonly camera=new THREE.PerspectiveCamera(42,1,.1,80);
 private car=new MuscleCar();
 private platform=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.35,.13,48),new THREE.MeshStandardMaterial({color:0x252b34,roughness:.62,metalness:.22}));
 private angle=.7;
 constructor(profile:GarageProfile){
  this.scene.background=new THREE.Color(0x10141b);
  this.scene.add(new THREE.HemisphereLight(0xe4efff,0x44404a,2.1));
  for(const [x,y,z,power,color] of [[-4,6,3,4,0xffffff],[4,4,-3,3,0xd7e9ff],[0,5,-5,2,0xffffff]]){
   const light=new THREE.DirectionalLight(color,power);light.position.set(x,y,z);this.scene.add(light);
  }
  this.platform.position.y=-.065;this.scene.add(this.platform,this.car.group);this.car.group.visible=true;this.car.setGarage(profile);
 }
 setProfile(profile:GarageProfile){this.car.setGarage(profile);}
 rotate(delta:number){if(Number.isFinite(delta))this.angle+=delta;}
 render(renderer:THREE.WebGLRenderer,_aspect:number,env:THREE.Texture|null){
  this.scene.environment=env;this.scene.environmentIntensity=.85;
  const size=renderer.getSize(new THREE.Vector2()),canvas=renderer.domElement.getBoundingClientRect(),panel=document.querySelector<HTMLDialogElement>(".niko-garage[open]")?.getBoundingClientRect();
  const landscape=!!panel&&panel.left>canvas.left+size.x*.30&&panel.height>size.y*.65;
  const width=Math.max(1,landscape?Math.floor(panel!.left-canvas.left):size.x);
  const height=Math.max(1,!landscape&&panel?Math.floor(panel.top-canvas.top):size.y);
  this.camera.clearViewOffset();this.camera.aspect=width/height;this.camera.updateProjectionMatrix();
  const r=Math.max(8.7,3.05/(Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))*Math.min(1,this.camera.aspect)));
  this.camera.position.set(Math.sin(this.angle)*r,r*.28,Math.cos(this.angle)*r);this.camera.lookAt(0,.75,0);
  const previous=renderer.getViewport(new THREE.Vector4()),scissor=renderer.getScissor(new THREE.Vector4()),scissorTest=renderer.getScissorTest();
  try{renderer.setScissorTest(false);renderer.setViewport(0,size.y-height,width,height);renderer.render(this.scene,this.camera);}finally{renderer.setViewport(previous);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);}
 }
 dispose(){this.scene.environment=null;this.car.dispose();this.platform.geometry.dispose();this.platform.material.dispose();this.scene.clear();}
}
