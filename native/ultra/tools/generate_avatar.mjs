// Original generator, no dependencies. Run node generate_avatar.mjs [output.glb]
import {writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
function buildAvatar(){
 const bytes=[],views=[],accessors=[],nodes=[],world=[],parents=[],materials=[],groups=[];
 const add=(arr,type,component,limits=false,target)=>{while(bytes.length%4)bytes.push(0);const off=bytes.length;const raw=new ArrayBuffer(arr.length*(component===5123?2:4));const dv=new DataView(raw);arr.forEach((v,i)=>{if(component===5123)dv.setUint16(i*2,v,true);else dv.setFloat32(i*4,v,true)});for(const b of new Uint8Array(raw))bytes.push(b);const vi=views.length;views.push({buffer:0,byteOffset:off,byteLength:raw.byteLength,...(target?{target}:{})});const n={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type];const a={bufferView:vi,componentType:component,count:arr.length/n,type};if(limits){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);arr.forEach((v,i)=>{a.min[i%n]=Math.min(a.min[i%n],v);a.max[i%n]=Math.max(a.max[i%n],v)})}accessors.push(a);return accessors.length-1};
 const bone=(name,p,at)=>{let i=nodes.length;let local=p<0?at:at.map((x,j)=>x-world[p][j]);nodes.push({name,translation:local});world.push(at);parents.push(p);if(p>=0)(nodes[p].children??=[]).push(i);return i};
 const h=bone("Hips",-1,[0,.86,0]),sp=bone("Spine",h,[0,1.08,0]),ch=bone("Chest",sp,[0,1.32,0]),neck=bone("Neck",ch,[0,1.49,0]),head=bone("Head",neck,[0,1.57,0]);
 let sides=[];for(const [s,n] of [[-1,"L"],[1,"R"]]){let hip=bone("Thigh_"+n,h,[s*.105,.84,0]),knee=bone("Shin_"+n,hip,[s*.105,.45,0]),foot=bone("Foot_"+n,knee,[s*.105,.085,.025]),toe=bone("Toe_"+n,foot,[s*.105,.065,.13]),arm=bone("UpperArm_"+n,ch,[s*.205,1.38,0]),elbow=bone("Forearm_"+n,arm,[s*.255,1.105,0]),hand=bone("Hand_"+n,elbow,[s*.275,.88,0]);sides.push({s,hip,knee,foot,toe,arm,elbow,hand})}
 const mat=(name,color,roughness=.8,metallic=0)=>{materials.push({name,pbrMetallicRoughness:{baseColorFactor:[...color,1],roughnessFactor:roughness,metallicFactor:metallic}});groups.push({p:[],n:[],j:[],w:[],i:[]});return groups.length-1};
 const skin=mat("Skin",[.58,.35,.25],.68),coat=mat("Navy coat",[.023,.035,.065]),denim=mat("Dark denim",[.035,.069,.12]),shirt=mat("Light shirt",[.62,.68,.75]),shoe=mat("Black sneaker",[.017,.019,.023]),sole=mat("Cream sole",[.7,.64,.51]),metal=mat("Fine glasses",[.38,.39,.39],.35,.65),white=mat("Eyes",[.83,.8,.75]),iris=mat("Iris",[.08,.06,.045]),mouth=mat("Lips",[.32,.15,.13]),seam=mat("Seams",[.012,.02,.036]);
 function ell(m,b,center,size,rows=12,cols=24,blend=null){const g=groups[m],base=g.p.length/3;for(let i=0;i<=rows;i++){const t=Math.PI*i/rows;for(let j=0;j<=cols;j++){const a=2*Math.PI*j/cols;let u=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];let pos=u.map((x,k)=>center[k]+x*size[k]/2);g.p.push(...pos);let n=u.map((x,k)=>x/size[k]);let norm=Math.hypot(...n);g.n.push(...n.map(x=>x/norm));let w=blend?Math.max(0,Math.min(1,blend.weight(pos))):0;g.j.push(b,blend?blend.b:b,0,0);g.w.push(1-w,w,0,0)}}for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){let a=base+i*(cols+1)+j,b=a+cols+1;if(i>0)g.i.push(a,a+1,b);if(i<rows-1)g.i.push(a+1,b+1,b)}}
 const E=ell;
 E(denim,h,[0,.83,0],[.34,.25,.23]);
 E(coat,sp,[0,1.06,0],[.41,.57,.27],18,36,{b:ch,weight:p=>(p[1]-1.12)/.24});
 E(coat,ch,[0,1.29,0],[.46,.40,.29],16,32);
 E(shirt,ch,[0,1.41,.133],[.13,.19,.04],8,16);
 E(skin,neck,[0,1.49,0],[.09,.15,.09]);
 E(skin,head,[0,1.625,0],[.159,.229,.193],24,48);
 E(skin,head,[0,1.562,.018],[.133,.135,.158],16,32);
 E(skin,head,[0,1.609,.105],[.031,.057,.044],12,20);
 E(mouth,head,[0,1.558,.091],[.036,.009,.006],8,16);
 for(const {s,hip,knee,foot,toe,arm,elbow,hand} of sides){
 E(skin,head,[s*.083,1.611,0],[.026,.052,.041]);
 E(white,head,[s*.032,1.635,.088],[.027,.013,.008],8,16);
 E(iris,head,[s*.032,1.635,.092],[.010,.010,.007],8,16);
 for(const y of [1.617,1.651])E(metal,head,[s*.034,y,.106],[.063,.004,.004],6,12);
 for(const x of [s*.034-.030,s*.034+.030])E(metal,head,[x,1.634,.106],[.004,.037,.004],6,12);
 E(metal,head,[s*.066,1.637,.05],[.004,.004,.115],6,12);
 E(coat,ch,[s*.083,1.393,.148],[.066,.18,.027],10,20);
 E(seam,sp,[s*.12,1.032,.134],[.095,.012,.013],6,12);
 E(denim,hip,[s*.105,.64,0],[.182,.45,.205],16,28,{b:knee,weight:p=>(.52-p[1])/.12});
 E(denim,knee,[s*.105,.27,0],[.145,.40,.16],16,28,{b:foot,weight:p=>(.15-p[1])/.09});
 E(shoe,foot,[s*.105,.105,.055],[.16,.19,.265],14,28);
 E(sole,foot,[s*.105,.027,.063],[.165,.054,.27],10,24);
 E(sole,toe,[s*.105,.081,.163],[.146,.079,.070],10,20);
 for(let i=0;i<4;i++)E(shirt,foot,[s*.105,.155-i*.01,.07+i*.017],[.073,.005,.006],6,12);
 E(coat,arm,[s*.235,1.245,0],[.154,.34,.161],16,28,{b:elbow,weight:p=>(1.16-p[1])/.10});
 E(coat,elbow,[s*.267,.99,0],[.127,.29,.137],16,28,{b:hand,weight:p=>(.92-p[1])/.08});
 E(skin,hand,[s*.275,.836,0],[.083,.13,.057],12,24);
 }
 E(metal,head,[0,1.638,.108],[.016,.004,.004],6,12);
 E(seam,sp,[0,1.08,.148],[.009,.35,.008],6,12);
 for(let i=0;i<4;i++)E(metal,sp,[.028,.93+i*.085,.15],[.013,.013,.007],8,16);
 const primitives=[];let vertices=0,triangles=0;
 for(let m=0;m<groups.length;m++){let g=groups[m];if(!g.p.length)continue;let count=g.p.length/3;if(count>=65536)throw Error("index budget");vertices+=count;triangles+=g.i.length/3;primitives.push({attributes:{POSITION:add(g.p,"VEC3",5126,true,34962),NORMAL:add(g.n,"VEC3",5126,false,34962),JOINTS_0:add(g.j,"VEC4",5123,false,34962),WEIGHTS_0:add(g.w,"VEC4",5126,false,34962)},indices:add(g.i,"SCALAR",5123,false,34963),material:m})}
 const joints=nodes.map((_,i)=>i),ibm=[];for(const [x,y,z] of world)ibm.push(1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1);
 const skins=[{joints,skeleton:h,inverseBindMatrices:add(ibm,"MAT4",5126)}];const meshNode=nodes.length;nodes.push({name:"NikoAvatar",mesh:0,skin:0});let animations=[];
 for(const [name,duration] of [["idle",2],["walk",.84],["run",.58],["jump",.45],["fall",.6]]){const frames=13,times=Array.from({length:frames},(_,i)=>duration*i/(frames-1));const input=add(times,"SCALAR",5126,true);let channels=[],samplers=[];
 function track(node,fn){let values=[];for(let i=0;i<frames;i++){const p=i/(frames-1),a=fn(p);values.push(Math.sin(a/2),0,0,Math.cos(a/2))}let out=add(values,"VEC4",5126);channels.push({sampler:samplers.length,target:{node,path:"rotation"}});samplers.push({input,output:out,interpolation:"LINEAR"})}
 track(ch,p=>name==="idle"?.018*Math.sin(p*2*Math.PI):name==="run"?-.10:0);
 for(const {s,hip,knee,foot,arm,elbow} of sides){const wave=p=>Math.sin(p*2*Math.PI+(s===1?Math.PI:0));const moving=name==="walk"||name==="run";const amp=name==="run"?.65:.40;track(hip,p=>moving?wave(p)*amp:name==="jump"?-.3:name==="fall"?-.15:0);track(knee,p=>moving?Math.max(0,-wave(p))*.70:name==="jump"?.55:name==="fall"?.25:0);track(foot,p=>moving?wave(p)*.14:0);track(arm,p=>moving?-wave(p)*amp*.85:name==="jump"?-.30:0);track(elbow,p=>moving?-.30-Math.abs(wave(p))*.25:-.12)}
 animations.push({name,channels,samplers})}
 while(bytes.length%4)bytes.push(0);
 const data={asset:{version:"2.0",generator:"Studio Niko original procedural humanoid"},scene:0,scenes:[{nodes:[h,meshNode]}],nodes,meshes:[{name:"NikoOutfit",primitives}],materials,skins,animations,bufferViews:views,accessors,buffers:[{byteLength:bytes.length}]};
 let json=JSON.stringify(data);while(json.length%4)json+=" ";const out=new Uint8Array(28+json.length+bytes.length),dv=new DataView(out.buffer);dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,out.length,true);dv.setUint32(12,json.length,true);dv.setUint32(16,0x4e4f534a,true);for(let i=0;i<json.length;i++)out[20+i]=json.charCodeAt(i);dv.setUint32(20+json.length,bytes.length,true);dv.setUint32(24+json.length,0x004e4942,true);out.set(bytes,28+json.length);
 if(vertices>100000||triangles>120000||joints.length<15||animations.length!==5)throw Error("avatar budget");
 return {out,vertices,triangles,joints:joints.length,clips:animations.map(a=>a.name),primitives:primitives.length};
}
const a=buildAvatar();const path=process.argv[2]||"../assets/avatar.glb";writeFileSync(path,a.out);console.log(JSON.stringify({bytes:a.out.length,vertices:a.vertices,triangles:a.triangles,joints:a.joints,sha256:createHash("sha256").update(a.out).digest("hex")}));
