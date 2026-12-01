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
// PLY ASCII and binary, including COLMAP/Blender mesh metadata. Splats and point clouds remain separate.
const scalar:Record<string,[number,string]>={char:[1,"i8"],int8:[1,"i8"],uchar:[1,"u8"],uint8:[1,"u8"],short:[2,"i16"],int16:[2,"i16"],ushort:[2,"u16"],uint16:[2,"u16"],int:[4,"i32"],int32:[4,"i32"],uint:[4,"u32"],uint32:[4,"u32"],float:[4,"f32"],float32:[4,"f32"],double:[8,"f64"],float64:[8,"f64"]};
type PlyScalar={type:string;name:string};
type PlyFaceProp=PlyScalar|{count:string;index:string;name:string};
const hasScalar=(type:string)=>Object.prototype.hasOwnProperty.call(scalar,type);
const integerScalar=(type:string)=>hasScalar(type)&&!scalar[type][1].startsWith("f");
export function readPly(buffer:ArrayBuffer):Raw{
 if(buffer.byteLength>8*1024*1024)throw Error("PLY limité à 8 Mio");
 const bytes=new Uint8Array(buffer),prefix=new TextDecoder().decode(bytes.subarray(0,Math.min(65536,bytes.length)));
 const match=/^end_header\r?\n/m.exec(prefix);
 if(!match||!/^ply\r?\n/.test(prefix))throw Error("En-tête PLY invalide");
 const header=prefix.slice(0,match.index+match[0].length),offset=new TextEncoder().encode(header).length;
 let fmt="",nv=0,nf=0,element="",vertexSeen=false,faceSeen=false;
 const props:PlyScalar[]=[],faceProps:PlyFaceProp[]=[];
 for(const l of header.split(/\r?\n/)){
  const a=l.trim().split(/\s+/);
  if(a[0]==="format"){if(fmt||a.length!==3||a[2]!=="1.0")throw Error("Format PLY invalide");fmt=a[1];}
  else if(a[0]==="element"){
   element=a[1];const n=Number(a[2]);
   if(a.length!==3||!Number.isSafeInteger(n)||n<0)throw Error("Nombre PLY invalide");
   if(element==="vertex"&&!vertexSeen&&!faceSeen){vertexSeen=true;nv=n;}
   else if(element==="face"&&vertexSeen&&!faceSeen){faceSeen=true;nf=n;}
   else throw Error("Élément PLY non pris en charge");
  }else if(a[0]==="property"){
   if(element==="vertex"&&a.length===3&&hasScalar(a[1])&&props.length<64&&!props.some(p=>p.name===a[2]))props.push({type:a[1],name:a[2]});
   else if(element==="face"&&faceProps.length<16){
    const name=a[a.length-1];if(faceProps.some(p=>p.name===name))throw Error("Propriété PLY dupliquée");
    if(a.length===3&&hasScalar(a[1]))faceProps.push({type:a[1],name});
    else if(a.length===5&&a[1]==="list"&&integerScalar(a[2])&&integerScalar(a[3])&&["vertex_indices","vertex_index"].includes(name)&&!faceProps.some(p=>"count" in p))faceProps.push({count:a[2],index:a[3],name});
    else throw Error("Propriété PLY non prise en charge");
   }else throw Error("Propriété PLY non prise en charge");
  }else if(!["","ply","comment","obj_info","end_header"].includes(a[0]))throw Error("En-tête PLY non pris en charge");
 }
 if(props.some(p=>p.name==="f_dc_0"||p.name==="opacity"||p.name==="scale_0"))throw Error("Gaussian splat PLY : optimisez dans SuperSplat ; un rendu splat distinct est nécessaire");
 if(nf===0)throw Error("Nuage de points sans faces : exportez un maillage triangulé depuis COLMAP (Poisson/Delaunay) ou RTAB-Map");
 if(nv<3||nv>maxV||nf>maxF||!faceProps.some(p=>"count" in p)||props.length>32||!["x","y","z"].every(k=>props.some(p=>p.name===k)))throw Error("PLY triangulé : 60 000 sommets / 120 000 faces maximum");
 if(!["ascii","binary_little_endian","binary_big_endian"].includes(fmt))throw Error("Format PLY non pris en charge");
 const little=fmt==="binary_little_endian",vertices:V[]=[],faces:number[][]=[],colors:V[]=[];
 const hasColors=["red","green","blue"].every(k=>props.some(p=>p.name===k));
 let at=offset,token=0;const ascii=fmt==="ascii"?new TextDecoder().decode(bytes.subarray(offset)).trim().split(/\s+/):[],dv=new DataView(buffer);
 function read(type:string):number{
  let v:number;const [n,t]=scalar[type];
  if(fmt==="ascii"){if(token>=ascii.length||ascii[token]==="")throw Error("PLY tronqué");v=Number(ascii[token++]);if(integerScalar(type)){const unsigned=t.startsWith("u"),min=unsigned?0:-(2**(n*8-1)),max=unsigned?2**(n*8)-1:2**(n*8-1)-1;if(!Number.isInteger(v)||v<min||v>max)throw Error("Entier PLY invalide");}}
  else{if(at+n>bytes.length)throw Error("PLY tronqué");switch(t){case "i8":v=dv.getInt8(at);break;case "u8":v=dv.getUint8(at);break;case "i16":v=dv.getInt16(at,little);break;case "u16":v=dv.getUint16(at,little);break;case "i32":v=dv.getInt32(at,little);break;case "u32":v=dv.getUint32(at,little);break;case "f32":v=dv.getFloat32(at,little);break;default:v=dv.getFloat64(at,little);}at+=n;}
  if(!Number.isFinite(v))throw Error("Valeur PLY invalide");return v;
 }
 for(let i=0;i<nv;i++){const p:Record<string,number>=Object.create(null);for(const prop of props)p[prop.name]=read(prop.type);vertices.push([p.x,p.y,p.z]);if(hasColors){const c=[p.red,p.green,p.blue];if(c.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error("Couleur PLY invalide");colors.push(c as V);}}
 for(let i=0;i<nf;i++)for(const p of faceProps){if("count" in p){if(read(p.count)!==3)throw Error("Exportez un maillage triangulé");const ids=[read(p.index),read(p.index),read(p.index)];if(ids.some(v=>v<0||v>=nv))throw Error("Indice PLY hors limites");face(faces,ids);}else read(p.type);}
 if(fmt==="ascii"?token!==ascii.length:at!==bytes.length)throw Error("Données PLY inattendues");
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
