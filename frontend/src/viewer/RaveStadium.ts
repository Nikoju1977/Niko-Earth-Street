import * as THREE from "three";
import {PsyShow} from "./PsyShow";
import {quietSpectrum,type Spectrum} from "./psyAudio";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {RemoteAvatars} from "./RemoteAvatars";
import type {RemotePlayer} from "./connect";
import {STADIUM_ORIGIN,stadiumStep,stadiumPosition,inStadium,inspectStadiumGLB} from "./stadiumLogic";
function release(root:THREE.Object3D){const geos=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();root.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.InstancedMesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const v of Object.values(m))if(v instanceof THREE.Texture)textures.add(v);}}});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
export class RaveStadium{
 readonly scene=new THREE.Scene();readonly camera=new THREE.PerspectiveCamera(70,1,.1,420);
 private pos={x:0,z:20};private geometry=new THREE.BoxGeometry(1,1,1);
 private architecture=new THREE.Group();private stage=new THREE.Group();private imported:THREE.Group|null=null;private token=0;private disposed=false;private modelScale=1;
 private videoTexture:THREE.VideoTexture|null=null;private screenMat=new THREE.MeshBasicMaterial({color:0x151827,toneMapped:false});
 private screen:THREE.Mesh;private lights:THREE.SpotLight[]=[];private remotes=new RemoteAvatars(this.scene);
 private lightEnergy=0;private elapsed=0;
 private show=new PsyShow();private audioSpectrum=quietSpectrum();private fractalScreen:THREE.Mesh;
 constructor(){
  this.scene.background=new THREE.Color(0x080a15);this.scene.fog=new THREE.FogExp2(0x080a15,.0035);
  this.scene.add(new THREE.HemisphereLight(0xb7c9f8,0x252033,.85),this.architecture,this.stage);
  const stageFill=new THREE.DirectionalLight(0xa6c7f5,.75);stageFill.position.set(6,15,12);this.scene.add(stageFill);
  const mat=(color:number,metalness=0,roughness=.8)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
  const concrete=mat(0x484c59),seat=mat(0x263e62),steel=mat(0x777e8d,.65,.38),ground=mat(0x242b33),black=mat(0x12131a);
  const box=(root:THREE.Group,x:number,y:number,z:number,w:number,h:number,l:number,m:THREE.Material)=>{const a=new THREE.Mesh(this.geometry,m);a.position.set(x,y,z);a.scale.set(w,h,l);root.add(a);return a;};
  box(this.stage,0,-.16,0,90,.32,66,ground);
  // Fine, low-cost pavement detail from a shared repeat texture.
  const floorCanvas=document.createElement("canvas");floorCanvas.width=floorCanvas.height=128;
  const fc=floorCanvas.getContext("2d");if(fc){fc.fillStyle="#a5a8aa";fc.fillRect(0,0,128,128);let seed=1977;for(let i=0;i<6000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=seed&127,y=(seed>>>8)&127,v=110+((seed>>>16)&63);fc.fillStyle="rgb("+v+","+v+","+v+")";fc.fillRect(x,y,1,1);}const tex=new THREE.CanvasTexture(floorCanvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(28,20);tex.colorSpace=THREE.SRGBColorSpace;ground.map=tex;ground.roughness=.86;}
  // Low-draw-call elliptical seating tiers, shared geometry and material.
  const tiers=12,segments=72,stands=new THREE.InstancedMesh(this.geometry,concrete,tiers*segments),seats=new THREE.InstancedMesh(this.geometry,seat,tiers*segments);
  const o=new THREE.Object3D();let j=0;
  for(let r=0;r<tiers;r++)for(let i=0;i<segments;i++){const a=i*Math.PI*2/segments,rx=47+r*2.7,rz=37+r*2.4;o.position.set(Math.cos(a)*rx,1+r*.75,Math.sin(a)*rz);o.rotation.set(0,-a+Math.PI/2,0);o.scale.set(2*Math.PI*Math.max(rx,rz)/segments*1.04,.8,2.7);o.updateMatrix();stands.setMatrixAt(j,o.matrix);o.position.y+=.58;o.scale.set(o.scale.x*.88,.32,1.1);o.updateMatrix();seats.setMatrixAt(j++,o.matrix);}
  this.architecture.add(stands,seats);
  for(let i=0;i<32;i++){const a=i*Math.PI*2/32;box(this.architecture,Math.cos(a)*82,12,Math.sin(a)*68,1.2,24,1.2,steel);}
  box(this.stage,0,1.1,-31,42,2.2,10,black);box(this.stage,0,3,-32,7,1.6,2.4,steel);
  box(this.stage,0,12.5,-35,34,19.5,.9,black);
  this.screen=new THREE.Mesh(new THREE.PlaneGeometry(30,16.875),this.screenMat);this.screen.position.set(0,12.5,-34.5);this.stage.add(this.screen);
  this.fractalScreen=new THREE.Mesh(new THREE.PlaneGeometry(30,16.875),this.show.material);this.fractalScreen.position.copy(this.screen.position);this.fractalScreen.position.z+=.02;this.stage.add(this.fractalScreen);this.screen.visible=false;this.scene.add(this.show.root);
  const neon=new THREE.MeshBasicMaterial({color:0xc43bd5,toneMapped:false});
  for(const x of [-18,18]){box(this.stage,x,12,-34,1,22,1,steel);box(this.stage,x,12,-33.4,.15,20,.15,neon);}
  box(this.stage,0,23,-34,37,1,1,steel);box(this.stage,0,22.4,-33.4,34,.15,.15,neon);
  for(let i=0;i<6;i++){const light=new THREE.SpotLight(i%2?0x8a5dff:0x34b9eb,30,95,.65,.8,1.5);light.position.set(-16+i*6.4,21,-29);light.target.position.set(-20+i*8,0,10);this.scene.add(light,light.target);this.lights.push(light);}
 }
 /** DOM overlay uses the real screen geometry and camera, not a screen-space guess. */
 screenCorners(rect:DOMRect){
  this.camera.updateMatrixWorld(true);this.screen.updateWorldMatrix(true,false);
  const corners=[[-15,8.4375],[15,8.4375],[15,-8.4375],[-15,-8.4375]].map(([x,y])=>new THREE.Vector3(x,y,0).applyMatrix4(this.screen.matrixWorld));
  if(this.camera.position.z<=this.screen.position.z||rect.width<=0||rect.height<=0)return null;
  if(corners.some(p=>p.clone().applyMatrix4(this.camera.matrixWorldInverse).z>=-.15))return null;
  const points=corners.map(p=>p.project(this.camera)).map(p=>({x:rect.left+(p.x+1)*rect.width/2,y:rect.top+(1-p.y)*rect.height/2}));
  if(Math.max(...points.map(p=>p.x))<rect.left||Math.min(...points.map(p=>p.x))>rect.right||Math.max(...points.map(p=>p.y))<rect.top||Math.min(...points.map(p=>p.y))>rect.bottom)return null;
  return points;
 }
 position(){return stadiumPosition(this.pos.x,this.pos.z);}
 setPlayers(players:RemotePlayer[]){this.remotes.set(players.filter(p=>p.mode==="walk"&&inStadium(p.lat,p.lon)));}
 setPsyPreset(p:unknown){this.show.setPreset(p);}
 setPsyIntensity(v:number){this.show.setIntensity(v);}
 setSpectrum(s:Spectrum){this.audioSpectrum=s;}
 setVideo(video:HTMLVideoElement|null){
  this.fractalScreen.visible=!video;this.screen.visible=!!video;
  this.videoTexture?.dispose();this.videoTexture=null;this.screenMat.map=null;this.screenMat.color.set(0x151827);this.screen.scale.set(1,1,1);
  if(video){const texture=new THREE.VideoTexture(video);texture.colorSpace=THREE.SRGBColorSpace;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;this.videoTexture=texture;this.screenMat.map=texture;this.screenMat.color.set(0xffffff);const aspect=video.videoWidth/Math.max(1,video.videoHeight),target=16/9;if(Number.isFinite(aspect)&&aspect>0){if(aspect>target)this.screen.scale.y=target/aspect;else this.screen.scale.x=aspect/target;}}
  this.screenMat.needsUpdate=true;
 }
 async importScan(bytes:ArrayBuffer){
  inspectStadiumGLB(bytes);const token=++this.token;const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes,"");const model=gltf.scene;
  if(this.disposed||token!==this.token){release(model);return false;}
  const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());if(![size.x,size.y,size.z].every(Number.isFinite)||Math.max(size.x,size.z)<.001){release(model);throw Error("Dimensions GLB invalides");}
  if(this.imported){this.scene.remove(this.imported);release(this.imported);}
  const group=new THREE.Group();group.add(model);model.position.sub(new THREE.Vector3(center.x,bounds.min.y,center.z));this.modelScale=260/Math.max(size.x,size.z);group.scale.setScalar(this.modelScale);group.position.y=-1;this.scene.add(group);this.imported=group;this.architecture.visible=false;return true;
 }
 alignScan(rotation:number,offset:number,scale:number){if(!this.imported)return;this.imported.rotation.y=THREE.MathUtils.degToRad(rotation);this.imported.position.y=offset;this.imported.scale.setScalar(this.modelScale*scale);}
 clearScan(){this.token++;if(this.imported){this.scene.remove(this.imported);release(this.imported);this.imported=null;}this.architecture.visible=true;}
 update(renderer:THREE.WebGLRenderer,aspect:number,yaw:number,pitch:number,forward:number,side:number,sprint:boolean,dt:number,energy:number){
  this.pos=stadiumStep(this.pos.x,this.pos.z,yaw,forward,side,sprint,dt);this.elapsed+=dt;
  this.camera.aspect=Math.max(.2,aspect);this.camera.updateProjectionMatrix();this.camera.position.set(this.pos.x,1.75,this.pos.z);this.camera.rotation.order="YXZ";this.camera.rotation.set(pitch,yaw,0);
  this.lightEnergy=THREE.MathUtils.lerp(this.lightEnergy,Math.max(0,Math.min(1,energy)),1-Math.exp(-dt*2));
  this.show.update(dt,this.audioSpectrum,this.lights);
  this.remotes.update(STADIUM_ORIGIN,this.pos.x,this.pos.z,dt,(x,z)=>Math.abs(x)<=40&&z>=-26&&z<=28?0:null);
  renderer.render(this.scene,this.camera);
 }
 dispose(){this.disposed=true;this.token++;this.setVideo(null);this.remotes.clear();this.clearScan();this.scene.remove(this.show.root);this.stage.remove(this.fractalScreen);this.fractalScreen.geometry.dispose();this.show.dispose();release(this.scene);this.geometry.dispose();this.scene.clear();}
}
