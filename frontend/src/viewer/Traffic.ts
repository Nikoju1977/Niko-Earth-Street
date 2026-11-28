import * as THREE from "three";
import {makeGraph,pose,stepAgent,fits,trafficBudget,type Agent,type Graph,type Edge} from "./trafficLogic";
import type {TileManager} from "./TileManager";
const MAX_CARS=14,MAX_PEDS=12;
type Part={mesh:THREE.InstancedMesh;offset:THREE.Vector3;size:THREE.Vector3;paint:boolean;leg:number};
type Actor=Agent&{color:number;height:number;phase:number;stopped:number};
const COLORS=[0x243b54,0xa84136,0xbcc3ca,0x29302e,0x6a695d,0x245d59,0xeee7d4,0x181a20];
export class Traffic{
 private scene:THREE.Scene;
 private root=new THREE.Group();
 private graph:Graph=makeGraph([]);
 private actors:Actor[]=[];
 private carParts:Part[]=[];private pedParts:Part[]=[];
 private lastScan=-10;private seq=0;private now=0;
 private dummy=new THREE.Object3D();private offset=new THREE.Vector3();private rot=new THREE.Quaternion();private axis=new THREE.Vector3(0,1,0);private color=new THREE.Color();
 private geometry=new THREE.BoxGeometry(1,1,1);
 private headGeo=new THREE.SphereGeometry(.5,8,6);
 private materials:THREE.Material[]=[];
 private enabled=false;
 constructor(scene:THREE.Scene){
  this.scene=scene;scene.add(this.root);
  const material=(color:number,roughness:number,metalness=0,emissive=0)=>{const m=new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:emissive?.55:0});this.materials.push(m);return m;};
  const paint=material(0xffffff,.34,.22),glass=material(0x243340,.22,.35),tyre=material(0x181818,.94),headlight=material(0xffedce,.4,0,0xffdba0),tail=material(0xa21812,.42,0,0xa21812);
  const cloth=material(0xffffff,.95),trousers=material(0x30353b,.95),skin=material(0xc69b81,.8);
  const part=(parts:Part[],max:number,mat:THREE.Material,x:number,y:number,z:number,w:number,h:number,l:number,paint=false,leg=0,geo:THREE.BufferGeometry=this.geometry)=>{
   const mesh=new THREE.InstancedMesh(geo,mat,max);mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.root.add(mesh);parts.push({mesh,offset:new THREE.Vector3(x,y,z),size:new THREE.Vector3(w,h,l),paint,leg});
  };
  part(this.carParts,MAX_CARS,paint,0,.66,0,1.68,.64,4.1,true);part(this.carParts,MAX_CARS,glass,0,1.12,.08,1.38,.55,2.1);part(this.carParts,MAX_CARS,paint,0,1.41,.10,1.33,.1,1.64,true);
  for(const x of [-.79,.79])for(const z of [-1.25,1.25])part(this.carParts,MAX_CARS,tyre,x,.30,z,.24,.60,.60);
  for(const x of [-.58,.58]){part(this.carParts,MAX_CARS,headlight,x,.67,-2.06,.32,.13,.05);part(this.carParts,MAX_CARS,tail,x,.67,2.06,.32,.13,.05);}
  part(this.pedParts,MAX_PEDS,cloth,0,1.23,0,.43,.59,.27,true);
  part(this.pedParts,MAX_PEDS,skin,0,1.69,0,.26,.29,.26,false,0,this.headGeo);
  for(const x of [-.13,.13])part(this.pedParts,MAX_PEDS,trousers,x,.46,0,.17,.81,.19,false,Math.sign(x));
  for(const x of [-.31,.31])part(this.pedParts,MAX_PEDS,cloth,x,1.2,0,.15,.61,.17,true,-Math.sign(x));
 }
 setEnabled(v:boolean){this.enabled=v;if(!v)this.clear();}
 clear(){this.actors=[];this.graph=makeGraph([]);this.lastScan=-10;for(const p of [...this.carParts,...this.pedParts])p.mesh.count=0;}
 counts(){return {trafficCars:this.actors.filter(a=>a.kind==="car").length,trafficPeople:this.actors.filter(a=>a.kind==="ped").length};}
 blocks(x:number,z:number,car:boolean){
  if(!this.enabled)return false;
  return this.actors.some(a=>Math.hypot(a.x-x,a.z-z)<(a.kind==="car"?(car?1.55:1.2):(car?.65:.42)));
 }
 private spawn(edges:Edge[],kind:Agent["kind"],max:number,tiles:TileManager,px:number,pz:number){
  let count=this.actors.filter(a=>a.kind===kind).length;if(count>=max)return;
  // Bound spawn work each scan, and never fabricate traffic on absent road data.
  let tries=0;
  for(const e of edges){if(count>=max||tries++>=70)break;if(!fits(e,kind)||e.length<4)continue;
   const dx=e.bx-e.ax,dz=e.bz-e.az,closest=Math.max(0,Math.min(1,((px-e.ax)*dx+(pz-e.az)*dz)/(e.length*e.length)));
   const t=Math.max(.2,Math.min(e.length-.2,closest*e.length+(this.seq%2?1:-1)*(20+this.seq%35)));
   const p=pose(e,t,kind),dist=Math.hypot(p.x-px,p.z-pz);
   if(dist<17||dist>145||this.actors.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<(kind==="car"?8:3)))continue;
   const h=tiles.heightAt(p.x,p.z);if(h===null||tiles.buildingAt(p.x,p.z)||tiles.trunkAt(p.x,p.z))continue;
   const seed=++this.seq;this.actors.push({edge:e.id,t,kind,speed:0,...p,seed,height:h,phase:seed*.9,color:COLORS[seed%COLORS.length],stopped:0});count++;
  }
 }
 update(dt:number,tiles:TileManager,px:number,pz:number,alt:number,playerCar:boolean,mobile:boolean,quality:number,active:boolean){
  this.now+=dt;
  if(!this.enabled||!active||alt>12){if(this.actors.length)this.clear();return;}
  const budget=trafficBudget(mobile,quality);
  if(this.now-this.lastScan>1){
   this.lastScan=this.now;this.graph=makeGraph(tiles.trafficNear(px,pz,185));
   this.actors=this.actors.filter(a=>this.graph.edges.has(a.edge)&&Math.hypot(a.x-px,a.z-pz)<195&&!(a.stopped>10&&Math.hypot(a.x-px,a.z-pz)>45));
   for(const kind of ["car","ped"] as const){const cap=kind==="car"?budget.cars:budget.peds;const list=this.actors.filter(a=>a.kind===kind).sort((a,b)=>Math.hypot(a.x-px,a.z-pz)-Math.hypot(b.x-px,b.z-pz));const keep=new Set(list.slice(0,cap));this.actors=this.actors.filter(a=>a.kind!==kind||keep.has(a));}
   const edges=[...this.graph.edges.values()].filter(e=>Math.hypot((e.ax+e.bx)/2-px,(e.az+e.bz)/2-pz)<250);
   edges.sort((a,b)=>Math.hypot((a.ax+a.bx)/2-px,(a.az+a.bz)/2-pz)-Math.hypot((b.ax+b.bx)/2-px,(b.az+b.bz)/2-pz));
   this.spawn(edges,"car",budget.cars,tiles,px,pz);this.spawn(edges,"ped",budget.peds,tiles,px,pz);
  }
  for(const a of this.actors){
   const car=a.kind==="car",edge=this.graph.edges.get(a.edge);if(!edge)continue;
   const forwardX=-Math.sin(a.yaw),forwardZ=-Math.cos(a.yaw);let limit=car?edge.limit:1.45;
   const check=(x:number,z:number,r:number)=>{const dx=x-a.x,dz=z-a.z,front=dx*forwardX+dz*forwardZ,side=Math.abs(dx*forwardZ-dz*forwardX);if(front>0&&side<r+ (car?.85:.35))limit=Math.min(limit,Math.sqrt(Math.max(0,front-r-(car?2.3:.5))*4));};
   if(alt<3)check(px,pz,playerCar?2.4:.6);
   for(const b of this.actors)if(b!==a)check(b.x,b.z,b.kind==="car"?1.8:.45);
   const n=stepAgent(this.graph,a,dt,limit,(x,z)=>{
    if(tiles.heightAt(x,z)===null||tiles.buildingAt(x,z)||tiles.trunkAt(x,z))return false;
    if(alt<3&&Math.hypot(x-px,z-pz)<(playerCar?(car?3:2):car?1.8:.65))return false;
    return !this.actors.some(b=>b!==a&&Math.hypot(x-b.x,z-b.z)<(car&&b.kind==="car"?3.5:car||b.kind==="car"?1.65:.5));
   });
   Object.assign(a,n);const h=tiles.heightAt(a.x,a.z);if(h!==null)a.height=h;
   a.phase+=a.speed*dt*4;a.stopped=a.speed<.05?a.stopped+dt:0;
  }
  this.draw(this.carParts,this.actors.filter(a=>a.kind==="car"));this.draw(this.pedParts,this.actors.filter(a=>a.kind==="ped"));
 }
 private draw(parts:Part[],actors:Actor[]){
  for(const p of parts){p.mesh.count=actors.length;for(let i=0;i<actors.length;i++){const a=actors[i];this.rot.setFromAxisAngle(this.axis,a.yaw);this.offset.copy(p.offset);if(p.leg)this.offset.z+=Math.sin(a.phase)*p.leg*Math.min(.16,a.speed*.12);this.offset.applyQuaternion(this.rot);this.dummy.position.set(a.x+this.offset.x,a.height+this.offset.y+.08,a.z+this.offset.z);this.dummy.quaternion.copy(this.rot);this.dummy.scale.copy(p.size);this.dummy.updateMatrix();p.mesh.setMatrixAt(i,this.dummy.matrix);if(p.paint)p.mesh.setColorAt(i,this.color.setHex(a.color));}p.mesh.instanceMatrix.needsUpdate=true;if(p.mesh.instanceColor)p.mesh.instanceColor.needsUpdate=true;}
 }
 dispose(){this.scene.remove(this.root);for(const p of [...this.carParts,...this.pedParts])p.mesh.dispose();this.geometry.dispose();this.headGeo.dispose();for(const m of this.materials)m.dispose();}
}
