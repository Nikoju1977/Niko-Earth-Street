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
 render(renderer:THREE.WebGLRenderer,aspect:number,env:THREE.Texture|null){
  this.scene.environment=env;this.scene.environmentIntensity=.85;
  this.camera.aspect=Math.max(.2,aspect);this.camera.updateProjectionMatrix();
  const r=Math.max(7.8,5.8/Math.max(.3,aspect));
  this.camera.position.set(Math.sin(this.angle)*r,3.4,Math.cos(this.angle)*r);
  this.camera.lookAt(0,.15,0);
  // Shift the car above the controls without creating another WebGL context.
  const h=aspect<1?.22:.16;
  const w=1000*Math.max(.2,aspect);this.camera.setViewOffset(w,1000,0,1000*h,w,1000);
  renderer.render(this.scene,this.camera);
 }
 dispose(){this.scene.environment=null;this.car.dispose();this.platform.geometry.dispose();this.platform.material.dispose();this.scene.clear();}
}
