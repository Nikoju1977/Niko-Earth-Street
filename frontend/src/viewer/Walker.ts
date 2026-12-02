import * as THREE from "three";
import { RiggedAvatar } from "./RiggedAvatar";
import { jacketSurface, blinkAmount } from "./characterDetail";
import { defaultAvatar, normalizeAvatar, smoothGait, type AvatarProfile } from "./avatarProfile";
// Original procedural adult avatar, metres. Forward is -Z.
export class Walker {
 readonly group=new THREE.Group();
 private pelvis=new THREE.Group();
 private chest=new THREE.Group();
 private head=new THREE.Group();
 private legs:THREE.Group[]=[];
 private knees:THREE.Group[]=[];
 private ankles:THREE.Group[]=[];
 private arms:THREE.Group[]=[];
 private elbows:THREE.Group[]=[];
 private motion={speed:0,phase:0,gait:0,run:0};
 private idle=0;
 private blinkClock=0;
 private breath=0;
 private gaze=0;
 private eyelids:THREE.Mesh[]=[];
 private palette!: {skin:THREE.MeshStandardMaterial;jacket:THREE.MeshPhysicalMaterial;trousers:THREE.MeshStandardMaterial;boots:THREE.MeshStandardMaterial;hair:THREE.MeshStandardMaterial};
 private shortHair=new THREE.Group();
 private longHair=new THREE.Group();
 private heading=0;
 private rig:RiggedAvatar|null=null;
 private profile=defaultAvatar;
 private revision=0;
 private disposed=false;
 private detailMaps:THREE.DataTexture[]=[];
 constructor(){
  const leather=new THREE.MeshPhysicalMaterial({color:0x151518,roughness:.43,metalness:.06,clearcoat:.32,clearcoatRoughness:.44});
  const seams=new THREE.MeshStandardMaterial({color:0x29292c,roughness:.65});
  const fabric=new THREE.MeshStandardMaterial({color:0x111114,roughness:.96});
  const boots=new THREE.MeshStandardMaterial({color:0x0b0b0d,roughness:.52});
  const sole=new THREE.MeshStandardMaterial({color:0x534c46,roughness:.95});
  const tread=new THREE.MeshStandardMaterial({color:0x28272a,roughness:1});
  const heelSeam=new THREE.MeshStandardMaterial({color:0x403733,roughness:.83});
  const skin=new THREE.MeshStandardMaterial({color:0xc79576,roughness:.68});
  const hair=new THREE.MeshStandardMaterial({color:0x30231f,roughness:.92});
  // Small deterministic material microstructure, not photographic evidence.
  const detail=(woven:boolean)=>{const n=64,data=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,noise=((x*73+y*151+x*y*19)%37)/37,pattern=woven?((x%4===0||y%4===0)?22:0):0,v=Math.round(110+noise*32+pattern);data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;}const t=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(4,4);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;this.detailMaps.push(t);return t;};
  leather.bumpMap=detail(false);leather.bumpScale=.0018;fabric.bumpMap=detail(true);fabric.bumpScale=.0012;boots.bumpMap=leather.bumpMap;boots.bumpScale=.001;skin.bumpMap=detail(false);skin.bumpScale=.00025;
  this.palette={skin,jacket:leather,trousers:fabric,boots,hair};
  const steel=new THREE.MeshStandardMaterial({color:0x85878a,metalness:.73,roughness:.35});
  const eyes=new THREE.MeshStandardMaterial({color:0x42362f,roughness:.38});
  const pupil=new THREE.MeshStandardMaterial({color:0x100e0e,roughness:.28});
  const browMat=new THREE.MeshStandardMaterial({color:0x47352c,roughness:.88});
  const sclera=new THREE.MeshStandardMaterial({color:0xe4ded3,roughness:.36});
  const lip=new THREE.MeshStandardMaterial({color:0x92624f,roughness:.75});
  const crease=new THREE.MeshStandardMaterial({color:0x18181a,roughness:.78});
  const sphere=new THREE.SphereGeometry(1,24,16);
  const make=(geo:THREE.BufferGeometry,mat:THREE.Material,p:THREE.Object3D,x:number,y:number,z:number)=>{
   const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;p.add(m);return m;
  };
  const oval=(p:THREE.Object3D,mat:THREE.Material,x:number,y:number,z:number,a:number,b:number,c:number)=>{
   const m=make(sphere,mat,p,x,y,z);m.scale.set(a,b,c);return m;
  };
  const capsule=(p:THREE.Object3D,mat:THREE.Material,r:number,len:number,x:number,y:number,z:number,scaleX=1,scaleZ=1)=>{
   const m=make(new THREE.CapsuleGeometry(r,Math.max(.001,len-2*r),5,12),mat,p,x,y,z);m.scale.set(scaleX,1,scaleZ);return m;
  };
  const box=(p:THREE.Object3D,mat:THREE.Material,x:number,y:number,z:number,w:number,h:number,l:number)=>make(new THREE.BoxGeometry(w,h,l),mat,p,x,y,z);
  const pivot=(p:THREE.Object3D,x:number,y:number,z:number)=>{const a=new THREE.Group();a.position.set(x,y,z);p.add(a);return a;};
  this.group.add(this.pelvis);this.pelvis.position.y=.91;
  oval(this.pelvis,fabric,0,0,0,.169,.145,.116);
  this.pelvis.add(this.chest);this.chest.position.y=.065;
  // Tapered waist, broader chest and rounded shoulders.
  // Continuous tailored jacket silhouette instead of three intersecting ellipsoids.
  const surface=jacketSurface();
  const jacket=new THREE.BufferGeometry();jacket.setAttribute("position",new THREE.Float32BufferAttribute(surface.positions,3));jacket.setAttribute("uv",new THREE.Float32BufferAttribute(surface.uvs,2));jacket.setIndex(surface.indices);jacket.computeVertexNormals();make(jacket,leather,this.chest,0,0,0);

