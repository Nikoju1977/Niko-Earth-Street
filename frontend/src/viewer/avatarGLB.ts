/** Preflight self-contained GLB files before allocating GPU resources. */
export const AVATAR_MAX_BYTES=16*1024*1024;
type Entry={byteLength?:number;uri?:unknown;count?:number;mode?:number;indices?:number;attributes?:Record<string,number>;primitives?:Entry[]};
type Header={asset?:{version?:string};buffers?:Entry[];images?:Entry[];accessors?:Entry[];meshes?:Entry[];skins?:unknown[];nodes?:unknown[];animations?:unknown[];extensionsRequired?:string[]};
export function inspectAvatarGLB(bytes:ArrayBuffer,mobile:boolean){
 if(bytes.byteLength<20||bytes.byteLength>AVATAR_MAX_BYTES)throw Error("GLB limité à 16 Mio");
 const v=new DataView(bytes);
 if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==bytes.byteLength||v.getUint32(16,true)!==0x4e4f534a)throw Error("GLB 2.0 invalide");
 const n=v.getUint32(12,true);
 if(n<2||n>2*1024*1024||20+n>bytes.byteLength)throw Error("En-tête GLB invalide");
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n))) as Header;
 if(doc.asset?.version!=="2.0"||!doc.skins?.length||!doc.animations?.length||!doc.meshes?.length)throw Error("Avatar GLB avec squelette et animations requis");
 const supported=new Set(["EXT_meshopt_compression","KHR_mesh_quantization","KHR_texture_basisu"]);
 if(doc.extensionsRequired?.some(e=>!supported.has(e)))throw Error("Extension GLB non prise en charge : "+doc.extensionsRequired.filter(e=>!supported.has(e)).join(", "));
 if((doc.buffers??[]).some(b=>b.uri!==undefined)||(doc.images??[]).some(b=>b.uri!==undefined))throw Error("Textures et buffers intégrés uniquement");
 const total=(doc.buffers??[]).reduce((sum,b)=>{if(!Number.isSafeInteger(b.byteLength)||b.byteLength!<0)throw Error("Buffer GLB invalide");return sum+b.byteLength!;},0);
 if(total>64*1024*1024)throw Error("Buffers GLB décompressés trop volumineux");
 if((doc.nodes?.length??0)>350||(doc.images?.length??0)>12||(doc.animations?.length??0)>30)throw Error("Avatar trop complexe");
 let triangles=0;
 for(const mesh of doc.meshes)for(const p of mesh.primitives??[]){
  if(p.mode!==undefined&&p.mode!==4)throw Error("Triangles requis");
  const index=p.indices??p.attributes?.POSITION;
  const count=index===undefined?undefined:doc.accessors?.[index]?.count;
  if(count===undefined||!Number.isSafeInteger(count)||count<=0||count%3!==0)throw Error("Géométrie GLB invalide");
  triangles+=count/3;
 }
 if(triangles<1||triangles>(mobile?50000:150000))throw Error("Avatar trop dense pour cet appareil");
 for(const a of doc.accessors??[])if(!Number.isSafeInteger(a.count)||a.count!<0||a.count!>1000000)throw Error("Buffer d’animation trop dense");
 return {triangles};
}
