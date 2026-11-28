import * as THREE from "three";
import {Walker} from "./Walker";
import {MuscleCar} from "./MuscleCar";
import {lonLatToWorld,type Origin} from "./geo";
import type {RemotePlayer} from "./connect";
type Avatar={player:RemotePlayer;walker:Walker;car:MuscleCar;label:THREE.Sprite;x:number;z:number;ready:boolean};
export class RemoteAvatars{
 private avatars=new Map<string,Avatar>();
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;}
 private label(nick:string){const c=document.createElement("canvas");c.width=256;c.height=64;const g=c.getContext("2d")!;g.fillStyle="#101c29e8";g.fillRect(0,0,256,64);g.fillStyle="#a5f3d9";g.font="bold 23px sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(nick,128,32,240);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:true,depthWrite:false,transparent:true}));sp.scale.set(3.2,.8,1);return sp;}
 set(players:RemotePlayer[]){
  const keep=new Set(players.slice(0,7).map(p=>p.id));
  for(const [id,a] of this.avatars)if(!keep.has(id)){this.remove(a);this.avatars.delete(id);}
  for(const p of players.slice(0,7)){const a=this.avatars.get(p.id);if(a){a.player=p;continue;}const walker=new Walker(),car=new MuscleCar(),label=this.label(p.nick);car.setColor("#376e9e");label.visible=false;this.scene.add(walker.group,car.group,label);this.avatars.set(p.id,{player:p,walker,car,label,x:0,z:0,ready:false});}
 }
 update(origin:Origin,px:number,pz:number,dt:number,height:(x:number,z:number)=>number|null){
  for(const a of this.avatars.values()){
   const p=a.player,w=lonLatToWorld(origin,p.lat,p.lon),visible=Math.hypot(w.x-px,w.z-pz)<220&&p.mode!=="fly",h=visible?height(w.x,w.z):null;
   a.walker.group.visible=a.car.group.visible=a.label.visible=false;
   if(h===null){a.ready=false;continue;}
   if(!a.ready||Math.hypot(w.x-a.x,w.z-a.z)>70){a.x=w.x;a.z=w.z;a.ready=true;}
   const oldX=a.x,oldZ=a.z,k=1-Math.exp(-dt*2);a.x+=(w.x-a.x)*k;a.z+=(w.z-a.z)*k;
   const y=height(a.x,a.z)??h,yaw=-p.heading*Math.PI/180,vx=(a.x-oldX)/Math.max(dt,.001),vz=(a.z-oldZ)/Math.max(dt,.001);
   if(p.mode==="car"){a.car.group.visible=true;a.car.update(a.x,y,a.z,yaw,Math.hypot(vx,vz),0,dt,false,false,false);}else{a.walker.group.visible=true;a.walker.update(a.x,y,a.z,yaw,vx,vz,dt);}
   a.label.visible=true;a.label.position.set(a.x,y+2.35,a.z);
  }
 }
 clear(){this.set([]);}
 private remove(a:Avatar){this.scene.remove(a.walker.group,a.car.group,a.label);a.walker.dispose();a.car.dispose();a.label.material.map?.dispose();a.label.material.dispose();}
}
