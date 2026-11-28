import * as THREE from "three";
// Original procedural adult avatar, metres. Forward is -Z.
export class Walker {
 readonly group=new THREE.Group();
 private pelvis=new THREE.Group();
 private chest=new THREE.Group();
 private head=new THREE.Group();
 private legs:THREE.Group[]=[];
 private knees:THREE.Group[]=[];
 private arms:THREE.Group[]=[];
 private elbows:THREE.Group[]=[];
 private phase=0;
 private gait=0;
 private heading=0;
 constructor(){
  const leather=new THREE.MeshPhysicalMaterial({color:0x151518,roughness:.43,metalness:.06,clearcoat:.32,clearcoatRoughness:.44});
  const seams=new THREE.MeshStandardMaterial({color:0x29292c,roughness:.65});
  const fabric=new THREE.MeshStandardMaterial({color:0x111114,roughness:.96});
  const boots=new THREE.MeshStandardMaterial({color:0x0b0b0d,roughness:.52});
  const sole=new THREE.MeshStandardMaterial({color:0x252528,roughness:.97});
  const skin=new THREE.MeshStandardMaterial({color:0xc79576,roughness:.75});
  const steel=new THREE.MeshStandardMaterial({color:0x85878a,metalness:.73,roughness:.35});
  const eyes=new THREE.MeshStandardMaterial({color:0x322c28,roughness:.58});
  const make=(geo:THREE.BufferGeometry,mat:THREE.Material,p:THREE.Object3D,x:number,y:number,z:number)=>{
   const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;p.add(m);return m;
  };
  const oval=(p:THREE.Object3D,mat:THREE.Material,x:number,y:number,z:number,a:number,b:number,c:number)=>{
   const m=make(new THREE.SphereGeometry(1,20,14),mat,p,x,y,z);m.scale.set(a,b,c);return m;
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
  oval(this.chest,leather,0,.16,0,.176,.22,.115);
  oval(this.chest,leather,0,.31,0,.218,.14,.126);
  oval(this.chest,leather,0,.035,0,.171,.075,.121);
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
  // Shaved head, ears, brow, nose and minimal facial features.
  this.chest.add(this.head);this.head.position.set(0,.485,0);
  oval(this.head,skin,0,.12,0,.087,.119,.093);
  oval(this.head,skin,0,.054,-.031,.071,.061,.071);
  for(const side of [-1,1]){
   oval(this.head,skin,side*.087,.099,-.003,.014,.028,.018);
   oval(this.head,eyes,side*.032,.121,-.086,.014,.005,.006);
   const brow=box(this.head,skin,side*.032,.137,-.083,.035,.01,.012);brow.rotation.z=side*.09;
  }
  oval(this.head,skin,0,.095,-.096,.017,.024,.026);
  oval(this.head,skin,0,.054,-.092,.029,.008,.009);
  for(const side of [-1,1]){
   const leg=pivot(this.pelvis,side*.092,-.025,0);this.legs.push(leg);
   capsule(leg,fabric,.079,.445,0,-.196,0,.90,1.05);
   const knee=pivot(leg,0,-.40,0);this.knees.push(knee);
   capsule(knee,fabric,.063,.355,0,-.15,0,.90,1);
   capsule(knee,boots,.062,.16,0,-.31,0,1.02,1.05);
   oval(knee,boots,0,-.389,-.057,.069,.061,.13);
   box(knee,sole,0,-.438,-.059,.135,.028,.236);
   const arm=pivot(this.chest,side*.219,.315,0);this.arms.push(arm);
   capsule(arm,leather,.063,.293,side*.023,-.129,0,1.05,1);
   const elbow=pivot(arm,side*.024,-.253,0);this.elbows.push(elbow);
   capsule(elbow,leather,.051,.256,0,-.107,0);
   capsule(elbow,seams,.049,.064,0,-.22,0);
   oval(elbow,skin,0,-.274,-.006,.039,.061,.025);
  }
  this.group.visible=false;
 }
 update(x:number,y:number,z:number,cameraYaw:number,vx:number,vz:number,dt:number){
  const speed=Math.hypot(vx,vz),moving=speed>.06;
  const desired=moving?Math.atan2(-vx,-vz):cameraYaw;
  const delta=Math.atan2(Math.sin(desired-this.heading),Math.cos(desired-this.heading));
  this.heading+=delta*(1-Math.exp(-dt*12));
  this.gait+=(Math.min(1,speed/1.35)-this.gait)*(1-Math.exp(-dt*9));
  this.phase=(this.phase+dt*Math.min(15,Math.max(1.3,speed*5.2)))%(Math.PI*2);
  const run=Math.min(1,Math.max(0,(speed-2)/2)),amp=this.gait*(.42+.32*run);
  this.group.position.set(x,y,z);this.group.rotation.y=this.heading;
  this.pelvis.position.y=.91-.023*this.gait*(1-Math.cos(this.phase*2));
  this.chest.rotation.x=-run*.12;this.chest.rotation.y=Math.sin(this.phase)*.055*this.gait;
  for(let i=0;i<2;i++){
   const a=this.phase+i*Math.PI,w=Math.sin(a);
   this.legs[i].rotation.x=w*amp;
   this.knees[i].rotation.x=Math.max(0,-w)*(.63+.27*run)*this.gait;
   this.arms[i].rotation.x=-w*amp*.78;
   this.arms[i].rotation.z=(i===0?1:-1)*.07;
   this.elbows[i].rotation.x=-.13-run*.38-Math.max(0,w)*.22*this.gait;
  }
 }
 dispose(){
  const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();
  this.group.traverse(o=>{if(o instanceof THREE.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});
  gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());
 }
}
