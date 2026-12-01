// Local import of measured OBJ and PLY meshes; no external file or texture resolution.
import type {LocalMesh} from "./localMesh";
import type {HomeModel} from "./homeModel";
type V=[number,number,number];
export type NativeScan={model:HomeModel;mesh:LocalMesh;spawn:V};
const finite=(v:number[])=>v.every(Number.isFinite);
// Match the existing validated dense mesh budget; indices stay below 65536.
export const NATIVE_MAX_VERTICES=60000,NATIVE_MAX_TRIANGLES=120000;
const maxV=NATIVE_MAX_VERTICES,maxF=NATIVE_MAX_TRIANGLES;
type Raw={vertices:V[];faces:number[][];colors?:V[]};
function face(out:number[][],ids:number[]){if(ids.length!==3)throw Error("Exportez un maillage triangulé");if(out.length>=maxF)throw Error("Limite : 120 000 triangles");if(!ids.every(Number.isInteger)||new Set(ids).size!==3)throw Error("Face invalide");out.push(ids);}
export function readObj(text:string):Raw{
 const vertices:V[]=[],faces:number[][]=[],colors:V[]=[];let allColors=true;
 for(const line of text.split(/\r?\n/)){const a=line.split("#",1)[0].trim().split(/\s+/);if(a[0]==="v"){if(vertices.length>=maxV||a.length<4)throw Error("Limite : 60 000 sommets");const p=a.slice(1,4).map(Number) as V;if(!finite(p))throw Error("Sommet invalide");vertices.push(p);const c=a.length===7?a.slice(4,7).map(Number):[];if(c.length===3&&finite(c)&&c.every(v=>v>=0&&v<=1))colors.push(c.map(v=>Math.round(v*255)) as V);else allColors=false;}
 else if(a[0]==="f"){const ids=a.slice(1).map(v=>{const t=v.split("/")[0];if(!/^-?\d+$/.test(t))throw Error("Indice OBJ invalide");const n=Number(t);if(n===0)throw Error("Indice OBJ nul");return n<0?vertices.length+n:n-1;});face(faces,ids);}}
 return {vertices,faces,...(allColors&&colors.length===vertices.length?{colors}:{})};
}
// PLY ASCII and binary little endian, common scalar vertex properties and face vertex_indices only.
const scalar:Record<string,[number,string]>={char:[1,"i8"],int8:[1,"i8"],uchar:[1,"u8"],uint8:[1,"u8"],short:[2,"i16"],int16:[2,"i16"],ushort:[2,"u16"],uint16:[2,"u16"],int:[4,"i32"],int32:[4,"i32"],uint:[4,"u32"],uint32:[4,"u32"],float:[4,"f32"],float32:[4,"f32"],double:[8,"f64"],float64:[8,"f64"]};
export function readPly(buffer:ArrayBuffer):Raw{
 const bytes=new Uint8Array(buffer),prefix=new TextDecoder().decode(bytes.subarray(0,Math.min(65536,bytes.length)));const match=/^end_header\r?\n/m.exec(prefix);if(!match||!prefix.startsWith("ply\n")&&!prefix.startsWith("ply\r\n"))throw Error("En-tête PLY invalide");
 const header=prefix.slice(0,match.index+match[0].length);const offset=new TextEncoder().encode(header).length;let fmt="",nv=0,nf=0,element="";const props:{type:string;name:string}[]=[];let list:{count:string;index:string}|null=null;
 for(const l of header.split(/\r?\n/)){const a=l.trim().split(/\s+/);if(a[0]==="format")fmt=a[1];if(a[0]==="element"){element=a[1];const n=Number(a[2]);if(!Number.isInteger(n)||n<0)throw Error("Nombre PLY invalide");if(element==="vertex")nv=n;else if(element==="face")nf=n;else throw Error("Élément PLY non pris en charge");}if(a[0]==="property"){if(element==="vertex"&&a.length===3&&scalar[a[1]])props.push({type:a[1],name:a[2]});else if(element==="face"&&a[1]==="list"&&scalar[a[2]]&&scalar[a[3]]&&["vertex_indices","vertex_index"].includes(a[4])&&!list)list={count:a[2],index:a[3]};else throw Error("Propriété PLY non prise en charge");}}
 if(props.some(p=>p.name==="f_dc_0"||p.name==="opacity"||p.name==="scale_0"))throw Error("Gaussian splat PLY : format de rendu distinct, pas un maillage de collision");
 if(nf===0)throw Error("Nuage de points sans faces : exportez un maillage triangulé depuis RTAB-Map");
 if(nv<3||nv>maxV||nf>maxF||!list||props.length>32||!["x","y","z"].every(k=>props.some(p=>p.name===k)))throw Error("PLY triangulé : 60 000 sommets / 120 000 faces maximum");
 if(fmt!=="ascii"&&fmt!=="binary_little_endian")throw Error("Format PLY non pris en charge");
 const vertices:V[]=[],faces:number[][]=[],colors:V[]=[];const hasColors=["red","green","blue"].every(k=>props.some(p=>p.name===k));let at=offset,token=0;const ascii=fmt==="ascii"?new TextDecoder().decode(bytes.subarray(offset)).trim().split(/\s+/):[];const dv=new DataView(buffer);
 function read(type:string):number{let v:number;if(fmt==="ascii"){if(token>=ascii.length)throw Error("PLY tronqué");v=Number(ascii[token++]);}else{const [n,t]=scalar[type];if(at+n>bytes.length)throw Error("PLY tronqué");switch(t){case "i8":v=dv.getInt8(at);break;case "u8":v=dv.getUint8(at);break;case "i16":v=dv.getInt16(at,true);break;case "u16":v=dv.getUint16(at,true);break;case "i32":v=dv.getInt32(at,true);break;case "u32":v=dv.getUint32(at,true);break;case "f32":v=dv.getFloat32(at,true);break;default:v=dv.getFloat64(at,true);}at+=n;}if(!Number.isFinite(v))throw Error("Valeur PLY invalide");return v;}
 for(let i=0;i<nv;i++){const p:Record<string,number>={};for(const prop of props)p[prop.name]=read(prop.type);vertices.push([p.x,p.y,p.z]);if(hasColors){const c=[p.red,p.green,p.blue];if(c.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error("Couleur PLY invalide");colors.push(c as V);}}
 for(let i=0;i<nf;i++){if(read(list.count)!==3)throw Error("Exportez un maillage triangulé");face(faces,[read(list.index),read(list.index),read(list.index)]);}
 return {vertices,faces,...(hasColors?{colors}:{})};
}
export function normalizeNative(raw:Raw,axis:"y"|"z",scale:number):NativeScan{
 if(!Number.isFinite(scale)||scale<=0||scale>100||raw.vertices.length<3||raw.vertices.length>maxV||!raw.faces.length||raw.faces.length>maxF||!raw.vertices.every(p=>finite(p))||raw.faces.some(f=>f.length!==3||!f.every(i=>Number.isInteger(i)&&i>=0&&i<raw.vertices.length)||new Set(f).size!==3))throw Error("Maillage invalide");
 const v=raw.vertices.map(([x,y,z]):V=>axis==="z"?[x*scale,z*scale,-y*scale]:[x*scale,y*scale,z*scale]);
 let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const p of v)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}const width=Math.max(2,Math.ceil((hi[0]-lo[0]+.6)*100)/100),depth=Math.max(2,Math.ceil((hi[2]-lo[2]+.6)*100)/100),height=Math.max(2.2,Math.ceil((hi[1]-lo[1])*100)/100);if(width>30||depth>30||height>6)throw Error("Découpez le relevé : 30 × 30 × 6 m maximum");
 const vertices=v.map(([x,y,z])=>[x-(lo[0]+hi[0])/2,y-lo[1],z-(lo[2]+hi[2])/2].map(q=>Math.round(q*1000)/1000));
 const mesh:LocalMesh={vertices,faces:raw.faces,...(raw.colors?{colors:raw.colors}:{})};
 return {model:{width,depth,height,points:[]},mesh,spawn:[0,1.65,0]};
}
