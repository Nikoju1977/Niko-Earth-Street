// Original Studio Niko implementation; USGS public GeoJSON summary feed.
export const EARTHQUAKE_FEED="https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson";
export interface Earthquake {id:string;lat:number;lon:number;depth:number;mag:number;place:string;time:number}
export interface EarthquakeSnapshot {generated:number;events:Earthquake[]}
const record=(v:unknown):Record<string,unknown>|null=>typeof v==="object"&&v!==null&&!Array.isArray(v)?v as Record<string,unknown>:null;
const num=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
export function parseEarthquakes(input:unknown):EarthquakeSnapshot{
 const root=record(input),meta=record(root?.metadata);
 if(root?.type!=="FeatureCollection"||!Array.isArray(root.features)||root.features.length>10000||!num(meta?.generated)||meta.generated<=0)throw Error("Flux USGS invalide");
 const events:Earthquake[]=[],ids=new Set<string>();
 for(const entry of root.features){
  const f=record(entry),g=record(f?.geometry),p=record(f?.properties),c=g?.coordinates;
  if(f?.type!=="Feature"||g?.type!=="Point"||!Array.isArray(c)||c.length<3||!num(c[0])||!num(c[1])||!num(c[2])||Math.abs(c[0])>180||Math.abs(c[1])>90||!num(p?.mag)||p.mag<2.5||!num(p.time)||p.time<=0||typeof f.id!=="string"||!f.id||ids.has(f.id))continue;
  ids.add(f.id);events.push({id:f.id,lon:c[0],lat:c[1],depth:c[2],mag:p.mag,time:p.time,place:typeof p.place==="string"?p.place.slice(0,160):"Lieu non renseigné"});
 }
 events.sort((a,b)=>b.mag-a.mag||b.time-a.time);
 return {generated:meta.generated,events:events.slice(0,30)};
}
export async function fetchEarthquakes(signal:AbortSignal,fetchImpl:typeof fetch=fetch):Promise<EarthquakeSnapshot>{
 const response=await fetchImpl(EARTHQUAKE_FEED,{signal,credentials:"omit",redirect:"error",cache:"no-store",referrerPolicy:"no-referrer"});
 if(!response.ok||!response.body)throw Error("Flux USGS indisponible");
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let size=0,body="";
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2000000)throw Error("Flux trop volumineux");body+=decoder.decode(value,{stream:true});}
  return parseEarthquakes(JSON.parse(body+decoder.decode()));
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
