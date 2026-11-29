import * as THREE from "three";
import {Walker} from "./Walker";
import {remoteAvatarProfile} from "./avatarProfile";
import {MuscleCar} from "./MuscleCar";
import {lonLatToWorld,type Origin} from "./geo";
import type {RemotePlayer} from "./connect";
import {remotePlayers,interpolateHeading,interpolatePosition} from "./networkPose";
type Avatar={player:RemotePlayer;walker:Walker|null;car:MuscleCar|null;label:THREE.Sprite;x:number;z:number;heading:number;originKey:string;ready:boolean};
export class RemoteAvatars{
 private avatars=new Map<string,Avatar>();
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;}
 private label(nick:string){const c=document.createElement("canvas");c.width=256;c.height=64;const g=c.getContext("2d")!;g.fillStyle="#101c29e8";g.fillRect(0,0,256,64);g.fillStyle="#a5f3d9";g.font="bold 23px sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(nick,128,32,240);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:true,depthWrite:false,transparent:true}));sp.scale.set(3.2,.8,1);return sp;}
 set(players:RemotePlayer[]){
  players=remotePlayers(players,"");
  const keep=new Set(players.map(p=>p.id));
  for(const [id,a] of this.avatars)if(!keep.has(id)){this.remove(a);this.avatars.delete(id);}
  for(const p of players.slice(0,7)){const a=this.avatars.get(p.id);if(a){if(a.player.nick!==p.nick){this.scene.remove(a.label);a.label.material.map?.dispose();a.label.material.dispose();a.label=this.label(p.nick);a.label.visible=false;this.scene.add(a.label);}a.player=p;continue;}const label=this.label(p.nick);label.visible=false;this.scene.add(label);this.avatars.set(p.id,{player:p,walker:null,car:null,label,x:0,z:0,heading:p.heading,originKey:"",ready:false});}
 }
 update(origin:Origin,px:number,pz:number,dt:number,height:(x:number,z:number)=>number|null){
  for(const a of this.avatars.values()){
   const p=a.player,w=lonLatToWorld(origin,p.lat,p.lon),visible=Math.hypot(w.x-px,w.z-pz)<220&&p.mode!=="fly",h=visible?height(w.x,w.z):null;
   if(a.walker)a.walker.group.visible=false;if(a.car)a.car.group.visible=false;a.label.visible=false;
   if(h===null){a.ready=false;continue;}
   const key=origin.gx0+":"+origin.gy0+":"+origin.mpt,oldX=a.x,oldZ=a.z;
   const next=interpolatePosition(a.x,a.z,w.x,w.z,dt,!a.ready||a.originKey!==key);a.x=next.x;a.z=next.z;a.ready=true;a.originKey=key;
   a.heading=next.snap?p.heading:interpolateHeading(a.heading,p.heading,dt);
   const elapsed=Math.max(.001,Math.min(.1,Number.isFinite(dt)?dt:0)),y=height(a.x,a.z)??h,yaw=-a.heading*Math.PI/180;
   // A teleported player is stationary for this frame; avoid enormous animation velocities.
   const vx=next.snap?0:(a.x-oldX)/elapsed,vz=next.snap?0:(a.z-oldZ)/elapsed;
   if(p.mode==="car"){
    if(!a.car){a.car=new MuscleCar();a.car.setColor("#376e9e");this.scene.add(a.car.group);}
    a.car.group.visible=true;a.car.update(a.x,y,a.z,yaw,Math.hypot(vx,vz),0,dt,false,false,false);
   }else{
    if(!a.walker){a.walker=new Walker();a.walker.setProfile(remoteAvatarProfile(p.id));this.scene.add(a.walker.group);}
    a.walker.group.visible=true;a.walker.update(a.x,y,a.z,yaw,vx,vz,dt);
   }
   a.label.visible=true;a.label.position.set(a.x,y+2.35,a.z);
  }
 }
 clear(){this.set([]);}
 private remove(a:Avatar){if(a.walker){this.scene.remove(a.walker.group);a.walker.dispose();}if(a.car){this.scene.remove(a.car.group);a.car.dispose();}this.scene.remove(a.label);a.label.material.map?.dispose();a.label.material.dispose();}
}
