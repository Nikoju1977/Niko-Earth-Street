import {makeOrigin,worldToLonLat,lonLatToWorld} from "./geo.ts";
export const STADIUM_ORIGIN=makeOrigin(52.5147,13.2395);
export const STADIUM_MODEL_MAX=64*1024*1024;
export function stadiumStep(x:number,z:number,yaw:number,forward:number,side:number,sprint:boolean,dt:number){
 const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
 if(![x,z].every(Number.isFinite))return{x:0,z:16};
 if(![yaw,forward,side].every(Number.isFinite))return{x:clamp(x,-39,39),z:clamp(z,-25,27)};
 forward=clamp(forward,-1,1);side=clamp(side,-1,1);
 const t=clamp(Number.isFinite(dt)?dt:0,0,.05),length=Math.max(1,Math.hypot(forward,side)),speed=sprint?5:2.2;
 return {x:clamp(x+(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed*t/length,-39,39),z:clamp(z+(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed*t/length,-25,27)};
}
export function stadiumPosition(x:number,z:number){return worldToLonLat(STADIUM_ORIGIN,x,z);}
export function inStadium(lat:number,lon:number){if(![lat,lon].every(Number.isFinite))return false;const p=lonLatToWorld(STADIUM_ORIGIN,lat,lon);return Math.abs(p.x)<=40&&p.z>=-26&&p.z<=28;}
export function inspectStadiumGLB(bytes:ArrayBuffer){
 if(bytes.byteLength<20||bytes.byteLength>STADIUM_MODEL_MAX)throw Error("GLB de 64 Mio maximum requis");
 const d=new DataView(bytes);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==bytes.byteLength)throw Error("GLB 2.0 invalide");
 const n=d.getUint32(12,true);if(n<2||n>bytes.byteLength-20||d.getUint32(16,true)!==0x4e4f534a)throw Error("En-tête GLB invalide");
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
 for(const a of [...(j.buffers??[]),...(j.images??[])])if(a.uri!==undefined)throw Error("GLB autonome requis : ressources externes refusées");
 let triangles=0;for(const m of j.meshes??[])for(const p of m.primitives??[]){const c=j.accessors?.[p.indices??p.attributes?.POSITION]?.count;if(!Number.isSafeInteger(c)||c<0)throw Error("Maillage invalide");triangles+=c/3;}
 if(triangles>1200000)throw Error("Optimisez le modèle à moins de 1,2 million de triangles");
 return {triangles:Math.round(triangles)};
}
