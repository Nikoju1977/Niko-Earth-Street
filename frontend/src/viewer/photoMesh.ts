import type {LocalMesh} from "./localMesh";
import {normalizeNative} from "./nativeScan";
type V=[number,number,number];type UV=[number,number];
export type TextureLayout={uv:UV[];faceMaterial:number[];names:string[]};
export type LocalAppearance=TextureLayout&{images:HTMLCanvasElement[]};
// Only filenames explicitly provided by the user. Never resolve a remote URL or path.
export function textureFilename(s:string){const n=s.trim().replace(/\\/g,"/");if(!n||n.includes(":")||n.startsWith("/")||n.split("/").includes(".."))throw Error("Chemin de texture non autorisé");const name=n.split("/").pop()!;if(!/\.(jpe?g|png)$/i.test(name))throw Error("Texture JPEG ou PNG requise");return name;}
export function readTextureMaterials(mtl:string){const maps=new Map<string,string>();let current="";for(const line of mtl.split(/\r?\n/)){const l=line.split("#",1)[0].trim();if(l.startsWith("newmtl "))current=l.slice(7).trim();else if(l.startsWith("map_Kd ")){if(!current)throw Error("Matériau MTL absent");const raw=l.slice(7).trim();if(raw.startsWith("-"))throw Error("Options MTL non prises en charge");maps.set(current,textureFilename(raw));}}return maps;}
function index(s:string,count:number){if(!/^-?\d+$/.test(s))throw Error("Indice OBJ invalide");const n=Number(s),i=n<0?count+n:n-1;if(!n||i<0||i>=count)throw Error("Indice OBJ hors limites");return i;}
export function readTexturedObj(obj:string,mtl:string,axis:"y"|"z",scale:number){
 const maps=readTextureMaterials(mtl),positions:V[]=[],uvs:UV[]=[],vertices:V[]=[],uv:UV[]=[],faces:number[][]=[],faceMaterial:number[]=[],names:string[]=[],keys=new Map<string,number>();let current="";
 for(const line of obj.split(/\r?\n/)){const l=line.split("#",1)[0].trim();if(!l)continue;const a=l.split(/\s+/);
 if(a[0]==="v"){const p=a.slice(1,4).map(Number);if(p.length!==3||!p.every(Number.isFinite)||positions.length>=30000)throw Error("Sommets OBJ invalides ou trop nombreux");positions.push(p as V);}
 else if(a[0]==="vt"){const p=a.slice(1,3).map(Number);if(p.length!==2||!p.every(v=>Number.isFinite(v)&&Math.abs(v)<=16)||uvs.length>=180000)throw Error("Coordonnées UV invalides");uvs.push(p as UV);}
 else if(a[0]==="usemtl")current=l.slice(7).trim();
 else if(a[0]==="f"){if(a.length!==4||faces.length>=60000)throw Error("OBJ triangulé, 60 000 faces maximum");const name=maps.get(current);if(!name)throw Error("Texture MTL manquante pour "+current);let mat=names.indexOf(name);if(mat<0){if(names.length>=4)throw Error("Quatre textures maximum");mat=names.length;names.push(name);}
 const ids=a.slice(1).map(token=>{const [p,t]=token.split("/");const pi=index(p,positions.length),ti=index(t??"",uvs.length),key=pi+":"+ti;let id=keys.get(key);if(id===undefined){if(vertices.length>=30000)throw Error("30 000 sommets après séparation UV maximum");id=vertices.length;keys.set(key,id);vertices.push(positions[pi]);uv.push(uvs[ti]);}return id;});faces.push(ids);faceMaterial.push(mat);}
 }
 const r=normalizeNative({vertices,faces},axis,scale);return {...r,layout:{uv,faceMaterial,names} as TextureLayout};
}
export function validAppearance(mesh:LocalMesh,a:LocalAppearance){return !!a&&a.names.length>0&&a.names.length<=16&&a.images.length===a.names.length&&a.images.every(c=>c instanceof HTMLCanvasElement&&c.width>0&&c.height>0&&c.width<=2048&&c.height<=2048)&&a.uv.length===mesh.vertices.length&&a.uv.every(p=>p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=16))&&a.faceMaterial.length===mesh.faces.length&&a.faceMaterial.every(v=>Number.isInteger(v)&&v>=0&&v<a.images.length);}
