import type {SceneArchive,ScenePart} from "./sceneArchive";
type PackedArray={length:number;data:Blob;gzip:boolean};
type PackedPart=Omit<ScenePart,"position"|"index"|"uv"|"color">&{position:PackedArray;index:PackedArray|null;uv:PackedArray|null;color:PackedArray|null};
export type PackedArchive={format:"niko-geometry-v1";version:1;saved:number;anchor:SceneArchive["anchor"];parts:PackedPart[]};
async function pack(a:Float32Array|Uint32Array):Promise<PackedArray>{
 const raw=new Blob([new Uint8Array(a.buffer,a.byteOffset,a.byteLength).slice()]);
 if(typeof CompressionStream==="undefined"||raw.size<256)return {length:a.length,data:raw,gzip:false};
 const zipped=await new Response(raw.stream().pipeThrough(new CompressionStream("gzip"))).blob();
 return zipped.size<raw.size?{length:a.length,data:zipped,gzip:true}:{length:a.length,data:raw,gzip:false};
}
async function unpack(p:PackedArray,max:number):Promise<ArrayBuffer>{
 if(!p||!Number.isInteger(p.length)||p.length<1||p.length>max||!(p.data instanceof Blob)||typeof p.gzip!=="boolean"||p.data.size>p.length*4)throw Error("Bloc géométrique invalide");
 const size=p.length*4;if(!p.gzip){if(p.data.size!==size)throw Error("Bloc tronqué");return p.data.arrayBuffer();}
 if(typeof DecompressionStream==="undefined")throw Error("Décompression non disponible");
 const reader=p.data.stream().pipeThrough(new DecompressionStream("gzip")).getReader(),out=new Uint8Array(size);let offset=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>size)throw Error("Bloc décompressé trop grand");out.set(value,offset);offset+=value.length;}if(offset!==size)throw Error("Bloc décompressé incomplet");return out.buffer;}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export async function packArchive(a:SceneArchive):Promise<PackedArchive>{
 const parts:PackedPart[]=[];for(const p of a.parts){parts.push({...p,position:await pack(p.position),index:p.index?await pack(p.index):null,uv:p.uv?await pack(p.uv):null,color:p.color?await pack(p.color):null});}
 return {format:"niko-geometry-v1",version:1,saved:a.saved,anchor:a.anchor,parts};
}
export function packedBytes(a:PackedArchive){return a.parts.reduce((n,p)=>n+p.position.data.size+(p.index?.data.size??0)+(p.uv?.data.size??0)+(p.color?.data.size??0)+p.materials.reduce((s,m)=>s+(m.photo?.size??0),0),0);}
export async function unpackArchive(raw:unknown):Promise<unknown>{
 const a=raw as PackedArchive;if(!a||a.format!=="niko-geometry-v1")return raw;
 if(a.version!==1||!Array.isArray(a.parts)||a.parts.length<1||a.parts.length>64)throw Error("Archive compressée invalide");
 let bytes=0;const parts:ScenePart[]=[];
 for(const p of a.parts){
  for(const block of [p.position,p.index,p.uv,p.color])if(block){if(!Number.isInteger(block.length)||block.length<1||block.length>1080000)throw Error("Taille de bloc invalide");bytes+=block.length*4;}
  if(bytes>96*1024*1024)throw Error("Budget de décompression dépassé");
  const position=new Float32Array(await unpack(p.position,1080000)),index=p.index?new Uint32Array(await unpack(p.index,360000)):null,uv=p.uv?new Float32Array(await unpack(p.uv,720000)):null,color=p.color?new Float32Array(await unpack(p.color,1080000)):null;
  parts.push({...p,position,index,uv,color});
 }
 return {version:1,saved:a.saved,anchor:a.anchor,parts};
}
