// Original generator, no dependencies. Run node generate_avatar.mjs [output.glb]
import {writeFileSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";

function patternPNG(kind){
 const width=64,height=64,raw=[];
 for(let y=0;y<height;y++){raw.push(0);for(let x=0;x<width;x++){
  const hash=((Math.imul(x+37,374761393)^Math.imul(y+71,668265263))>>>0);
  const noise=((hash^(hash>>>13))>>>0)%17-8;
  let tone=232;
  if(kind==="skin")tone=246+noise*.45+3*Math.sin(x*.31)*Math.cos(y*.25);
  if(kind==="denim")tone=224+noise*.6+10*Math.sin((x+y*2)*Math.PI/2)+4*Math.cos(x*Math.PI);
  if(kind==="coat")tone=230+noise*.5+7*Math.cos(x*Math.PI/2)*Math.cos(y*Math.PI/2);
  if(kind==="shoe")tone=231+noise*.6+5*Math.sin(x*.7)*Math.sin(y*.7);
  let v=Math.max(0,Math.min(255,Math.round(tone)));raw.push(v,v,v);
 }}
 const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
 function crc(arr){let c=0xffffffff;for(let v of arr){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
 function chunk(name,data){const typed=[...name].map(x=>x.charCodeAt(0)).concat(data);return be(data.length).concat(typed,be(crc(typed)))}
 let s1=1,s2=0;for(const b of raw){s1=(s1+b)%65521;s2=(s2+s1)%65521}
 const len=raw.length,z=[0x78,0x01,0x01,len&255,len>>>8,(~len)&255,((~len)>>>8)&255].concat(raw,be((s2<<16)|s1));
 return [137,80,78,71,13,10,26,10].concat(chunk("IHDR",be(width).concat(be(height),[8,2,0,0,0])),chunk("IDAT",z),chunk("IEND",[]));
}

function buildAvatar(){
 const bytes=[],views=[],accessors=[],nodes=[],world=[],parents=[],materials=[],groups=[];
 const add=(arr,type,component,limits=false,target)=>{while(bytes.length%4)bytes.push(0);const off=bytes.length;const raw=new ArrayBuffer(arr.length*(component===5123?2:4));const dv=new DataView(raw);arr.forEach((v,i)=>{if(component===5123)dv.setUint16(i*2,v,true);else dv.setFloat32(i*4,v,true)});for(const b of new Uint8Array(raw))bytes.push(b);const vi=views.length;views.push({buffer:0,byteOffset:off,byteLength:raw.byteLength,...(target?{target}:{})});const n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type];const a={bufferView:vi,componentType:component,count:arr.length/n,type};if(limits){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);arr.forEach((v,i)=>{v=component===5126?Math.fround(v):v;a.min[i%n]=Math.min(a.min[i%n],v);a.max[i%n]=Math.max(a.max[i%n],v)})}accessors.push(a);return accessors.length-1};
 const bone=(name,p,at)=>{let i=nodes.length;let local=p<0?at:at.map((x,j)=>x-world[p][j]);nodes.push({name,translation:local});world.push(at);parents.push(p);if(p>=0)(nodes[p].children??=[]).push(i);return i};
 const h=bone("Hips",-1,[0,.86,0]),sp=bone("Spine",h,[0,1.08,0]),ch=bone("Chest",sp,[0,1.32,0]),neck=bone("Neck",ch,[0,1.49,0]),head=bone("Head",neck,[0,1.57,0]);
 let sides=[];for(const [s,n] of [[-1,"L"],[1,"R"]]){let hip=bone("Thigh_"+n,h,[s*.105,.84,0]),knee=bone("Shin_"+n,hip,[s*.105,.45,0]),foot=bone("Foot_"+n,knee,[s*.105,.085,.025]),toe=bone("Toe_"+n,foot,[s*.105,.065,.13]),arm=bone("UpperArm_"+n,ch,[s*.205,1.38,0]),elbow=bone("Forearm_"+n,arm,[s*.255,1.105,0]),hand=bone("Hand_"+n,elbow,[s*.275,.88,0]);const eye=bone("Eye_"+n,head,[s*.032,1.635,.088]);
 const fingers=[];
 for(let f=0;f<4;f++){
  const x=s*.275+(f-1.5)*.017,top=.815+(f===0||f===3?.008:0);
  const a=bone("Finger_"+n+"_"+f+"_01",hand,[x,top,.005]);
  const b=bone("Finger_"+n+"_"+f+"_02",a,[x,top-.026,.005]);
  fingers.push({x,top,a,b});
 }
 const thumb=bone("Thumb_"+n+"_01",hand,[s*.245,.845,.025]);
 const thumbTip=bone("Thumb_"+n+"_02",thumb,[s*.245,.819,.025]);
 sides.push({s,hip,knee,foot,toe,arm,elbow,hand,eye,fingers,thumb,thumbTip})}
 const mat=(name,color,roughness=.8,metallic=0)=>{materials.push({name,pbrMetallicRoughness:{baseColorFactor:[...color,1],roughnessFactor:roughness,metallicFactor:metallic}});groups.push({p:[],n:[],uv:[],j:[],w:[],i:[]});return groups.length-1};
 const skin=mat("Skin",[.58,.35,.25],.68),coat=mat("Navy coat",[.023,.035,.065]),denim=mat("Dark denim",[.035,.069,.12]),shirt=mat("Light shirt",[.62,.68,.75]),shoe=mat("Black sneaker",[.017,.019,.023]),sole=mat("Cream sole",[.7,.64,.51]),metal=mat("Fine glasses",[.38,.39,.39],.35,.65),white=mat("Eyes",[.83,.8,.75]),iris=mat("Iris",[.08,.06,.045]),mouth=mat("Lips",[.32,.15,.13]),seam=mat("Seams",[.012,.02,.036]);
 function ell(m,b,center,size,rows=12,cols=24,blend=null){const g=groups[m],base=g.p.length/3;for(let i=0;i<=rows;i++){const t=Math.PI*i/rows;for(let j=0;j<=cols;j++){const a=2*Math.PI*j/cols;let u=[Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a)];let pos=u.map((x,k)=>center[k]+x*size[k]/2);g.p.push(...pos);g.uv.push(j/cols,i/rows);let n=u.map((x,k)=>x/size[k]);let norm=Math.hypot(...n);g.n.push(...n.map(x=>x/norm));let w=blend?Math.max(0,Math.min(1,blend.weight(pos))):0;g.j.push(b,blend?blend.b:b,0,0);g.w.push(1-w,w,0,0)}}for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){let a=base+i*(cols+1)+j,b=a+cols+1;if(i>0)g.i.push(a,a+1,b);if(i<rows-1)g.i.push(a+1,b+1,b)}}
 const E=ell;
 const brow=mat("Soft brow",[.16,.11,.08],.95),nostril=mat("Nostril shadow",[.22,.12,.08],.92);
 E(denim,h,[0,.83,0],[.34,.25,.23]);
 E(coat,sp,[0,1.06,0],[.41,.57,.27],18,36,{b:ch,weight:p=>(p[1]-1.12)/.24});
 E(coat,ch,[0,1.29,0],[.46,.40,.29],16,32);
 E(shirt,ch,[0,1.41,.133],[.13,.19,.04],8,16);
 E(skin,neck,[0,1.49,0],[.09,.15,.09]);
 E(skin,head,[0,1.625,0],[.159,.229,.193],24,48);
 E(skin,head,[0,1.562,.018],[.133,.135,.158],16,32);
 E(skin,head,[0,1.609,.105],[.031,.057,.044],12,20);
 E(mouth,head,[0,1.558,.091],[.036,.007,.006],8,16);
 E(skin,head,[0,1.551,.085],[.038,.017,.017],10,20);
 for(const {s,hip,knee,foot,toe,arm,elbow,hand,eye,fingers,thumb,thumbTip} of sides){
 E(skin,head,[s*.083,1.611,0],[.026,.052,.041]);
 E(white,eye,[s*.032,1.635,.088],[.027,.013,.008],8,16);
 E(iris,eye,[s*.032,1.635,.092],[.010,.010,.007],8,16);
 E(brow,head,[s*.032,1.653,.086],[.035,.006,.007],8,16);
 E(skin,head,[s*.047,1.596,.073],[.057,.059,.044],12,24);
 E(nostril,head,[s*.010,1.593,.113],[.007,.004,.004],6,12);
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
 E(skin,hand,[s*.275,.845,0],[.077,.098,.051],12,24);
 for(const {x,top,a,b} of fingers){
  E(skin,a,[x,top-.012,.005],[.015,.034,.020],8,16,{b,weight:p=>(top-.018-p[1])/.012});
  E(skin,b,[x,top-.039,.005],[.014,.030,.018],8,16);
 }
 E(skin,thumb,[s*.245,.831,.025],[.022,.035,.025],8,16,{b:thumbTip,weight:p=>(.828-p[1])/.014});
 E(skin,thumbTip,[s*.245,.809,.025],[.020,.028,.023],8,16);
 }
 E(metal,head,[0,1.638,.108],[.016,.004,.004],6,12);
 E(seam,sp,[0,1.08,.148],[.009,.35,.008],6,12);
 for(let i=0;i<4;i++)E(metal,sp,[.028,.93+i*.085,.15],[.013,.013,.007],8,16);
 const primitives=[];let vertices=0,triangles=0;
 for(let m=0;m<groups.length;m++){let g=groups[m];if(!g.p.length)continue;let count=g.p.length/3;if(count>=65536)throw Error("index budget");vertices+=count;triangles+=g.i.length/3;primitives.push({attributes:{POSITION:add(g.p,"VEC3",5126,true,34962),NORMAL:add(g.n,"VEC3",5126,false,34962),TEXCOORD_0:add(g.uv,"VEC2",5126,false,34962),JOINTS_0:add(g.j,"VEC4",5123,false,34962),WEIGHTS_0:add(g.w,"VEC4",5126,false,34962)},indices:add(g.i,"SCALAR",5123,false,34963),material:m})}
 const joints=nodes.map((_,i)=>i),ibm=[];for(const [x,y,z] of world)ibm.push(1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1);
 const skins=[{joints,skeleton:h,inverseBindMatrices:add(ibm,"MAT4",5126)}];const meshNode=nodes.length;nodes.push({name:"NikoAvatar",mesh:0,skin:0});let animations=[];
 for(const [name,duration] of [["idle",3],["walk",.84],["run",.58],["jump",.45],["fall",.6],["drive",3]]){const frames=61,times=Array.from({length:frames},(_,i)=>duration*i/(frames-1));const input=add(times,"SCALAR",5126,true);let channels=[],samplers=[];
 function track(node,fn,axis=0){let values=[];for(let i=0;i<frames;i++){const p=i/(frames-1),a=fn(p),q=[0,0,0,Math.cos(a/2)];q[axis]=Math.sin(a/2);values.push(...q)}let out=add(values,"VEC4",5126);channels.push({sampler:samplers.length,target:{node,path:"rotation"}});samplers.push({input,output:out,interpolation:"LINEAR"})}
 function scaleTrack(node,fn){let values=[];for(let i=0;i<frames;i++)values.push(1,fn(i/(frames-1)),1);let out=add(values,"VEC3",5126);channels.push({sampler:samplers.length,target:{node,path:"scale"}});samplers.push({input,output:out,interpolation:"LINEAR"})}
 if(name==="drive"){
  const values=[];for(let i=0;i<frames;i++)values.push(0,.49,0);
  channels.push({sampler:samplers.length,target:{node:h,path:"translation"}});
  samplers.push({input,output:add(values,"VEC3",5126),interpolation:"LINEAR"});
 }
 track(ch,p=>name==="idle"?.018*Math.sin(p*2*Math.PI):name==="run"?-.10:name==="drive"?-.06:0);
 track(head,p=>name==="idle"?.095*Math.sin(p*2*Math.PI):name==="walk"?.025*Math.sin(p*2*Math.PI):0,1);
 track(neck,p=>name==="run"?-.06:name==="fall"?.07:0);
 for(const {s,hip,knee,foot,arm,elbow,eye,fingers,thumb,thumbTip} of sides){const wave=p=>Math.sin(p*2*Math.PI+(s===1?Math.PI:0));const moving=name==="walk"||name==="run";const amp=name==="run"?.65:.40;track(hip,p=>moving?wave(p)*amp:name==="jump"?-.3:name==="fall"?-.15:name==="drive"?-1.42:0);track(knee,p=>moving?Math.max(0,-wave(p))*.70:name==="jump"?.55:name==="fall"?.25:name==="drive"?1.55:0);track(foot,p=>moving?wave(p)*.14:0);track(arm,p=>moving?-wave(p)*amp*.85:name==="jump"?-.30:name==="drive"?-1.05:0);track(elbow,p=>moving?-.30-Math.abs(wave(p))*.25:name==="drive"?-.52:-.12);
 for(const {a,b} of fingers){track(a,p=>name==="run"||name==="drive"?.45:name==="jump"?.15:.12+.08*Math.abs(wave(p)));track(b,p=>name==="run"||name==="drive"?.55:.12+.06*Math.abs(wave(p)))}
 track(thumb,p=>name==="run"?.25:.08);track(thumbTip,p=>name==="run"?.25:.06);
 scaleTrack(eye,p=>name==="idle"||name==="drive"?1-.92*Math.max(0,1-Math.abs(p-.5)/.027):1);
 }
 animations.push({name,channels,samplers})}
 const images=[],textures=[];
 for(const [mi,kind] of [[skin,"skin"],[coat,"coat"],[denim,"denim"],[shoe,"shoe"]]){
  while(bytes.length%4)bytes.push(0);
  const png=patternPNG(kind),off=bytes.length;
  for(const v of png)bytes.push(v);
  views.push({buffer:0,byteOffset:off,byteLength:png.length});
  images.push({name:kind+" procedural microtexture",bufferView:views.length-1,mimeType:"image/png"});
  textures.push({source:images.length-1,sampler:0});
  materials[mi].pbrMetallicRoughness.baseColorTexture={index:textures.length-1};
 }
 while(bytes.length%4)bytes.push(0);
 const data={asset:{version:"2.0",generator:"Studio Niko original procedural humanoid"},scene:0,scenes:[{nodes:[h,meshNode]}],nodes,meshes:[{name:"NikoOutfit",primitives}],materials,images,textures,samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],skins,animations,bufferViews:views,accessors,buffers:[{byteLength:bytes.length}]};
 let json=JSON.stringify(data);while(json.length%4)json+=" ";const out=new Uint8Array(28+json.length+bytes.length),dv=new DataView(out.buffer);dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,out.length,true);dv.setUint32(12,json.length,true);dv.setUint32(16,0x4e4f534a,true);for(let i=0;i<json.length;i++)out[20+i]=json.charCodeAt(i);dv.setUint32(20+json.length,bytes.length,true);dv.setUint32(24+json.length,0x004e4942,true);out.set(bytes,28+json.length);
 if(vertices>100000||triangles>120000||joints.length<15||animations.length!==6)throw Error("avatar budget");
 return {out,vertices,triangles,joints:joints.length,clips:animations.map(a=>a.name),primitives:primitives.length};
}

