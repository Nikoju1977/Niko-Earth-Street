import type {VerticalAnchor} from "./realityGeoref";
import {packArchive,unpackArchive,packedBytes} from "./sceneCodec.ts";
export type SceneMaterial={color:number;vertexColors:boolean;photo:Blob|null;basic:boolean};
export type ScenePart={position:Float32Array;index:Uint32Array|null;uv:Float32Array|null;color:Float32Array|null;groups:{start:number;count:number;materialIndex:number}[];materials:SceneMaterial[]};
export type SceneArchive={version:1;saved:number;anchor:{lat:number;lon:number;yaw:number;offsetX:number;offsetZ:number;floorOffset?:number;accuracy?:number}&VerticalAnchor;parts:ScenePart[]};
export function validateArchive(raw:unknown):SceneArchive{
 const a=raw as SceneArchive;
 if(!a||a.version!==1||!Number.isFinite(a.saved)||!a.anchor||!Array.isArray(a.parts)||!a.parts.length||a.parts.length>64)throw Error("Archive de décor invalide");
 const g=a.anchor;if(![g.lat,g.lon,g.yaw,g.offsetX,g.offsetZ].every(Number.isFinite)||Math.abs(g.lat)>85||Math.abs(g.lon)>180||Math.abs(g.yaw)>Math.PI*4||Math.hypot(g.offsetX,g.offsetZ)>100||(g.floorOffset!==undefined&&(!Number.isFinite(g.floorOffset)||Math.abs(g.floorOffset)>30))||(g.accuracy!==undefined&&(!Number.isFinite(g.accuracy)||g.accuracy<0||g.accuracy>5)))throw Error("Ancrage invalide");
 if(g.groundEllipsoid!==undefined&&(!Number.isFinite(g.groundEllipsoid)||Math.abs(g.groundEllipsoid)>12000))throw Error("Altitude ellipsoïdale invalide");
 if(g.verticalAccuracy!==undefined&&(!Number.isFinite(g.verticalAccuracy)||g.verticalAccuracy<0))throw Error("Incertitude verticale invalide");
 if(g.datumOffset!==undefined&&(!Number.isFinite(g.datumOffset)||Math.abs(g.datumOffset)>200))throw Error("Référentiel vertical invalide");
 if(g.mapGroundAltitude!==undefined&&(!Number.isFinite(g.mapGroundAltitude)||g.groundEllipsoid===undefined||g.datumOffset===undefined||g.verticalAccuracy===undefined||g.verticalAccuracy>5||Math.abs(g.mapGroundAltitude-(g.groundEllipsoid-g.datumOffset))>.001))throw Error("Altitude cartographique incohérente");
 let triangles=0,bytes=0,photos=0;
 for(const p of a.parts){
  if(!p||!(p.position instanceof Float32Array)||p.position.length%3||p.position.length<9||p.position.length>1080000||!p.position.every(v=>Number.isFinite(v)&&Math.abs(v)<=150))throw Error("Sommets invalides");
  const n=p.position.length/3,ix=p.index;
  if(ix!==null&&(!(ix instanceof Uint32Array)||ix.length>360000||!ix.every(i=>i<n)))throw Error("Indices invalides");
  const count=ix?.length??n;if(count%3||count<3)throw Error("Triangles invalides");triangles+=count/3;
  for(const [array,size] of [[p.uv,2],[p.color,3]] as const)if(array!==null&&(!(array instanceof Float32Array)||array.length!==n*size||!array.every(v=>Number.isFinite(v)&&Math.abs(v)<=100)))throw Error("Attributs invalides");
  bytes+=p.position.byteLength+(ix?.byteLength??0)+(p.uv?.byteLength??0)+(p.color?.byteLength??0);
  if(!Array.isArray(p.materials)||!p.materials.length||p.materials.length>16||!Array.isArray(p.groups)||p.groups.length>16)throw Error("Matériaux invalides");
  for(const m of p.materials){if(!m||!Number.isInteger(m.color)||m.color<0||m.color>0xffffff||typeof m.vertexColors!=="boolean"||typeof m.basic!=="boolean"||(m.vertexColors&&!p.color))throw Error("Matériau invalide");if(m.photo!==null){if(!(m.photo instanceof Blob)||m.photo.type!=="image/png"||m.photo.size>16*1024*1024||!p.uv)throw Error("Texture invalide");bytes+=m.photo.size;photos++;}}
  let end=0;for(const q of p.groups){if(!q||![q.start,q.count,q.materialIndex].every(Number.isInteger)||q.start!==end||q.count<3||q.count%3||q.materialIndex<0||q.materialIndex>=p.materials.length)throw Error("Groupes invalides");end+=q.count;}
  if(p.groups.length?end!==count:p.materials.length!==1)throw Error("Couverture de matériaux invalide");
 }
 if(triangles>120000||bytes>96*1024*1024||photos>24)throw Error("Budget de sauvegarde dépassé (120 000 triangles, 96 Mio, 24 textures)");
 return a;
}
export type SectorBounds={minX:number;maxX:number;minZ:number;maxZ:number};
export type SectorInfo={id:string;saved:number;anchor:SceneArchive["anchor"];triangles:number;bytes:number;storedBytes?:number;bounds?:SectorBounds;photos?:number};
const DB="niko-private-reconstruction",STORE="scenes",CATALOG="sectors",KEY="latest";
const MAX_SECTORS=64,MAX_BYTES=512*1024*1024;
export function sectorInfo(a:SceneArchive,id:string):SectorInfo{
 validateArchive(a);let triangles=0,bytes=0;for(const p of a.parts){triangles+=(p.index?.length??p.position.length/3)/3;bytes+=p.position.byteLength+(p.index?.byteLength??0)+(p.uv?.byteLength??0)+(p.color?.byteLength??0)+p.materials.reduce((n,m)=>n+(m.photo?.size??0),0);}
 const g=a.anchor,cs=Math.cos(g.yaw),sn=Math.sin(g.yaw);
 const bounds:SectorBounds={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};let photos=0;
 for(const p of a.parts){for(let i=0;i<p.position.length;i+=3){const x=cs*p.position[i]+sn*p.position[i+2]+g.offsetX,z=-sn*p.position[i]+cs*p.position[i+2]+g.offsetZ;bounds.minX=Math.min(bounds.minX,x);bounds.maxX=Math.max(bounds.maxX,x);bounds.minZ=Math.min(bounds.minZ,z);bounds.maxZ=Math.max(bounds.maxZ,z);}photos+=p.materials.filter(m=>m.photo!==null).length;}
 return {id,saved:a.saved,anchor:{...a.anchor},triangles,bytes,bounds,photos};
}
export function nearestSector(sectors:SectorInfo[],lat:number,lon:number,radius=120){
 if(![lat,lon,radius].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(lon)>180||radius<=0)return null;
 let best:SectorInfo|null=null,distance=radius;
 for(const s of sectors){if(s.anchor.accuracy===undefined)continue;const dy=(s.anchor.lat-lat)*111195,dx=(((s.anchor.lon-lon+540)%360)-180)*111195*Math.cos((lat+s.anchor.lat)*Math.PI/360),d=Math.hypot(dx,dy);if(d<distance){distance=d;best=s;}}
 return best?{sector:best,distance}:null;
}
/** Neighbor display is deliberately conservative: uncertain or touching footprints are not co-rendered. */
export function selectNearbySectors(sectors:SectorInfo[],lat:number,lon:number,radius=120){
 const available=sectors.flatMap(s=>{const nearest=nearestSector([s],lat,lon,radius);return nearest?[nearest]:[];}).sort((a,b)=>a.distance-b.distance||b.sector.saved-a.sector.saved||a.sector.id.localeCompare(b.sector.id));
 const chosen:SectorInfo[]=[];let triangles=0,bytes=0,photos=0;
 const footprint=(s:SectorInfo)=>{
  const b=s.bounds,a=s.anchor;if(!b||a.accuracy===undefined||![b.minX,b.maxX,b.minZ,b.maxZ,a.accuracy].every(Number.isFinite)||b.minX>b.maxX||b.minZ>b.maxZ)return null;
  const x=(((a.lon-lon+540)%360)-180)*111195*Math.cos(lat*Math.PI/180),z=(lat-a.lat)*111195,pad=a.accuracy+1;
  return {minX:x+b.minX-pad,maxX:x+b.maxX+pad,minZ:z+b.minZ-pad,maxZ:z+b.maxZ+pad};
 };
 for(const {sector:s} of available){
  if(chosen.length>=2)break;
  const n=s.photos??24;if(triangles+s.triangles>120000||bytes+s.bytes>96*1024*1024||photos+n>24)continue;
  const box=footprint(s);
  if(chosen.some(other=>{const b=footprint(other);return !box||!b||!(box.maxX<b.minX||b.maxX<box.minX||box.maxZ<b.minZ||b.maxZ<box.minZ);}))continue;
  chosen.push(s);triangles+=s.triangles;bytes+=s.bytes;photos+=n;
 }
 return chosen;
}
async function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,2);r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE);if(!db.objectStoreNames.contains(CATALOG))db.createObjectStore(CATALOG);};r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result);};r.onerror=()=>reject(r.error??Error("Stockage indisponible"));r.onblocked=()=>reject(Error("Stockage bloqué par un autre onglet"));});}
async function transaction<T>(mode:IDBTransactionMode,run:(s:IDBObjectStore)=>IDBRequest<T>,store=STORE):Promise<T>{
 const db=await openDb();try{return await new Promise<T>((resolve,reject)=>{const tx=db.transaction(store,mode),r=run(tx.objectStore(store));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error??Error("Stockage impossible"));tx.onabort=()=>reject(tx.error??Error("Stockage annulé"));});}finally{db.close();}
}
export async function listSectors():Promise<SectorInfo[]>{return transaction("readonly",s=>s.getAll(),CATALOG);}
export async function saveSector(a:SceneArchive,id:string=crypto.randomUUID()){
 const meta=sectorInfo(a,id);if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))throw Error("Identifiant invalide");
 const packed=await packArchive(a);meta.storedBytes=packedBytes(packed);
 const db=await openDb();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction([STORE,CATALOG],"readwrite"),cat=tx.objectStore(CATALOG),req=cat.getAll();let failure:Error|null=null;
 req.onsuccess=()=>{const others=(req.result as SectorInfo[]).filter(s=>s.id!==id);if(others.length>=MAX_SECTORS||others.reduce((sum,s)=>sum+(s.storedBytes??s.bytes),0)+(meta.storedBytes??meta.bytes)>MAX_BYTES){failure=Error("Bibliothèque pleine : supprimez un secteur avant d’enregistrer.");tx.abort();return;}tx.objectStore(STORE).put(packed,"sector:"+id);cat.put(meta,id);};
 tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error??Error("Sauvegarde impossible"));tx.onabort=()=>reject(failure??tx.error??Error("Sauvegarde annulée"));});}finally{db.close();}
 return meta;
}
export async function loadSector(id:string){const a=await transaction("readonly",s=>s.get("sector:"+id));return a===undefined?null:validateArchive(await unpackArchive(a));}
export async function deleteSector(id:string){const db=await openDb();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction([STORE,CATALOG],"readwrite");tx.objectStore(STORE).delete("sector:"+id);tx.objectStore(CATALOG).delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error??Error("Suppression impossible"));tx.onabort=()=>reject(tx.error??Error("Suppression annulée"));});}finally{db.close();}}
// Preserve the v1 archive and allow an explicit migration rather than duplicating it silently.
export async function saveScene(a:SceneArchive){validateArchive(a);await transaction("readwrite",s=>s.put(a,KEY));}
export async function loadScene(){const a=await transaction("readonly",s=>s.get(KEY));return a===undefined?null:validateArchive(a);}
export async function deleteScene(){await transaction("readwrite",s=>s.delete(KEY));}
