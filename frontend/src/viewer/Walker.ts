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
  const sclera=new THREE.MeshStandardMaterial({color:0xe4ded3,roughness:.36});
  const lip=new THREE.MeshStandardMaterial({color:0x92624f,roughness:.75});
  const crease=new THREE.MeshStandardMaterial({color:0x18181a,roughness:.78});
  const sphere=new THREE.SphereGeometry(1,20,14);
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
  const rings=[[0,.152,.108],[.025,.172,.12],[.12,.177,.118],[.23,.196,.126],[.32,.219,.126],[.38,.19,.107],[.43,.087,.067]];
  const verts:number[]=[],indices:number[]=[];const n=32;
  for(const [y,w,z] of rings)for(let i=0;i<n;i++){const a=i*2*Math.PI/n;verts.push(w*Math.cos(a),y,z*Math.sin(a));}
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;indices.push(a,b,a+n,b,b+n,a+n);}
  for(let i=1;i<n-1;i++){indices.push(0,i+1,i);const a=(rings.length-1)*n;indices.push(a,a+i,a+i+1);}
  const jacket=new THREE.BufferGeometry();jacket.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));jacket.setIndex(indices);jacket.computeVertexNormals();
  // Rings progress upwards; reverse winding so the exterior faces outward.
  for(let i=0;i<indices.length;i+=3){const q=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=q;}jacket.setIndex(indices);jacket.computeVertexNormals();make(jacket,leather,this.chest,0,0,0);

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
  for(const side of [-1,1]){
   oval(this.head,skin,side*.087,.099,-.003,.014,.028,.018);
   oval(this.head,sclera,side*.032,.121,-.085,.015,.006,.007);
   oval(this.head,eyes,side*.032,.121,-.091,.0055,.0055,.003);
   oval(this.head,skin,side*.053,.081,-.052,.031,.034,.033);
   const brow=box(this.head,skin,side*.032,.137,-.083,.035,.01,.012);brow.rotation.z=side*.09;
  }
  oval(this.head,skin,0,.095,-.096,.017,.024,.026);
  oval(this.head,lip,0,.054,-.092,.025,.0045,.006);
  box(this.head,crease,0,.053,-.097,.031,.002,.003);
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
  this.pelvis.rotation.z=Math.sin(this.phase)*.026*this.gait;
  this.chest.rotation.x=run*.12;this.chest.rotation.y=Math.sin(this.phase)*.085*this.gait;
  this.chest.rotation.z=-this.pelvis.rotation.z*.65;
  this.head.rotation.y=Math.max(-.35,Math.min(.35,Math.atan2(Math.sin(cameraYaw-this.heading),Math.cos(cameraYaw-this.heading))))*(1-run*.6);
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