function auditAvatar(out){
 const dv=new DataView(out.buffer,out.byteOffset,out.byteLength);
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(8,true)!==out.length)throw Error("GLB header");
 const len=dv.getUint32(12,true),j=JSON.parse(Array.from({length:Math.ceil(len/8192)},(_,i)=>String.fromCharCode(...out.subarray(20+i*8192,20+Math.min(len,(i+1)*8192)))).join("")),start=28+len;
 const stride={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
 function read(idx){const a=j.accessors[idx],v=j.bufferViews[a.bufferView],n=stride[a.type],size=a.componentType===5123?2:4,offset=(v.byteOffset||0)+(a.byteOffset||0);if(offset+a.count*n*size>v.byteOffset+v.byteLength||start+offset+a.count*n*size>out.length)throw Error("accessor bounds");const vals=[];for(let i=0;i<a.count*n;i++)vals.push(size===2?dv.getUint16(start+offset+i*2,true):dv.getFloat32(start+offset+i*4,true));if(vals.some(x=>!Number.isFinite(x)))throw Error("nonfinite accessor");return vals}
 let vertices=0,triangles=0,flipped=0,degenerate=0;
 for(const p of j.meshes[0].primitives){
  const pos=read(p.attributes.POSITION),norm=read(p.attributes.NORMAL),uv=read(p.attributes.TEXCOORD_0),joints=read(p.attributes.JOINTS_0),weights=read(p.attributes.WEIGHTS_0),ix=read(p.indices),n=pos.length/3;
  vertices+=n;triangles+=ix.length/3;
  if(norm.length!==n*3||uv.length!==n*2||joints.length!==n*4||weights.length!==n*4||ix.length%3)throw Error("attribute lengths");
  for(let i=0;i<n;i++){let w=weights.slice(i*4,i*4+4);if(Math.abs(w.reduce((a,b)=>a+b,0)-1)>1e-5||w.some(x=>x<0||x>1)||joints.slice(i*4,i*4+4).some(x=>x>=j.skins[0].joints.length))throw Error("skin weights");if(Math.abs(Math.hypot(...norm.slice(i*3,i*3+3))-1)>1e-5)throw Error("normal");if(uv.slice(i*2,i*2+2).some(x=>x<0||x>1))throw Error("UV")}
  for(let i=0;i<ix.length;i+=3){let [a,b,c]=ix.slice(i,i+3);if(Math.max(a,b,c)>=n)throw Error("index");const u=[0,1,2].map(k=>pos[b*3+k]-pos[a*3+k]),v=[0,1,2].map(k=>pos[c*3+k]-pos[a*3+k]);const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const magnitude=Math.hypot(...cross);if(magnitude<1e-14){degenerate++;continue}const dot=cross.reduce((s,x,k)=>s+x*(norm[a*3+k]+norm[b*3+k]+norm[c*3+k]),0);if(dot<=0)flipped++}
 }
 if(flipped||degenerate)throw Error("triangle quality "+JSON.stringify({flipped,degenerate}));
 let fingerTracks=0,blinkTracks=0,headTracks=0,seatTracks=0;
 for(const a of j.animations)for(const ch of a.channels){const s=a.samplers[ch.sampler],t=read(s.input),q=read(s.output),node=j.nodes[ch.target.node].name,path=ch.target.path,n=path==="rotation"?4:3;
 if(q.length!==t.length*n||t.some((x,i)=>i>0&&x<=t[i-1]))throw Error("animation timeline");
 if(path==="rotation"){for(let i=0;i<q.length;i+=4)if(Math.abs(Math.hypot(...q.slice(i,i+4))-1)>1e-5)throw Error("animation quaternion");if(node.startsWith("Finger_")||node.startsWith("Thumb_"))fingerTracks++;if(node==="Head")headTracks++}
 else if(path==="scale"){if(!node.startsWith("Eye_")||q.some(x=>x<=0||x>1.00001))throw Error("eye scale");if((a.name==="idle"||a.name==="drive")&&Math.min(...q)<.1)blinkTracks++}
 else if(path==="translation"){if(a.name!=="drive"||node!=="Hips"||q.some((x,i)=>Math.abs(x-(i%3===1?.49:0))>1e-5))throw Error("seat translation");seatTracks++}
 else throw Error("unsupported animation track");
 }
 if(fingerTracks!==120||blinkTracks!==4||headTracks!==6||seatTracks!==1)throw Error("articulation coverage");
 for(const im of j.images){const v=j.bufferViews[im.bufferView],off=start+v.byteOffset;if(dv.getUint32(off,false)!==0x89504e47||dv.getUint32(off+16,false)!==64||dv.getUint32(off+20,false)!==64)throw Error("texture PNG")}
 return {vertices,triangles,joints:j.skins[0].joints.length,clips:j.animations.length,textures:j.images.length,flipped,degenerate,fingerTracks,blinkTracks,headTracks,seatTracks};
}

const path=process.argv[2]||"../assets/avatar.glb";const a=buildAvatar();const qa=auditAvatar(a.out);if(process.argv.includes("--verify")){const existing=readFileSync(path);if(!existing.equals(Buffer.from(a.out)))throw Error("generated asset mismatch");}else{writeFileSync(path,a.out)}console.log(JSON.stringify({...qa,bytes:a.out.length,sha256:createHash("sha256").update(a.out).digest("hex")}));
