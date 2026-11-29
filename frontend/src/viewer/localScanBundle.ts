import {validHome,type HomeModel} from "./homeModel.ts";
import {validLocalMesh,type LocalMesh} from "./localMesh.ts";
import type {LocalAppearance} from "./photoMesh";
export const BUNDLE_LIMIT=48*1024*1024;
type Quality={coverage:number;complete:boolean};
export type LocalBundle={schema:"niko-rgbd-bundle-v1";unit:"m";model:HomeModel;mesh:LocalMesh;spawn:[number,number,number];quality:Quality;texture:{uv:[number,number][];faceMaterial:number[];names:string[];png:string[]}};
function pngInfo(uri:string){
 if(typeof uri!=="string"||!uri.startsWith("data:image/png;base64,")||uri.length>24*1024*1024)throw Error("Texture PNG locale invalide");
 const data=uri.slice(22);if(data.length<32||data.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw Error("Encodage PNG invalide");
 const h=Uint8Array.from(atob(data.slice(0,32)),c=>c.charCodeAt(0)),v=new DataView(h.buffer);
 if(v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452)throw Error("En-tête PNG invalide");
 const w=v.getUint32(16),height=v.getUint32(20);if(w<1||height<1||w>2048||height>2048)throw Error("Dimensions PNG hors limites");return {w,height};
}
export function validateBundle(raw:unknown):LocalBundle{
 const b=raw as LocalBundle;
 if(!b||b.schema!=="niko-rgbd-bundle-v1"||b.unit!=="m"||!b.model||!validHome(b.model)||!validLocalMesh(b.mesh,b.model)||!Array.isArray(b.spawn)||b.spawn.length!==3||!b.spawn.every(Number.isFinite)||Math.abs(b.spawn[0])>b.model.width/2+.5||Math.abs(b.spawn[2])>b.model.depth/2+.5||b.spawn[1]<-.2||b.spawn[1]>b.model.height+.5)throw Error("Géométrie locale invalide");
 const q=b.quality,t=b.texture;
 if(!q||!Number.isFinite(q.coverage)||q.coverage<0||q.coverage>1||typeof q.complete!=="boolean"||(q.complete&&q.coverage!==1)||!t||!Array.isArray(t.names)||!t.names.length||t.names.length>16||new Set(t.names).size!==t.names.length||!t.names.every(n=>typeof n==="string"&&/^camera-[0-9]+\.png$/.test(n))||!Array.isArray(t.png)||t.png.length!==t.names.length||!Array.isArray(t.uv)||t.uv.length!==b.mesh.vertices.length||!t.uv.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1))||!Array.isArray(t.faceMaterial)||t.faceMaterial.length!==b.mesh.faces.length||!t.faceMaterial.every(i=>Number.isInteger(i)&&i>=0&&i<t.names.length))throw Error("Couverture ou UV invalides");
 let pixels=0,bytes=0;for(const image of t.png){const {w,height}=pngInfo(image);pixels+=w*height;bytes+=image.length;if(pixels>24*1024*1024||bytes>BUNDLE_LIMIT)throw Error("Budget des textures dépassé");}
 return b;
}
export async function makeBundle(model:HomeModel,mesh:LocalMesh,spawn:[number,number,number],appearance:LocalAppearance,quality:Quality){
 const png:string[]=[];let total=0;for(const c of appearance.images){const blob=await new Promise<Blob>((ok,no)=>c.toBlob(b=>b?ok(b):no(Error("Encodage PNG impossible")),"image/png"));if(blob.size>16*1024*1024)throw Error("Texture trop volumineuse");
 const uri=await new Promise<string>((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result));reader.onerror=()=>no(Error("Lecture PNG impossible"));reader.readAsDataURL(blob);});
 total+=uri.length;if(total>BUNDLE_LIMIT)throw Error("Archive trop volumineuse");png.push(uri);}
 const b=validateBundle({schema:"niko-rgbd-bundle-v1",unit:"m",model,mesh,spawn,quality,texture:{uv:appearance.uv,faceMaterial:appearance.faceMaterial,names:appearance.names,png}});
 const text=JSON.stringify(b);if(new Blob([text]).size>BUNDLE_LIMIT)throw Error("Archive trop volumineuse");return text;
}
export async function restoreBundle(file:File){
 if(file.size>BUNDLE_LIMIT)throw Error("Archive limitée à 48 Mio");const b=validateBundle(JSON.parse(await file.text())),images:HTMLCanvasElement[]=[];
 for(const uri of b.texture.png){const expected=pngInfo(uri),im=new Image();im.src=uri;await im.decode();if(im.naturalWidth!==expected.w||im.naturalHeight!==expected.height)throw Error("Dimensions incohérentes");const c=document.createElement("canvas");c.width=expected.w;c.height=expected.height;const ctx=c.getContext("2d");if(!ctx)throw Error("Canvas indisponible");ctx.drawImage(im,0,0);images.push(c);}
 return {model:b.model,mesh:b.mesh,spawn:b.spawn,quality:b.quality,appearance:{uv:b.texture.uv,faceMaterial:b.texture.faceMaterial,names:b.texture.names,images}};
}