  capsule(this.chest,skin,.054,.14,0,.434,0);
  // Raised collar, diagonal lapels, zipper, pockets and cuffs.
  for(const side of [-1,1]){
   const collar=box(this.chest,leather,side*.063,.398,-.045,.075,.105,.09);collar.rotation.z=side*.19;
   const lapel=box(this.chest,seams,side*.062,.315,-.119,.04,.16,.018);lapel.rotation.z=-side*.28;
   const pocket=box(this.chest,seams,side*.112,.138,-.111,.08,.012,.018);pocket.rotation.z=side*.28;
   const zip=box(this.chest,steel,side*.112,.139,-.125,.055,.006,.008);zip.rotation.z=side*.28;
   oval(this.chest,leather,side*.219,.31,0,.072,.089,.079);
  }
  box(this.chest,steel,0,.192,-.124,.007,.32,.009);
  box(this.chest,steel,.009,.32,-.135,.013,.024,.01);
  box(this.chest,seams,0,.012,-.115,.30,.027,.014);
  for(const side of [-1,1]){const seam=box(this.chest,seams,side*.105,.215,.109,.009,.29,.007);seam.rotation.z=-side*.12;box(this.chest,seams,side*.127,.353,.095,.15,.012,.018);box(this.chest,steel,side*.145,.047,-.098,.018,.018,.011);}
  // Shaved head, ears, brow, nose and minimal facial features.
  this.chest.add(this.head);this.head.position.set(0,.485,0);
  oval(this.head,skin,0,.12,0,.087,.119,.093);
  oval(this.head,skin,0,.054,-.031,.071,.061,.071);
  this.head.add(this.shortHair,this.longHair);
  oval(this.shortHair,hair,0,.174,.018,.091,.072,.094);
  oval(this.longHair,hair,0,.169,.025,.094,.077,.098);
  oval(this.longHair,hair,0,.07,.07,.092,.13,.06);
  for(const side of [-1,1])oval(this.longHair,hair,side*.075,.055,.025,.033,.125,.061);
  for(const side of [-1,1]){
   oval(this.head,skin,side*.087,.099,-.003,.014,.028,.018);
   oval(this.head,lip,side*.096,.101,-.008,.004,.014,.009);
   oval(this.head,skin,side*.093,.091,-.014,.006,.008,.006);
   oval(this.head,sclera,side*.032,.121,-.085,.015,.006,.007);
   oval(this.head,eyes,side*.032,.121,-.092,.0058,.0058,.003);
   oval(this.head,pupil,side*.032,.121,-.094,.0028,.003,.0015);
   const lid=oval(this.head,skin,side*.032,.128,-.091,.016,.006,.008);this.eyelids.push(lid);
   oval(this.head,skin,side*.053,.081,-.052,.031,.034,.033);
   const brow=oval(this.head,browMat,side*.032,.138,-.087,.018,.0032,.005);brow.rotation.z=side*.09;
   oval(this.head,skin,side*.013,.084,-.103,.009,.009,.011);
  }
  oval(this.head,skin,0,.095,-.096,.017,.024,.026);
  oval(this.head,lip,0,.054,-.092,.025,.0045,.006);
  box(this.head,crease,0,.053,-.097,.031,.002,.003);
  for(const side of [-1,1]){
   const leg=pivot(this.pelvis,side*.092,-.025,0);this.legs.push(leg);
   capsule(leg,fabric,.079,.445,0,-.196,0,.90,1.05);
   const knee=pivot(leg,0,-.40,0);this.knees.push(knee);
   capsule(knee,fabric,.063,.32,0,-.137,0,.90,1);
   const ankle=pivot(knee,0,-.355,0);this.ankles.push(ankle);
   // Independent ankle, rounded toe, contrasting midsole and a readable heel from behind.
   capsule(ankle,boots,.06,.153,0,-.010,0,1.02,1.16);
   oval(ankle,boots,0,-.068,-.074,.070,.050,.137);
   const midsole=capsule(ankle,sole,.056,.262,0,-.101,-.070,1.16,.33);midsole.rotation.x=Math.PI/2;
   const outsole=capsule(ankle,tread,.055,.254,0,-.118,-.070,1.16,.22);outsole.rotation.x=Math.PI/2;
   oval(ankle,heelSeam,0,-.058,.064,.043,.037,.008);
   const arm=pivot(this.chest,side*.219,.315,0);this.arms.push(arm);
   capsule(arm,leather,.063,.293,side*.023,-.129,0,1.05,1);
   const elbow=pivot(arm,side*.024,-.253,0);this.elbows.push(elbow);
   capsule(elbow,leather,.051,.256,0,-.107,0);
   capsule(elbow,seams,.049,.064,0,-.22,0);
   oval(elbow,skin,0,-.274,-.006,.035,.047,.022);
   const thumb=oval(elbow,skin,-side*.028,-.276,-.018,.012,.026,.012);thumb.rotation.z=-side*.28;
   for(let finger=0;finger<4;finger++){const length=[.029,.034,.032,.025][finger];oval(elbow,skin,(finger-1.5)*.014,-.31-length*.25,-.009,.008,length,.011);}
  }
  this.setProfile(defaultAvatar);
  this.group.visible=false;
 }
 get measuredHeight(){return this.rig?.measuredHeight??null;}
 get hasRig(){return this.rig!==null;}
 cancelPendingRig(){this.revision++;}
 setProfile(value:AvatarProfile){const p=normalizeAvatar(value);this.profile=p;for(const k of ['skin','jacket','trousers','boots','hair'] as const)this.palette[k].color.set(p[k]);const s=p.height/1.75;if(this.measuredHeight!==null)this.group.scale.set(1,1,1);else this.group.scale.set(s*p.build,s,s*p.build);this.shortHair.visible=p.hairstyle==='short';this.longHair.visible=p.hairstyle==='long';this.rig?.setSize(this.measuredHeight??1.75,1);}
 async importRig(bytes:ArrayBuffer,mobile:boolean,renderer:THREE.WebGLRenderer){const id=++this.revision;const next=await RiggedAvatar.load(bytes,mobile,renderer);if(this.disposed||id!==this.revision){next.dispose();return false;}this.rig?.dispose();this.rig=next;this.group.add(next.group);this.pelvis.visible=false;this.setProfile(this.profile);return true;}
 clearRig(){this.revision++;this.rig?.dispose();this.rig=null;this.pelvis.visible=true;}
 update(x:number,y:number,z:number,cameraYaw:number,vx:number,vz:number,dt:number){
  dt=Number.isFinite(dt)?Math.max(0,Math.min(dt,.1)):0;
  vx=Number.isFinite(vx)?vx:0;vz=Number.isFinite(vz)?vz:0;cameraYaw=Number.isFinite(cameraYaw)?cameraYaw:this.heading;
  const speed=Math.hypot(vx,vz),moving=speed>.06;
  const desired=moving?Math.atan2(-vx,-vz):cameraYaw;
  const delta=Math.atan2(Math.sin(desired-this.heading),Math.cos(desired-this.heading));
  this.heading+=delta*(1-Math.exp(-dt*12));
  this.motion=smoothGait(this.motion,speed,dt);
  const {phase,gait,run}=this.motion,amp=gait*(.42+.32*run);
  this.idle=(this.idle+dt*1.7)%(Math.PI*2);
  this.breath=(this.breath+dt*1.35)%(Math.PI*2);
  this.blinkClock=(this.blinkClock+dt)%3.695991;
  const blink=blinkAmount(this.blinkClock);for(const lid of this.eyelids){lid.position.y=.128-.006*blink;lid.scale.y=.002+.007*blink;}
  const pose=(old:number,target:number)=>old+(target-old)*(1-Math.exp(-dt*18));
  this.group.position.set(x,y,z);this.group.rotation.y=this.heading;
  if(this.rig){this.rig.update(this.motion.speed,dt);return;}
  this.pelvis.position.y=pose(this.pelvis.position.y,.91-.023*gait*(1-Math.cos(phase*2))+.003*Math.sin(this.idle)*(1-gait));
  this.pelvis.rotation.z=Math.sin(phase)*.026*gait;
  this.chest.rotation.x=pose(this.chest.rotation.x,run*.12);this.chest.rotation.y=pose(this.chest.rotation.y,Math.sin(phase)*.085*gait);
  this.chest.rotation.z=-this.pelvis.rotation.z*.65;
  const gazeTarget=Math.max(-.35,Math.min(.35,Math.atan2(Math.sin(cameraYaw-this.heading),Math.cos(cameraYaw-this.heading))))*(1-run*.6);
  this.gaze+=(gazeTarget-this.gaze)*(1-Math.exp(-dt*7));this.head.rotation.y=this.gaze;
  this.head.rotation.x=pose(this.head.rotation.x,-.012*Math.sin(phase*2)*gait+.009*Math.sin(this.breath)*(1-gait));
  this.chest.scale.set(1+.003*Math.sin(this.breath)*(1-gait),1,1+.012*Math.sin(this.breath)*(1-gait));
  for(let i=0;i<2;i++){
   const a=phase+i*Math.PI,w=Math.sin(a);
   this.legs[i].rotation.x=pose(this.legs[i].rotation.x,w*amp);
   this.knees[i].rotation.x=pose(this.knees[i].rotation.x,Math.max(0,-w)*(.63+.27*run)*gait);
   const legPitch=this.legs[i].rotation.x+this.knees[i].rotation.x;
   const roll=w>=0 ? w*.16 : w*.24;
   this.ankles[i].rotation.x=pose(this.ankles[i].rotation.x,Math.max(-.55,Math.min(.48,-legPitch+roll*gait)));
   this.arms[i].rotation.x=pose(this.arms[i].rotation.x,-w*amp*.78+.015*Math.sin(this.idle+i)*(1-gait));
   this.arms[i].rotation.z=(i===0?1:-1)*.07;
   this.elbows[i].rotation.x=pose(this.elbows[i].rotation.x,-.13-run*.38-Math.max(0,w)*.22*gait);
  }
 }
 dispose(){
  this.disposed=true;this.clearRig();
  const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();
  this.group.traverse(o=>{if(o instanceof THREE.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});
  gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());this.detailMaps.forEach(t=>t.dispose());this.detailMaps=[];
 }
}
