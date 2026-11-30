import * as THREE from "three";
import {WALLS,FURNITURE,walkStep} from "./interiorPlan";
import type {HomeModel} from "./homeModel";
import type {LocalMesh} from "./localMesh";
import type {LocalAppearance} from "./photoMesh";
import {rfCells,withinRoom,rssiColor,type RfSample} from "./rfFusion";
import type {Photos,Side} from "./realityFix";
export class Interior {
 readonly scene=new THREE.Scene();
 readonly camera=new THREE.PerspectiveCamera(70,1,.04,45);
 private geometry=new THREE.BoxGeometry(1,1,1);
 private mats:THREE.Material[]=[];
 private surfaces:THREE.Mesh[]=[];
 private ray=new THREE.Raycaster();
 private pos=new THREE.Vector3(-1.3,1.65,4.2);
 private speed=0;
 private eyeHeight=1.65;
 private cloud:THREE.Points|null=null;
 private model:HomeModel|null;
 private reconstructed:THREE.Mesh|null=null;
 private rfOverlay:THREE.Points|null=null;
 clearRfOverlay(){if(!this.rfOverlay)return;this.scene.remove(this.rfOverlay);this.rfOverlay.geometry.dispose();(this.rfOverlay.material as THREE.Material).dispose();this.rfOverlay=null;}
 setRfOverlay(samples:RfSample[]){if(!this.model||!samples.length||samples.length>1000||!samples.every(p=>withinRoom(p,this.model!.width,this.model!.depth,this.model!.height)))return false;const cells=rfCells(samples);this.clearRfOverlay();const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(cells.flatMap(p=>[p.x,p.y,p.z]),3));g.setAttribute("color",new THREE.Float32BufferAttribute(cells.flatMap(p=>rssiColor(p.rssi)),3));this.rfOverlay=new THREE.Points(g,new THREE.PointsMaterial({vertexColors:true,size:.16,sizeAttenuation:true,transparent:true,opacity:.9,depthWrite:false}));this.scene.add(this.rfOverlay);return true;}
 private photoTextures:THREE.Texture[]=[];
 private photoPlanes:THREE.Mesh[]=[];
 constructor(model:HomeModel|null=null,localMesh?:LocalMesh,photos?:Photos,scanSpawn?:[number,number,number],appearance?:LocalAppearance,densePoints?:number[][]){
  this.model=model;
  this.scene.background=new THREE.Color(0x302a26);
  const material=(color:number,roughness=.85)=>{const m=new THREE.MeshStandardMaterial({color,roughness});this.mats.push(m);return m;};
  const plaster=material(0xd0c3ad),floor=material(0x87664a),wood=material(0x664c39),fabric=material(0x555d5b),white=material(0xe5ddd2),metal=material(0x343d42,.3),glass=material(0x738b94,.25);
  const box=(x:number,y:number,z:number,w:number,h:number,l:number,mat:THREE.Material,scan=true)=>{const m=new THREE.Mesh(this.geometry,mat);m.position.set(x,y,z);m.scale.set(w,h,l);this.scene.add(m);if(scan)this.surfaces.push(m);return m;};
  if(model){
   const {width:w,depth:d,height:h}=model;this.pos.set(0,1.65,d/2-.65);if(scanSpawn){this.eyeHeight=THREE.MathUtils.clamp(scanSpawn[1],.3,Math.max(.3,h-.1));this.pos.set(THREE.MathUtils.clamp(scanSpawn[0],-w/2+.28,w/2-.28),this.eyeHeight,THREE.MathUtils.clamp(scanSpawn[2],-d/2+.28,d/2-.28));this.scene.background=new THREE.Color(0x121a24);}else if(!localMesh){box(0,-.08,0,w+.2,.16,d+.2,floor);box(0,h+.07,0,w+.2,.14,d+.2,white);
   for(const side of [-1,1]){if(!photos?.[side<0?"west":"east"])box(side*(w/2+.08),h/2,0,.16,h,d+.2,plaster);if(!photos?.[side<0?"north":"south"])box(0,h/2,side*(d/2+.08),w+.2,h,.16,plaster);}}
   if(photos){const add=(key:Side,x:number,z:number,rotation:number,width:number)=>{const image=photos[key];if(!image)return;const texture=new THREE.CanvasTexture(image);texture.colorSpace=THREE.SRGBColorSpace;this.photoTextures.push(texture);const mat=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});this.mats.push(mat);const plane=new THREE.Mesh(new THREE.PlaneGeometry(width,h),mat);plane.position.set(x,h/2,z);plane.rotation.y=rotation;this.scene.add(plane);this.photoPlanes.push(plane);};add("north",0,-d/2+.012,0,w);add("south",0,d/2-.012,Math.PI,w);add("east",w/2-.012,0,-Math.PI/2,d);add("west",-w/2+.012,0,Math.PI/2,d);}
   if(localMesh){const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(localMesh.vertices.flat(),3));geo.setIndex(localMesh.faces.flat());geo.computeVertexNormals();if(localMesh.colors){const colors:number[]=[];const c=new THREE.Color();for(const [r,g,b] of localMesh.colors){c.setRGB(r/255,g/255,b/255,THREE.SRGBColorSpace);colors.push(c.r,c.g,c.b);}geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));}const m=localMesh.colors?new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,toneMapped:false}):new THREE.MeshStandardMaterial({color:0xd9e1df,roughness:.85,side:THREE.DoubleSide});if(appearance){m.dispose();geo.setAttribute("uv",new THREE.Float32BufferAttribute(appearance.uv.flat(),2));const materials=appearance.images.map(image=>{const t=new THREE.CanvasTexture(image);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;this.photoTextures.push(t);return new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide,toneMapped:false});});const indices:number[]=[];for(let j=0;j<materials.length;j++){const start=indices.length;for(let k=0;k<localMesh.faces.length;k++)if(appearance.faceMaterial[k]===j)indices.push(...localMesh.faces[k]);if(indices.length>start)geo.addGroup(start,indices.length-start,j);}geo.setIndex(indices);this.reconstructed=new THREE.Mesh(geo,materials);}else this.reconstructed=new THREE.Mesh(geo,m);this.scene.add(this.reconstructed);}
   if((densePoints??model.points).length&&!localMesh){const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute((densePoints??model.points).flat(),3));const mat=new THREE.PointsMaterial({color:0x70e2c7,size:densePoints?.length&&densePoints.length>1500?.022:.035,sizeAttenuation:true});this.cloud=new THREE.Points(geo,mat);this.scene.add(this.cloud);}
   if(scanSpawn||localMesh){this.scene.add(new THREE.HemisphereLight(0xffffff,0x657785,2.3));const key=new THREE.DirectionalLight(0xffffff,1.1);key.position.set(3,5,2);this.scene.add(key);}else{this.scene.add(new THREE.HemisphereLight(0xffeed9,0x6a5845,2.1));const l=new THREE.PointLight(0xffe6c1,12,Math.max(w,d)*1.5,2);l.position.set(0,h-.2,0);this.scene.add(l);}this.camera.position.copy(this.pos);this.scene.updateMatrixWorld(true);return;
  }
  box(0,-.08,0,8.4,.16,10.4,floor);box(0,2.77,0,8.4,.14,10.4,white);
  for(const w of WALLS){box(w.x,1.35,w.z,w.w,2.7,w.d,plaster);box(w.x,.06,w.z,w.w+.035,.12,w.d+.035,wood);}
  for(let i=0;i<20;i++)box(0,.003,-4.75+i*.5,8,.007,.008,wood,false);
  // Living room: sofa, coffee table, bed, kitchen and dining furniture; each footprint has collision.
  const [sofa,table,bed,bed2,dining,counter]=FURNITURE;
  box(sofa.x,.28,sofa.z,sofa.w,.56,sofa.d,fabric);box(sofa.x-.37,.68,sofa.z,.24,.8,sofa.d,fabric);for(const dz of [-.98,.98])box(sofa.x,.55,sofa.z+dz,sofa.w,.4,.24,fabric);
  box(table.x,.48,table.z,table.w,.09,table.d,wood);for(const dx of [-.24,.24])for(const dz of [-.43,.43])box(table.x+dx,.23,table.z+dz,.07,.45,.07,wood);
  for(const b of [bed,bed2]){box(b.x,.19,b.z,b.w,.38,b.d,wood);box(b.x,.43,b.z,b.w,.15,b.d,white);box(b.x,.54,b.z+.26,b.w*.98,.09,b.d*.66,fabric);box(b.x,.58,b.z-b.d*.35,b.w*.7,.13,.4,white);}
  box(dining.x,.76,dining.z,dining.w,.1,dining.d,wood);for(const dx of [-.5,.5])for(const dz of [-.46,.46])box(dining.x+dx,.35,dining.z+dz,.08,.72,.08,wood);
  box(counter.x,.47,counter.z,counter.w,.94,counter.d,white);box(counter.x,.96,counter.z,counter.w+.03,.045,counter.d+.03,metal);
  // Decorative panels are not real window views. The exterior is not shown as a surveyed room.
  for(const z of [-3.6,2.4]){box(-3.98,1.52,z,.03,.9,1.4,wood,false);box(-3.95,1.52,z,.035,.78,1.27,glass,false);box(-3.92,1.52,z,.04,.8,.025,wood,false);}
  const ambient=new THREE.HemisphereLight(0xffeed9,0x6a5845,2.1);this.scene.add(ambient);
  for(const [x,z] of [[-2,-2],[-2,3],[2,-3],[2,2]]){const light=new THREE.PointLight(0xffdfb4,7,9,2);light.position.set(x,2.5,z);this.scene.add(light);box(x,2.61,z,.35,.08,.35,white,false);}
  this.camera.position.copy(this.pos);this.scene.updateMatrixWorld(true);
 }
 update(dt:number,yaw:number,pitch:number,fwd:number,side:number,sprint:boolean,aspect:number){
  const max=sprint?2.3:1.4,sy=Math.sin(yaw),cy=Math.cos(yaw),dx=-sy*fwd+cy*side,dz=-cy*fwd-sy*side,scale=max*Math.min(.05,Math.max(0,dt))/Math.max(1,Math.hypot(dx,dz));const p=this.model?{x:THREE.MathUtils.clamp(this.pos.x+dx*scale,-this.model.width/2+.28,this.model.width/2-.28),z:THREE.MathUtils.clamp(this.pos.z+dz*scale,-this.model.depth/2+.28,this.model.depth/2-.28)}:walkStep(this.pos.x,this.pos.z,dx*scale,dz*scale);this.speed=Math.hypot(p.x-this.pos.x,p.z-this.pos.z)/Math.max(dt,.001);this.pos.set(p.x,this.eyeHeight,p.z);this.camera.position.copy(this.pos);this.camera.rotation.set(pitch,yaw,0);if(this.camera.aspect!==aspect){this.camera.aspect=aspect;this.camera.updateProjectionMatrix();}return this.speed;
 }
 scan(){
  // Bounded 360-degree ray scan of the simulated meshes only, in room-local metres.
  this.scene.updateMatrixWorld(true);const points:number[][]=[],dir=new THREE.Vector3();this.ray.far=15;
  for(let elevation=-45;elevation<=45;elevation+=9)for(let angle=0;angle<360;angle+=5){const a=angle*Math.PI/180,e=elevation*Math.PI/180;dir.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));this.ray.set(this.pos,dir);const hit=this.ray.intersectObjects(this.surfaces,false)[0];if(hit)points.push(hit.point.toArray().map(n=>Math.round(n*1000)/1000));}
  if(this.cloud){this.scene.remove(this.cloud);this.cloud.geometry.dispose();(this.cloud.material as THREE.Material).dispose();}
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(points.flat(),3));this.cloud=new THREE.Points(geo,new THREE.PointsMaterial({color:0x5fffc5,size:.035,sizeAttenuation:true,transparent:true,opacity:.8,depthTest:false}));this.scene.add(this.cloud);
  return{source:"synthetic-interior-raycast",unit:"m",points};
 }
 dispose(){this.clearRfOverlay();for(const p of this.photoPlanes)p.geometry.dispose();for(const t of this.photoTextures)t.dispose();this.photoPlanes=[];this.photoTextures=[];if(this.reconstructed){this.reconstructed.geometry.dispose();for(const mat of (Array.isArray(this.reconstructed.material)?this.reconstructed.material:[this.reconstructed.material]))mat.dispose();this.reconstructed=null;}this.geometry.dispose();for(const m of this.mats)m.dispose();if(this.cloud){this.cloud.geometry.dispose();(this.cloud.material as THREE.Material).dispose();}this.scene.clear();}
}
