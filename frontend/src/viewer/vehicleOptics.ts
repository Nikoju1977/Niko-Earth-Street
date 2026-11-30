import * as THREE from "three";
import type {GarageProfile} from "./garageProfile";
export const OPTICS:Record<GarageProfile["chassis"],{width:number;height:number;projectors:number;tailSegments:number}>={
 classic:{width:.32,height:.12,projectors:2,tailSegments:3},
 sport:{width:.36,height:.075,projectors:2,tailSegments:2},
 suv:{width:.32,height:.16,projectors:2,tailSegments:3},
 roadster:{width:.27,height:.10,projectors:1,tailSegments:2},
 rally:{width:.29,height:.13,projectors:2,tailSegments:2},
 pickup:{width:.27,height:.18,projectors:2,tailSegments:3},
 gt:{width:.35,height:.10,projectors:2,tailSegments:3},
 electric:{width:.31,height:.055,projectors:0,tailSegments:2},
};
export function lensGeometry(w:number,h:number,depth=.014){
 const x=w/2,y=h/2,c=Math.min(w,h)*.18;
 const s=new THREE.Shape();s.moveTo(-x+c,-y);s.lineTo(x-c,-y);s.lineTo(x,-y+c);s.lineTo(x,y-c);s.lineTo(x-c,y);s.lineTo(-x+c,y);s.lineTo(-x,y-c);s.lineTo(-x,-y+c);s.closePath();
 const geo=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:1,steps:1,curveSegments:1});
 geo.computeBoundingBox();return geo;
}
// Depth layers and distinct projectors, no added lights, no per-frame allocation.
export function makeOptic(id:GarageProfile["chassis"],rear:boolean,mat:{housing:THREE.Material;chrome:THREE.Material;white:THREE.Material;red:THREE.Material}){
 const spec=OPTICS[id],w=spec.width,h=spec.height,g=new THREE.Group();
 const add=(geometry:THREE.BufferGeometry,material:THREE.Material,x:number,y:number,z:number)=>{
   const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);g.add(m);return m;
 };
 add(lensGeometry(w+.018,h+.018),mat.housing,0,0,0);
 add(lensGeometry(w,h,.01),mat.chrome,0,0,.012);
 add(lensGeometry(w-.014,h-.014,.012),mat.housing,0,0,.023);
 if(rear){
   const count=spec.tailSegments,gap=.008,sw=(w-.034-(count-1)*gap)/count;
   for(let i=0;i<count;i++)add(lensGeometry(sw,h*.55,.008),mat.red,(i-(count-1)/2)*(sw+gap),0,.038);
 }else{
   add(lensGeometry(w-.035,Math.min(.018,h*.24),.008),mat.white,0,h*.27,.038);
   for(let i=0;i<spec.projectors;i++){
     const radius=Math.min(.029,h*.24),x=(i-(spec.projectors-1)/2)*w*.36;
     const bezel=new THREE.CylinderGeometry(radius+.006,radius+.006,.009,12);bezel.rotateX(Math.PI/2);
     add(bezel,mat.chrome,x,-h*.13,.039);
     const lens=new THREE.SphereGeometry(radius,12,6);lens.scale(1,1,.28);
     add(lens,mat.white,x,-h*.13,.046);
   }
 }
 g.rotation.y=rear?0:Math.PI;
 return g;
}
