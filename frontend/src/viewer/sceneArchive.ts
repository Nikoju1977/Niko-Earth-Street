export type SceneMaterial={color:number;vertexColors:boolean;photo:Blob|null;basic:boolean};
export type ScenePart={position:Float32Array;index:Uint32Array|null;uv:Float32Array|null;color:Float32Array|null;groups:{start:number;count:number;materialIndex:number}[];materials:SceneMaterial[]};
export type SceneArchive={version:1;saved:number;anchor:{lat:number;lon:number;yaw:number;offsetX:number;offsetZ:number;floorOffset?:number;accuracy?:number};parts:ScenePart[]};
export function validateArchive(raw:unknown):SceneArchive{
 const a=raw as SceneArchive;
 if(!a||a.version!==1||!Number.isFinite(a.saved)||!a.anchor||!Array.isArray(a.parts)||!a.parts.length||a.parts.length>64)throw Error("Archive de décor invalide");
 const g=a.anchor;if(![g.lat,g.lon,g.yaw,g.offsetX,g.offsetZ].every(Number.isFinite)||Math.abs(g.lat)>85||Math.abs(g.lon)>180||Math.abs(g.yaw)>Math.PI*4||Math.hypot(g.offsetX,g.offsetZ)>100||(g.floorOffset!==undefined&&(!Number.isFinite(g.floorOffset)||Math.abs(g.floorOffset)>30))||(g.accuracy!==undefined&&(!Number.isFinite(g.accuracy)||g.accuracy<0||g.accuracy>5)))throw Error("Ancrage invalide");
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
const DB="niko-private-reconstruction",STORE="scenes",KEY="latest";
async function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore(STORE);};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error??Error("Stockage indisponible"));r.onblocked=()=>reject(Error("Stockage bloqué par un autre onglet"));});}
async function transaction<T>(mode:IDBTransactionMode,run:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const db=await openDb();try{return await new Promise<T>((resolve,reject)=>{const tx=db.transaction(STORE,mode),r=run(tx.objectStore(STORE));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error??Error("Stockage impossible"));tx.onabort=()=>reject(tx.error??Error("Stockage annulé"));});}finally{db.close();}
}
export async function saveScene(a:SceneArchive){validateArchive(a);await transaction("readwrite",s=>s.put(a,KEY));}
export async function loadScene(){const a=await transaction("readonly",s=>s.get(KEY));return a===undefined?null:validateArchive(a);}
export async function deleteScene(){await transaction("readwrite",s=>s.delete(KEY));}
