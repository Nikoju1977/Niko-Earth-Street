import * as THREE from "three";
// Original 1969-inspired restomod. Dimensions in metres, nose points -Z.
export class MuscleCar {
 readonly group=new THREE.Group();
 private wheels:THREE.Group[]=[];
 private front:THREE.Group[]=[];
 private rims:THREE.Group[]=[];
 private brakeMat=new THREE.MeshStandardMaterial({color:0x9b1310,emissive:0xff2110,emissiveIntensity:.3,roughness:.25});
 private lampMat=new THREE.MeshStandardMaterial({color:0xfff4db,emissive:0xffe6b5,emissiveIntensity:1.6,roughness:.25});
 private paint=new THREE.MeshPhysicalMaterial({color:0x202c34,metalness:.78,roughness:.24,clearcoat:1,clearcoatRoughness:.17});
 constructor(){
  const g=this.group;
  const dark=new THREE.MeshStandardMaterial({color:0x101216,metalness:.35,roughness:.65});
  const chrome=new THREE.MeshStandardMaterial({color:0xc2c9cb,metalness:.86,roughness:.3});
  const stripe=new THREE.MeshStandardMaterial({color:0xc68a42,metalness:.43,roughness:.29});
  const glass=new THREE.MeshPhysicalMaterial({color:0x182b37,metalness:.45,roughness:.17,clearcoat:1});
  const rubber=new THREE.MeshStandardMaterial({color:0x151515,roughness:.96});
  const mesh=(geo:THREE.BufferGeometry,mat:THREE.Material,x=0,y=0,z=0,parent:THREE.Object3D=g)=>{
   const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  };
  const box=(w:number,h:number,d:number,mat:THREE.Material,x:number,y:number,z:number,parent:THREE.Object3D=g)=>mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent);
  // Cross sections: z, half width, sill, shoulder, bonnet/deck height.
  const sections=[[-2.25,.84,.33,.66,.72],[-2.05,.95,.30,.79,.84],[-1.42,1.02,.27,.87,.91],[-.65,.96,.29,.86,.89],[.25,.96,.29,.84,.88],[1.35,1.02,.28,.9,.93],[2.12,.91,.35,.81,.86],[2.23,.83,.37,.73,.77]];
  const loft=(rows:number[][],material:THREE.Material)=>{
   const verts:number[]=[],idx:number[]=[];
   for(const [z,w,b,s,t] of rows)verts.push(-w*.86,b,z,-w,s-.10,z,-w*.94,s,z,-w*.72,t,z,w*.72,t,z,w*.94,s,z,w,s-.10,z,w*.86,b,z);
   for(let j=0;j<rows.length-1;j++)for(let k=0;k<8;k++){const a=j*8+k,b=j*8+(k+1)%8,c=a+8,d=b+8;idx.push(a,b,c,b,d,c);}
   for(let k=1;k<7;k++){idx.push(0,k+1,k);const a=(rows.length-1)*8;idx.push(a,a+k,a+k+1);}
   const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();return mesh(geo,material);
  };
  const body=loft(sections,this.paint);body.material.side=THREE.DoubleSide;
  // Fastback canopy: steep windscreen, broad roof and sloping rear glass.
  const cabin=[[-.78,.78,.87,.89,.92],[-.22,.67,.91,1.34,1.43],[.38,.67,.9,1.34,1.43],[1.43,.78,.87,.97,1.01]];
  loft(cabin,glass).material.side=THREE.DoubleSide;
  // Roof and longitudinal pillars, offset just above glass.
  box(1.35,.055,.65,this.paint,0,1.43,.08);
  const beam=(a:THREE.Vector3,b:THREE.Vector3,r:number,mat:THREE.Material)=>{
   const q=mesh(new THREE.CylinderGeometry(r,r,a.distanceTo(b),6),mat);q.position.copy(a).add(b).multiplyScalar(.5);q.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());return q;
  };
  for(const x of [-1,1]){
   beam(new THREE.Vector3(x*.76,.91,-.77),new THREE.Vector3(x*.66,1.42,-.22),.045,this.paint);
   beam(new THREE.Vector3(x*.66,1.42,.38),new THREE.Vector3(x*.77,1.01,1.43),.055,this.paint);
   box(.055,.095,1.05,chrome,x*.94,.73,.18);
   box(.17,.13,.22,this.paint,x*1.03,1.02,-.48);
   box(.12,.08,.025,glass,x*1.04,1.03,-.35);
   box(.09,.12,1.78,dark,x*.97,.31,.05);
   // Triple side vents and exhaust side pipes.
   for(let i=0;i<3;i++)box(.025,.11,.10,dark,x*1.025,.61,.68+i*.14);
   const pipe=mesh(new THREE.CylinderGeometry(.065,.065,.75,12),chrome,x*.92,.28,1.12);pipe.rotation.x=Math.PI/2;
  }
  // Twin racing stripes, raised hood scoop and front splitter.
  for(const x of [-.14,.14]){box(.19,.012,1.21,stripe,x,.925,-1.23);box(.19,.012,.62,stripe,x,.942,1.78);box(.19,.014,.61,stripe,x,1.466,.08);}
  box(.61,.13,.70,this.paint,0,.98,-1.26);box(.51,.08,.025,dark,0,.99,-1.62);
  box(1.87,.34,.09,dark,0,.61,-2.20);box(1.94,.075,.15,chrome,0,.43,-2.27);box(2.05,.06,.36,dark,0,.31,-2.18);
  for(let i=0;i<11;i++)box(.008,.20,.025,chrome,-.60+i*.12,.63,-2.26);
  for(const x of [-.73,.73]){
   const lamp=mesh(new THREE.CylinderGeometry(.132,.132,.055,24),this.lampMat,x,.68,-2.27);lamp.rotation.x=Math.PI/2;
   const ring=mesh(new THREE.TorusGeometry(.14,.014,6,24),chrome,x,.68,-2.30);ring.castShadow=false;
   box(.15,.06,.03,stripe,x,.43,-2.35);
  }
  box(1.77,.27,.08,dark,0,.68,2.24);box(1.93,.085,.16,chrome,0,.41,2.26);
  for(const x of [-.7,.7])for(let i=-1;i<=1;i++)box(.10,.18,.04,this.brakeMat,x+i*.125,.68,2.3);
  box(1.61,.075,.39,this.paint,0,1.00,1.93);
  for(const x of [-.64,.64])box(.09,.20,.08,dark,x,.91,1.97);
  for(const x of [-1.0,1.0])for(const z of [-1.43,1.44]){
   const pivot=new THREE.Group();pivot.position.set(x,.39,z);g.add(pivot);this.wheels.push(pivot);if(z<0)this.front.push(pivot);
   const spin=new THREE.Group();pivot.add(spin);this.rims.push(spin);
   const tyre=mesh(new THREE.CylinderGeometry(.39,.39,.33,28),rubber,0,0,0,spin);tyre.rotation.z=Math.PI/2;
   const rim=mesh(new THREE.CylinderGeometry(.275,.275,.35,24),chrome,0,0,0,spin);rim.rotation.z=Math.PI/2;
   const insert=mesh(new THREE.CylinderGeometry(.235,.235,.36,20),dark,0,0,0,spin);insert.rotation.z=Math.PI/2;
   const side=Math.sign(x)*.185;
   for(let i=0;i<5;i++){const a=i*Math.PI*2/5;const sp=box(.026,.37,.038,stripe,side,0,0,spin);sp.rotation.x=a;}
   const hub=mesh(new THREE.CylinderGeometry(.075,.075,.39,12),chrome,0,0,0,spin);hub.rotation.z=Math.PI/2;
  }
  // Small integrated dashboard visible in bonnet view; no trademark assets.
  this.group.visible=false;
 }
 update(x:number,y:number,z:number,yaw:number,speed:number,steer:number,dt:number,braking:boolean,night:boolean){
  this.group.position.set(x,y,z);this.group.rotation.y=yaw;
  for(const w of this.front)w.rotation.y=-steer*.48;
  for(const w of this.rims)w.rotation.x-=speed*dt/.39;
  this.brakeMat.emissiveIntensity=braking?3:.35;
  this.lampMat.emissiveIntensity=night?3:1.1;
 }
 setColor(hex:string){if(/^#[0-9a-f]{6}$/i.test(hex))this.paint.color.set(hex);}
 dispose(){const geos=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>();this.group.traverse(o=>{if(o instanceof THREE.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());}
}
