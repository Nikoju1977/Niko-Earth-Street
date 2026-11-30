// Development-only optical regression fixture; no dependence on map services.
import * as THREE from "three";
import {CarHeadlights,type HeadlightMode} from "./carHeadlights";
import {MuscleCar} from "./MuscleCar";
import {DEFAULT_GARAGE} from "./garageProfile";
export function makeNightRenderQA(renderer:THREE.WebGLRenderer){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x050914);
 scene.add(new THREE.HemisphereLight(0x7487b3,0x151820,.10));
 const road=new THREE.Mesh(new THREE.PlaneGeometry(16,190),new THREE.MeshStandardMaterial({color:0x45484b,roughness:.92}));
 road.rotation.x=-Math.PI/2;road.position.z=-75;scene.add(road);
 const shoulder=new THREE.Mesh(new THREE.PlaneGeometry(60,190),new THREE.MeshStandardMaterial({color:0x182319,roughness:1}));
 shoulder.rotation.x=-Math.PI/2;shoulder.position.set(0,-.015,-75);scene.add(shoulder);
 const lineGeo=new THREE.PlaneGeometry(.12,3);
 const lineMat=new THREE.MeshStandardMaterial({color:0xb8b8b2,roughness:.80});
 for(let z=-8;z>-150;z-=9){const line=new THREE.Mesh(lineGeo,lineMat);line.rotation.x=-Math.PI/2;line.position.set(0,.015,z);scene.add(line);}
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1.8),new THREE.MeshStandardMaterial({color:0xb8b8b8,roughness:.8,side:THREE.DoubleSide}));
 sign.position.set(0,1.4,-90);scene.add(sign);
 const car=new MuscleCar(),rig=new CarHeadlights();
 car.setGarage({...DEFAULT_GARAGE,chassis:"gt",color:"#315e8a"});car.group.visible=true;car.group.add(rig.group);scene.add(car.group);
 const camera=new THREE.OrthographicCamera(-36,36,55,-55,.1,240);
 const gl=renderer.getContext();
 function sample(x:number,y:number,z:number){
  const v=new THREE.Vector3(x,y,z).project(camera);
  const px=Math.floor((v.x*.5+.5)*gl.drawingBufferWidth),py=Math.floor((v.y*.5+.5)*gl.drawingBufferHeight);
  if(px<2||py<2||px>=gl.drawingBufferWidth-2||py>=gl.drawingBufferHeight-2)throw Error("Night sample outside viewport");
  const rgba=new Uint8Array(4*25);gl.readPixels(px-2,py-2,5,5,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
  let sum=0;for(let i=0;i<rgba.length;i+=4)sum+=.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2];return sum/25;
 }
 return (mode:HeadlightMode)=>{
  const size=renderer.getSize(new THREE.Vector2()),aspect=size.x/size.y;
  camera.left=-55*aspect;camera.right=55*aspect;
  camera.position.set(0,60,30);camera.lookAt(0,0,-45);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  const beam=rig.update(mode,1,true,false);car.update(0,0,0,0,0,0,0,false,beam);
  renderer.render(scene,camera);
  const near=sample(1.6,.01,-12),far=sample(0,1.4,-90);
  return {near,far,error:gl.getError(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
 };
}
