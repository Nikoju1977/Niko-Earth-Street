import * as THREE from "three";
// Original procedural showroom, no external textures or extra render pass.
export function makeGarageStudio(){
 const group=new THREE.Group(),geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
 const add=(g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number)=>{
   geometries.add(g);materials.add(m);const o=new THREE.Mesh(g,m);o.position.set(x,y,z);group.add(o);return o;
 };
 const floorMat=new THREE.MeshStandardMaterial({color:0x20262e,metalness:.27,roughness:.48});
 const wallMat=new THREE.MeshStandardMaterial({color:0x252d39,metalness:.32,roughness:.63,side:THREE.BackSide});
 const panelMat=new THREE.MeshStandardMaterial({color:0x141b25,metalness:.5,roughness:.52});
 const white=new THREE.MeshBasicMaterial({color:0xe5f2ff,toneMapped:false});
 const cyan=new THREE.MeshBasicMaterial({color:0x70b6db,toneMapped:false});
 const floor=add(new THREE.CircleGeometry(13,64),floorMat,0,-.139,0);floor.rotation.x=-Math.PI/2;
 add(new THREE.CylinderGeometry(11,11,5,64,1,true),wallMat,0,2.4,0);
 const plinth=add(new THREE.RingGeometry(3.35,3.54,64),panelMat,0,-.132,0);plinth.rotation.x=-Math.PI/2;
 const ring=add(new THREE.RingGeometry(3.46,3.48,64),cyan,0,-.128,0);ring.rotation.x=-Math.PI/2;
 const rail=new THREE.BoxGeometry(1.65,.045,.045),pillar=new THREE.BoxGeometry(.045,2.7,.045),slat=new THREE.BoxGeometry(1.8,2.7,.035);
 for(let i=0;i<8;i++){
   const a=i*Math.PI/4,x=Math.sin(a)*8.6,z=Math.cos(a)*8.6;
   const panel=add(slat,panelMat,x,1.52,z);panel.rotation.y=a;
   const top=add(rail,white,x,2.92,z);top.rotation.y=a;
   const bottom=add(rail,cyan,x,.16,z);bottom.rotation.y=a;
   const v=add(pillar,white,x+Math.cos(a)*.87,1.54,z-Math.sin(a)*.87);v.rotation.y=a;
 }
 return {group,dispose(){group.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());group.clear();}};
}
// Keep the car inside the visible portion of the screen with a safety margin.
export function showroomDistance(aspect:number,fov=42){
 const a=Number.isFinite(aspect)?Math.max(.15,Math.min(5,aspect)):1;
 const f=Number.isFinite(fov)?Math.max(20,Math.min(85,fov)):42;
 return Math.max(8.7,3.05/(Math.tan(f*Math.PI/360)*Math.min(1,a)));
}
