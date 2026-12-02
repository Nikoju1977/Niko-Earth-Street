export type GeoLabel={city:string;country:string;road:string};
export const EMPTY_GEO_LABEL:GeoLabel={city:"",country:"",road:""};
export function geoCell(lat:number,lon:number):string{
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return "";
 return `${(Math.round(lat*200)/200).toFixed(3)},${(Math.round(lon*200)/200).toFixed(3)}`;
}
export function normalizeGeoLabel(value:unknown):GeoLabel|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const v=value as Record<string,unknown>,label=(x:unknown)=>typeof x==="string"?x.slice(0,200):"";
 return {city:label(v.city),country:label(v.country),road:label(v.road)};
}
export class GeoLabelCache {
 private entries=new Map<string,{value:GeoLabel;expires:number}>();
 private capacity:number;
 private ttl:number;
 constructor(capacity=256,ttl=600000){
  if(!Number.isInteger(capacity)||capacity<1||capacity>4096||!Number.isFinite(ttl)||ttl<=0)throw Error("Invalid cache policy");
  this.capacity=capacity;this.ttl=ttl;
 }
 get size(){return this.entries.size;}
 get(key:string,now=Date.now()):GeoLabel|undefined{
  const entry=this.entries.get(key);if(!entry)return;
  this.entries.delete(key);if(entry.expires<=now)return;
  this.entries.set(key,entry);return entry.value;
 }
 set(key:string,value:GeoLabel,now=Date.now()){
  this.entries.delete(key);this.entries.set(key,{value,expires:now+this.ttl});
  while(this.entries.size>this.capacity){const oldest=this.entries.keys().next().value;if(oldest===undefined)break;this.entries.delete(oldest);}
 }
}
export async function fetchGeoLabel(base:string,lat:number,lon:number,signal:AbortSignal,fetchImpl:typeof fetch=fetch):Promise<GeoLabel|null>{
 if(!geoCell(lat,lon)||signal.aborted)return null;
 const response=await fetchImpl(`${base}/reverse?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`,{signal});
 if(!response.ok||signal.aborted)return null;
 const data=normalizeGeoLabel(await response.json());
 return signal.aborted?null:data;
}
