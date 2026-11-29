import * as THREE from "three";
import {normalizeGarage,type GarageProfile} from "./garageProfile";
import {EXTRA_BODIES,isExtraChassis,type ExtraChassis} from "./garageBodies";
import {makeWheelGeometry,wheelSpokeAngles} from "./wheelDetail";
// Original 1969 SportsRoof-inspired model. Approximate period proportions, nose points -Z.
export class MuscleCar {
 readonly group=new THREE.Group();
 private wheels:THREE.Group[]=[];
 private hoverGlow=new THREE.Group();
 private damageMeshes:{mesh:THREE.Mesh;original:Float32Array}[]=[];
 private frontDamage=0;private rearDamage=0;
 private cabinGroup=new THREE.Group();
 private classicParts:THREE.Object3D[]=[];private sportParts=new THREE.Group();private suvParts=new THREE.Group();
 private extraParts=new Map<ExtraChassis,THREE.Group>();
 private makeExtra!:(id:ExtraChassis)=>THREE.Group;
 private rimFinish=new THREE.MeshStandardMaterial({color:0xc2c9cb,metalness:.86,roughness:.3});
 private front:THREE.Group[]=[];
 private rims:THREE.Group[]=[];
 private wheelSpokes:THREE.Mesh[][]=[];
 private brakeMat=new THREE.MeshStandardMaterial({color:0x9b1310,emissive:0xff2110,emissiveIntensity:.3,roughness:.25});
 private lampMat=new THREE.MeshStandardMaterial({color:0xfff4db,emissive:0xffe6b5,emissiveIntensity:1.6,roughness:.25});
 private paint=new THREE.MeshPhysicalMaterial({color:0x09090b,metalness:.48,roughness:.23,clearcoat:1,clearcoatRoughness:.10,ior:1.5});
 constructor(){
  const g=this.group;
  const dark=new THREE.MeshStandardMaterial({color:0x101216,metalness:.35,roughness:.65});
  const chrome=new THREE.MeshStandardMaterial({color:0xc2c9cb,metalness:.86,roughness:.3});
  const stripe=new THREE.MeshStandardMaterial({color:0x858585,metalness:.25,roughness:.38});
  const satin=new THREE.MeshStandardMaterial({color:0x101012,roughness:.66,metalness:.08});
  const glass=new THREE.MeshPhysicalMaterial({color:0x142632,metalness:.18,roughness:.13,clearcoat:1,clearcoatRoughness:.09,ior:1.48});
  const rubber=new THREE.MeshStandardMaterial({color:0x151515,roughness:.96});
  const trim=new THREE.MeshStandardMaterial({color:0x34383b,metalness:.7,roughness:.31});
  const treadCanvas=document.createElement("canvas");treadCanvas.width=128;treadCanvas.height=128;const ctx=treadCanvas.getContext("2d")!;ctx.fillStyle="#999";ctx.fillRect(0,0,128,128);ctx.strokeStyle="#303030";ctx.lineWidth=5;for(let y=-32;y<160;y+=24){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(64,y+20);ctx.lineTo(128,y);ctx.stroke();}for(const x of [22,64,106]){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,128);ctx.stroke();}const tread=new THREE.CanvasTexture(treadCanvas);tread.wrapS=tread.wrapT=THREE.RepeatWrapping;tread.repeat.set(10,1);rubber.bumpMap=tread;rubber.bumpScale=.009;
  const mesh=(geo:THREE.BufferGeometry,mat:THREE.Material,x=0,y=0,z=0,parent:THREE.Object3D=g)=>{
   const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  };
  const box=(w:number,h:number,d:number,mat:THREE.Material,x:number,y:number,z:number,parent:THREE.Object3D=g)=>mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent);
  // Cross sections: z, half width, sill, shoulder, bonnet/deck height.
  const profile=[[-2.36,.79,.32,.66,.73],[-2.17,.87,.28,.74,.79],[-1.43,.91,.26,.81,.83],[-.70,.88,.25,.79,.81],[.22,.87,.25,.77,.80],[1.31,.91,.26,.82,.86],[2.11,.88,.30,.76,.80],[2.34,.83,.33,.70,.74]];
  const sections:number[][]=[];
  // Extra sections define wheel-arch cutouts instead of solid slab sides.
  for(let i=0;i<profile.length-1;i++){
   const a=profile[i],b=profile[i+1],n=Math.ceil((b[0]-a[0])/.075);
   for(let j=0;j<n;j++){const t=j/n;const row=a.map((v,k)=>v+(b[k]-v)*t);const dz=Math.min(Math.abs(row[0]+1.37),Math.abs(row[0]-1.37));if(dz<.42)row[2]=Math.max(row[2],.34+Math.sqrt(.42**2-dz**2));sections.push(row);}
  }
  sections.push(profile[profile.length-1]);
  const loft=(rows:number[][],material:THREE.Material)=>{
   const verts:number[]=[],idx:number[]=[];
   for(const [z,w,b,s,t] of rows)verts.push(-w*.86,b,z,-w,s-.10,z,-w*.94,s,z,-w*.72,t,z,w*.72,t,z,w*.94,s,z,w,s-.10,z,w*.86,b,z);
   for(let j=0;j<rows.length-1;j++)for(let k=0;k<8;k++){const a=j*8+k,b=j*8+(k+1)%8,c=a+8,d=b+8;idx.push(a,c,b,b,c,d);}
   for(let k=1;k<7;k++){idx.push(0,k,k+1);const a=(rows.length-1)*8;idx.push(a,a+k+1,a+k);}
   const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();return mesh(geo,material);
  };
  const body=loft(sections,this.paint);body.material.side=THREE.DoubleSide;
  // Fastback canopy: steep windscreen, broad roof and sloping rear glass.
  const cabin=[[-.83,.72,.81,.83,.85],[-.22,.64,.82,1.20,1.25],[.38,.64,.82,1.20,1.25],[.95,.68,.83,1.08,1.12],[1.74,.77,.85,.86,.88]];
  const canopy=loft(cabin,glass);canopy.material.side=THREE.DoubleSide;
  this.cabinGroup.position.y=.81;g.add(this.cabinGroup);g.updateMatrixWorld(true);this.cabinGroup.attach(canopy);
  // Roof and longitudinal pillars, offset just above glass.
  this.cabinGroup.attach(box(1.25,.045,.65,this.paint,0,1.25,.08));
  const beam=(a:THREE.Vector3,b:THREE.Vector3,r:number,mat:THREE.Material)=>{
   const q=mesh(new THREE.CylinderGeometry(r,r,a.distanceTo(b),6),mat);q.position.copy(a).add(b).multiplyScalar(.5);q.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());return q;
  };
  for(const x of [-1,1]){
   this.cabinGroup.attach(beam(new THREE.Vector3(x*.71,.85,-.83),new THREE.Vector3(x*.63,1.25,-.22),.032,chrome));
   this.cabinGroup.attach(beam(new THREE.Vector3(x*.63,1.25,.38),new THREE.Vector3(x*.76,.88,1.74),.045,this.paint));
   box(.022,.035,1.12,stripe,x*.886,.69,.15);
   box(.13,.095,.16,this.paint,x*.91,.92,-.51);
   box(.10,.065,.018,glass,x*.92,.92,-.42);
   box(.025,.045,.95,chrome,x*.882,.33,.03);
   box(.028,.11,.20,dark,x*.906,.69,.81);
   box(.025,.028,.13,chrome,x*.893,.73,.40);
   // Recessed door perimeter and period side-marker lenses, cosmetic only.
   const frontDoor=beam(new THREE.Vector3(x*.873,.33,-.80),new THREE.Vector3(x*.877,.74,-.70),.006,trim);frontDoor.castShadow=false;
   const rearDoor=beam(new THREE.Vector3(x*.879,.33,.72),new THREE.Vector3(x*.883,.75,.66),.006,trim);rearDoor.castShadow=false;
   beam(new THREE.Vector3(x*.878,.35,-.80),new THREE.Vector3(x*.88,.35,.72),.005,trim);
   box(.014,.055,.13,chrome,x*.88,.75,.45);
   box(.020,.035,.11,new THREE.MeshStandardMaterial({color:0xc38d32,emissive:0x9d5510,emissiveIntensity:.3}),x*.855,.50,-2.08);
   box(.020,.035,.11,this.brakeMat,x*.859,.50,2.09);
   const pipe=mesh(new THREE.CylinderGeometry(.043,.043,.23,12),chrome,x*.58,.32,2.24);pipe.rotation.x=Math.PI/2;
  }
  // Period-style satin hood and low central scoop, no futuristic appendages.
  const hood=box(1.22,.012,1.15,satin,0,.83,-1.34);hood.rotation.x=.025;
  box(.50,.055,.43,satin,0,.865,-1.25);box(.40,.035,.02,dark,0,.867,-1.47);
  box(1.55,.24,.055,dark,0,.59,-2.365);box(1.69,.06,.10,chrome,0,.42,-2.37);
  for(let i=0;i<18;i++)box(.008,.17,.018,chrome,-.59+i*.069,.60,-2.40);
  for(const x of [-.68,-.46,.46,.68]){
   const radius=Math.abs(x)>.6?.105:.087;
   const lamp=mesh(new THREE.CylinderGeometry(radius,radius,.035,24),this.lampMat,x,.63,-2.41);lamp.rotation.x=Math.PI/2;
   const ring=mesh(new THREE.TorusGeometry(radius+.008,.008,6,24),chrome,x,.63,-2.435);ring.castShadow=false;
  }
  for(const x of [-.64,.64])box(.16,.045,.02,stripe,x,.39,-2.42);
  box(1.40,.065,.09,trim,0,.34,-2.34);
  box(.21,.105,.012,chrome,0,.50,-2.422);
  box(.185,.080,.016,dark,0,.50,-2.432);
  box(1.56,.20,.05,dark,0,.60,2.345);box(1.70,.065,.11,chrome,0,.40,2.37);
  for(const x of [-.64,.64])for(let i=-1;i<=1;i++){box(.09,.14,.035,chrome,x+i*.108,.61,2.38);box(.073,.123,.039,this.brakeMat,x+i*.108,.61,2.386);}
  box(.26,.12,.02,chrome,0,.59,2.39);
  box(.21,.08,.024,dark,0,.59,2.405);
  const wheelGeo=makeWheelGeometry();
  const rotorMat=new THREE.MeshStandardMaterial({color:0x85888c,metalness:.8,roughness:.48,side:THREE.DoubleSide});
  const caliperMat=new THREE.MeshStandardMaterial({color:0x94251c,metalness:.3,roughness:.42});
  const spokeGeo=new THREE.BoxGeometry(.032,.153,.025);
  const lipGeo=new THREE.TorusGeometry(.221,.010,6,32);lipGeo.rotateY(Math.PI/2);
  const hubGeo=new THREE.CylinderGeometry(.063,.063,.24,16);hubGeo.rotateZ(Math.PI/2);
  const boltGeo=new THREE.CylinderGeometry(.009,.009,.012,6);boltGeo.rotateZ(Math.PI/2);
  for(const x of [-.75,.75])for(const z of [-1.37,1.37]){
   const sign=Math.sign(x),side=sign*.124;
   const pivot=new THREE.Group();pivot.position.set(x,.34,z);g.add(pivot);this.wheels.push(pivot);if(z<0)this.front.push(pivot);
   const spin=new THREE.Group();pivot.add(spin);this.rims.push(spin);
   mesh(wheelGeo.tyre,rubber,0,0,0,spin);
   mesh(wheelGeo.barrel,this.rimFinish,0,0,0,spin);
   mesh(wheelGeo.disc,rotorMat,sign*.066,0,0,spin).castShadow=false;
   const caliper=box(.055,.108,.070,caliperMat,sign*.080,.128,.080,pivot);caliper.castShadow=false;caliper.rotation.x=-.5;
   mesh(hubGeo,this.rimFinish,0,0,0,spin);
   mesh(lipGeo,this.rimFinish,side,0,0,spin);
   const spokes:THREE.Mesh[]=[];for(let i=0;i<10;i++){const sp=mesh(spokeGeo,this.rimFinish,side,0,0,spin);sp.castShadow=false;spokes.push(sp);}this.wheelSpokes.push(spokes);
   for(let i=0;i<5;i++){const a=i*Math.PI*2/5;mesh(boltGeo,chrome,side+sign*.012,Math.cos(a)*.045,Math.sin(a)*.045,spin).castShadow=false;}
  }
  // Three separate visual body designs share the tested wheelbase and collision envelope.
  this.classicParts=g.children.filter(o=>!this.wheels.includes(o as THREE.Group));
  const alternative=(parent:THREE.Group,rows:number[][],roof:number[][],isSUV:boolean)=>{
   const arch:number[][]=[];for(let i=0;i<rows.length-1;i++){const a=rows[i],b=rows[i+1],n=Math.ceil((b[0]-a[0])/.075);for(let j=0;j<n;j++){const row=a.map((v,k)=>v+(b[k]-v)*j/n);const dz=Math.min(Math.abs(row[0]+1.37),Math.abs(row[0]-1.37));if(dz<.42)row[2]=Math.max(row[2],.34+Math.sqrt(.42**2-dz**2));arch.push(row);}}arch.push(rows[rows.length-1]);
   parent.add(loft(arch,this.paint),loft(roof,glass));
   if(isSUV){
    box(1.43,.07,2.50,this.paint,0,1.63,.13,parent);
    for(const x of [-.57,.57])box(.065,.07,2.12,chrome,x,1.71,.12,parent);
    for(const x of [-.88,.88]){box(.06,.21,1.82,dark,x,.35,.08,parent);box(.055,.035,.15,chrome,x,1.08,.38,parent);}
    box(1.70,.22,.11,dark,0,.51,-2.34,parent);box(1.70,.22,.11,dark,0,.51,2.34,parent);
    box(1.28,.27,.055,trim,0,.86,-2.36,parent);
    for(const x of [-.65,.65]){box(.31,.16,.04,this.lampMat,x,1.04,-2.34,parent);box(.18,.29,.04,this.brakeMat,x,.91,2.34,parent);}
   }else{
    box(1.22,.045,.66,this.paint,0,1.07,-.04,parent);
    box(1.76,.05,.16,dark,0,.31,-2.33,parent);box(1.68,.06,.12,dark,0,.37,2.34,parent);
    for(const x of [-.66,.66]){box(.38,.063,.045,this.lampMat,x,.65,-2.33,parent);box(.36,.065,.045,this.brakeMat,x,.68,2.34,parent);box(.18,.20,.10,this.paint,x,.83,1.80,parent);}
    box(1.70,.065,.27,this.paint,0,.98,1.84,parent);box(1.02,.12,.045,dark,0,.49,-2.36,parent);
   }
   for(const x of [-.83,.83]){box(.09,.06,.14,this.paint,x,isSUV?1.22:.82,-.53,parent);box(.025,.035,.14,chrome,x,isSUV?.99:.65,.35,parent);}
   g.add(parent);parent.visible=false;
  };
  alternative(this.sportParts,[[-2.35,.76,.31,.52,.62],[-1.42,.90,.25,.69,.76],[-.65,.91,.25,.65,.71],[.52,.88,.25,.66,.72],[1.40,.92,.26,.75,.80],[2.35,.83,.33,.64,.70]],[[-.85,.70,.70,.72,.74],[-.33,.60,.71,1.04,1.07],[.28,.58,.73,1.04,1.07],[1.13,.73,.77,.84,.85]],false);
  alternative(this.suvParts,[[-2.35,.82,.39,.98,1.05],[-1.42,.90,.29,1.05,1.11],[-.55,.90,.28,1.06,1.12],[.85,.90,.28,1.06,1.12],[1.42,.90,.29,1.05,1.11],[2.35,.82,.39,.99,1.08]],[[-1.04,.77,1.08,1.10,1.14],[-.62,.73,1.10,1.58,1.63],[1.35,.73,1.10,1.58,1.63],[2.04,.78,1.08,1.40,1.46]],true);
  // Additional models are allocated only on selection; remote cars retain the original budget.
  this.makeExtra=(id)=>{
   const parent=new THREE.Group(),spec=EXTRA_BODIES[id],rows=spec.body,arch:number[][]=[];
   for(let i=0;i<rows.length-1;i++){const a=rows[i],b=rows[i+1],n=Math.ceil((b[0]-a[0])/.075);for(let j=0;j<n;j++){const row=a.map((v,k)=>v+(b[k]-v)*j/n);const dz=Math.min(Math.abs(row[0]+1.37),Math.abs(row[0]-1.37));if(dz<.42)row[2]=Math.max(row[2],.34+Math.sqrt(.42**2-dz**2));arch.push(row);}}arch.push(rows[rows.length-1]);
   parent.add(loft(arch,this.paint));
   if(spec.roof.length){parent.add(loft(spec.roof,glass));if(id!=="electric")box(1.23,.035,id==="pickup"?.9:id==="rally"?1.03:.56,this.paint,0,spec.top,.15,parent);}
   if(id==="roadster"){
    box(1.12,.025,.59,dark,0,.73,.06,parent);
    const windshield=box(1.18,.37,.025,glass,0,.90,-.43,parent);windshield.rotation.x=-.30;
    for(const x of [-.30,.30]){box(.35,.19,.32,satin,x,.83,.13,parent);box(.33,.31,.10,satin,x,.98,.30,parent);}
   }
   if(id==="pickup"){
    box(1.30,.025,1.32,dark,0,.966,1.36,parent);for(const x of [-.71,.71])box(.095,.13,1.40,this.paint,x,1.02,1.35,parent);
    box(1.44,.14,.08,this.paint,0,1.02,2.25,parent);
   }
   if(id==="rally"){for(const x of [-.62,.62])box(.08,.22,.11,trim,x,1.01,1.84,parent);box(1.60,.07,.29,this.paint,0,1.15,1.84,parent);}
   if(id==="gt"){box(.54,.022,.34,satin,0,.81,-1.45,parent);box(1.4,.06,.12,chrome,0,.40,2.36,parent);}
   if(id==="electric")box(1.35,.032,.025,this.lampMat,0,spec.lamp,-2.36,parent);
   else for(const x of [-.65,.65])box(.27,.095,.035,this.lampMat,x,spec.lamp,-2.36,parent);
   for(const x of [-.65,.65])box(.30,.075,.035,this.brakeMat,x,spec.lamp,2.36,parent);
   box(1.55,.085,.09,dark,0,.41,-2.35,parent);box(1.55,.085,.09,dark,0,.41,2.35,parent);
   for(const x of [-.84,.84]){box(.12,.06,.14,this.paint,x,spec.top*.78,-.56,parent);box(.022,.035,.14,chrome,x,spec.lamp+.07,.25,parent);}
   parent.name="chassis-"+id;g.add(parent);parent.visible=false;
   parent.traverse(o=>{if(o instanceof THREE.Mesh&&o.material===this.paint){const pos=o.geometry.getAttribute("position");if(pos)this.damageMeshes.push({mesh:o,original:new Float32Array(pos.array)});}});
   return parent;
  };
  // Fictional lift glow, hidden under the original body when grounded.
  const lift=new THREE.MeshBasicMaterial({color:0x80e8ff,transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending});
  for(const z of [-1.25,1.25])for(const x of [-.56,.56]){const cone=mesh(new THREE.ConeGeometry(.20,.75,12,1,true),lift,x,-.15,z,this.hoverGlow);cone.rotation.z=Math.PI;cone.castShadow=false;cone.receiveShadow=false;}
  g.add(this.hoverGlow);this.hoverGlow.visible=false;
  // Store original body positions for reversible, bounded visual deformation.
  g.traverse(o=>{if(o instanceof THREE.Mesh&&o.geometry instanceof THREE.BufferGeometry){const p=o.geometry.getAttribute("position");if(p&&o.material===this.paint&&(o.parent===g||o.parent===this.sportParts||o.parent===this.suvParts))this.damageMeshes.push({mesh:o,original:new Float32Array(p.array)});}});
  // Small integrated dashboard visible in bonnet view; no trademark assets.
  this.group.visible=false;
 }
 update(x:number,y:number,z:number,yaw:number,speed:number,steer:number,dt:number,braking:boolean,night:boolean,airborne=false){
  this.group.position.set(x,y,z);this.group.rotation.y=yaw;this.hoverGlow.visible=airborne;
  for(const w of this.front)w.rotation.y=-steer*.48;
  for(const w of this.rims)w.rotation.x-=speed*dt/.34;
  this.brakeMat.emissiveIntensity=braking?3:.35;
  this.lampMat.emissiveIntensity=(night?3:1.1)*(1-.85*this.frontDamage);
 }
 setDamage(front:number,rear:number){
  this.frontDamage=THREE.MathUtils.clamp(front,0,1);this.rearDamage=THREE.MathUtils.clamp(rear,0,1);
  for(const {mesh,original} of this.damageMeshes){const p=mesh.geometry.getAttribute("position");for(let i=0;i<p.count;i++){const j=i*3,z=original[j+2],worldZ=z+mesh.position.z,weight=Math.max(0,Math.min(1,(Math.abs(worldZ)-1.2)/1.2)),d=(worldZ<0?this.frontDamage:this.rearDamage)*weight;p.setXYZ(i,original[j]*(1-.10*d),original[j+1]-.08*d*Math.sin(i*1.7),z-Math.sign(worldZ)*.30*d);}p.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();}
 }
 setColor(hex:string){if(/^#[0-9a-f]{6}$/i.test(hex))this.paint.color.set(hex);}
 setGarage(input:GarageProfile){
  const p=normalizeGarage(input);this.setColor(p.color);
  const surface=p.finish==="gloss"?[.23,1,.13]:p.finish==="satin"?[.39,.45,.32]:[.78,.04,.65];
  this.paint.roughness=surface[0];this.paint.clearcoat=surface[1];this.paint.clearcoatRoughness=surface[2];this.paint.metalness=p.finish==="matte"?.20:p.finish==="satin"?.36:.48;
  this.rimFinish.color.set(p.rims==="chrome"?0xc2c9cb:p.rims==="bronze"?0xb38750:0x343b43);
  const angles=wheelSpokeAngles(p.chassis);for(const spokes of this.wheelSpokes)for(let i=0;i<spokes.length;i++){const sp=spokes[i];sp.visible=i<angles.length;if(sp.visible){const a=angles[i];sp.position.y=Math.cos(a)*.137;sp.position.z=Math.sin(a)*.137;sp.rotation.x=a;}}
  for(const part of this.classicParts)part.visible=p.chassis==="classic";
  this.sportParts.visible=p.chassis==="sport";this.suvParts.visible=p.chassis==="suv";
  if(isExtraChassis(p.chassis)&&!this.extraParts.has(p.chassis)){this.extraParts.set(p.chassis,this.makeExtra(p.chassis));this.setDamage(this.frontDamage,this.rearDamage);}
  for(const [id,part] of this.extraParts)part.visible=p.chassis===id;
 }
 dispose(){const geos=new Set<THREE.BufferGeometry>(),mats=new Set<THREE.Material>();this.group.traverse(o=>{if(o instanceof THREE.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});geos.forEach(g=>g.dispose());const textures=new Set<THREE.Texture>();mats.forEach(m=>{if(m instanceof THREE.MeshStandardMaterial&&m.bumpMap)textures.add(m.bumpMap);m.dispose();});textures.forEach(t=>t.dispose());}
}
