export function demoGlb(){
 const positions=[];
 const tri=(a,b,c)=>positions.push(...a,...b,...c);
 const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 const a=[-1,0,-1],b=[1,0,-1],c=[1,0,1],d=[-1,0,1],e=[-1,1.5,-1],f=[1,1.5,-1],g=[1,1.5,1],h=[-1,1.5,1],i=[0,2.4,-1],j=[0,2.4,1];
 quad(a,b,c,d);quad(a,e,f,b);quad(b,f,g,c);quad(c,g,h,d);quad(d,h,e,a);
 const walls=positions.length/3;
 tri(e,i,f);tri(h,g,j);quad(e,h,j,i);quad(f,i,j,g);
 const raw=new ArrayBuffer(positions.length*4),dv=new DataView(raw);positions.forEach((v,k)=>dv.setFloat32(k*4,v,true));
 const doc={asset:{version:"2.0",generator:"NIKO Reality"},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},material:0},{attributes:{POSITION:1},material:1}]}],materials:[{doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[0.78,0.68,0.51,1],metallicFactor:0,roughnessFactor:0.9}},{doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[0.28,0.08,0.045,1],metallicFactor:0,roughnessFactor:0.85}}],accessors:[{bufferView:0,componentType:5126,count:walls,type:"VEC3",min:[-1,0,-1],max:[1,1.5,1]},{bufferView:1,componentType:5126,count:positions.length/3-walls,type:"VEC3",min:[-1,1.5,-1],max:[1,2.4,1]}],bufferViews:[{buffer:0,byteOffset:0,byteLength:walls*12,target:34962},{buffer:0,byteOffset:walls*12,byteLength:raw.byteLength-walls*12,target:34962}],buffers:[{byteLength:raw.byteLength}]};
 const json=Uint8Array.from(JSON.stringify(doc),c=>c.charCodeAt(0)),n=(json.length+3)&~3,total=28+n+raw.byteLength,out=new ArrayBuffer(total),view=new DataView(out),u=new Uint8Array(out);
 [0x46546c67,2,total,n,0x4e4f534a].forEach((v,k)=>view.setUint32(k*4,v,true));u.fill(32,20,20+n);u.set(json,20);view.setUint32(20+n,raw.byteLength,true);view.setUint32(24+n,0x004e4942,true);u.set(new Uint8Array(raw),28+n);return out;
}

export function validateGlb(bytes){
 if(bytes.byteLength<28||bytes.byteLength>16*1024*1024)throw Error("GLB : taille maximale 16 Mo.");
 const v=new DataView(bytes),n=v.getUint32(12,true);
 if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==bytes.byteLength||n<2||n%4||n>2*1024*1024||n>bytes.byteLength-28||v.getUint32(16,true)!==0x4e4f534a)throw Error("GLB 2.0 invalide.");
 const j=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(new Uint8Array(bytes,20,n)));
 const bin=v.getUint32(20+n,true);
 if(v.getUint32(24+n,true)!==0x004e4942||bin%4||28+n+bin!==bytes.byteLength||j?.asset?.version!=="2.0")throw Error("Buffer GLB invalide.");
 if(j.buffers?.length!==1||!Number.isSafeInteger(j.buffers[0].byteLength)||j.buffers[0].byteLength<0||j.buffers[0].byteLength>bin||bin-j.buffers[0].byteLength>3)throw Error("Buffer GLB invalide.");
 if([...j.buffers,...(j.images??[])].some(x=>x.uri!==undefined))throw Error("Textures et buffers intégrés uniquement.");
 if((j.extensionsUsed??[]).some(x=>["KHR_draco_mesh_compression","EXT_meshopt_compression","KHR_texture_basisu","EXT_mesh_gpu_instancing"].includes(x)))throw Error("Exporter sans Draco, Meshopt, KTX2 ni instanciation.");
 if((j.nodes??[]).length>300||(j.images??[]).length>8||(j.accessors??[]).length>500||(j.bufferViews??[]).length>500)throw Error("Modèle trop complexe.");
 let counts=0;for(const a of j.accessors??[]){if(!Number.isSafeInteger(a.count)||a.count<1||a.count>300000)throw Error("Accesseur invalide.");counts+=a.count;}if(counts>1600000)throw Error("Géométrie trop dense.");
 let triangles=0,meshes=0;
 for(const node of j.nodes??[]){if(node.mesh===undefined)continue;const mesh=j.meshes?.[node.mesh];if(!mesh)throw Error("Maillage invalide.");for(const p of mesh.primitives??[]){if(p.mode!==undefined&&p.mode!==4)throw Error("Triangles requis.");const count=j.accessors?.[p.indices??p.attributes?.POSITION]?.count;if(!Number.isSafeInteger(count)||count<=0||count%3)throw Error("Triangles invalides.");triangles+=count/3;meshes++;}}
 if(!triangles||triangles>100000||meshes>150)throw Error("Maximum : 100 000 triangles et 150 maillages.");
 return {triangles};
}
