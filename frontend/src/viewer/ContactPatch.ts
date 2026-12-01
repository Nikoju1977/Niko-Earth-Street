import * as THREE from "three";
// Ground-conforming local contact patch: no extra light or shadow render pass.
export class ContactPatch{
 private mesh:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>;
 constructor(scene:THREE.Scene){
  const cv=document.createElement("canvas");cv.width=cv.height=64;const g=cv.getContext("2d")!;
  const grad=g.createRadialGradient(32,32,1,32,32,32);grad.addColorStop(0,"rgba(0,0,0,.9)");grad.addColorStop(.45,"rgba(0,0,0,.55)");grad.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=grad;g.fillRect(0,0,64,64);
  const tex=new THREE.CanvasTexture(cv),geo=new THREE.PlaneGeometry(1,1,4,4);geo.rotateX(-Math.PI/2);
  this.mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:.65,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));this.mesh.visible=false;this.mesh.frustumCulled=false;scene.add(this.mesh);
 }
 update(x:number,z:number,yaw:number,car:boolean,altitude:number,night:number,height:(x:number,z:number)=>number|null){
  this.mesh.visible=altitude<3;if(!this.mesh.visible)return;
  const c=Math.cos(yaw),s=Math.sin(yaw),w=car?2.45:1.05,l=car?5.4:1.2,attr=this.mesh.geometry.attributes.position as THREE.BufferAttribute;
  const uv=this.mesh.geometry.attributes.uv as THREE.BufferAttribute;
  for(let i=0;i<attr.count;i++){
   const a=(uv.getX(i)-.5)*w,b=(.5-uv.getY(i))*l,xx=x+c*a+s*b,zz=z-s*a+c*b;
   const h=height(xx,zz);if(h===null){this.mesh.visible=false;return;}
   attr.setXYZ(i,xx,h+.065,zz);
  }
  attr.needsUpdate=true;this.mesh.material.opacity=(car?.8:.55)*(1-Math.min(1,altitude/3))*(1-night*.55);
 }
 hide(){this.mesh.visible=false;}
 dispose(){this.mesh.geometry.dispose();this.mesh.material.map?.dispose();this.mesh.material.dispose();this.mesh.removeFromParent();}
}
