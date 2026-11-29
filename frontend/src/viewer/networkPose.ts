// Shared, transport-independent validation and interpolation for remote positions.
export type RemotePose={id:string;nick:string;lat:number;lon:number;heading:number;mode:"walk"|"car"|"fly"};
export type RemoteChat={id:number;sender:string;nick:string;body:string};
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
const text=(v:unknown,max:number):v is string=>typeof v==="string"&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
export function remotePlayers(value:unknown,ownId:string,blocked:ReadonlySet<string>=new Set()):RemotePose[]{
 if(!Array.isArray(value))return [];
 const result:RemotePose[]=[],seen=new Set<string>();
 for(const v of value.slice(0,64)){
  if(!v||typeof v!=="object")continue;
  const {id,nick,lat,lon,heading,mode}=v as Record<string,unknown>;
  if(!text(id,128)||id===ownId||blocked.has(id)||seen.has(id)||!text(nick,24)||!finite(lat)||Math.abs(lat)>85||!finite(lon)||Math.abs(lon)>180||!finite(heading)||Math.abs(heading)>3600||!(mode==="walk"||mode==="car"||mode==="fly"))continue;
  result.push({id,nick,lat,lon,heading:((heading%360)+360)%360,mode});seen.add(id);if(result.length===7)break;
 }
 return result;
}
export function remoteMessages(value:unknown,blocked:ReadonlySet<string>=new Set()):RemoteChat[]{
 if(!Array.isArray(value))return [];const seen=new Set<number>(),out:RemoteChat[]=[];
 for(const v of value.slice(-100)){if(!v||typeof v!=="object")continue;const {id,sender,nick,body}=v as Record<string,unknown>;
 if(!finite(id)||!Number.isSafeInteger(id)||id<0||seen.has(id)||!text(sender,128)||blocked.has(sender)||!text(nick,24)||typeof body!=="string"||!body.trim()||body.length>300)continue;
 seen.add(id);out.push({id,sender,nick,body});}return out;
}
export function interpolationFactor(dt:number,rate=4){return Number.isFinite(dt)&&Number.isFinite(rate)?1-Math.exp(-Math.max(0,Math.min(.1,dt))*Math.max(0,Math.min(20,rate))):0;}
export function interpolateHeading(from:number,to:number,dt:number){if(!finite(from)||!finite(to))return finite(to)?to:0;const delta=((to-from+540)%360+360)%360-180;return ((from+delta*interpolationFactor(dt,7))%360+360)%360;}
export function interpolatePosition(x:number,z:number,tx:number,tz:number,dt:number,reset=false){if(![x,z,tx,tz].every(Number.isFinite))return{x:finite(tx)?tx:0,z:finite(tz)?tz:0,snap:true};if(reset||Math.hypot(tx-x,tz-z)>70)return{x:tx,z:tz,snap:true};const k=interpolationFactor(dt,4);return{x:x+(tx-x)*k,z:z+(tz-z)*k,snap:false};}
