export type StreetPhoto={id:string;lat:number;lon:number;heading:number|null;date:string;author:string;license:string;licenseUrl:string;image:string;distance:number;accuracy:number|null};
const hosts=new Set(["api.panoramax.xyz","panoramax.ign.fr","panoramax.openstreetmap.fr"]);
function imageUrl(value:unknown){if(typeof value!=="string")return null;try{const u=new URL(value);return u.protocol==="https:"&&hosts.has(u.hostname)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function streetDistance(lat:number,lon:number,y:number,x:number){return Math.hypot((y-lat)*111195,((x-lon+540)%360-180)*111195*Math.cos(lat*Math.PI/180));}
export function parseStreetPhotos(raw:unknown,lat:number,lon:number,radius=150):StreetPhoto[]{
 const features=(raw as {features?:unknown[]})?.features;if(!Array.isArray(features))return [];
 const out:StreetPhoto[]=[];const seen=new Set<string>();
 for(const f of features.slice(0,100)){if(!f||typeof f!=="object")continue;const item=f as {id?:string;geometry?:{type?:string;coordinates?:number[]};properties?:Record<string,unknown>;assets?:Record<string,{href?:string}>;providers?:{name?:string;roles?:string[]}[];links?:{rel?:string;href?:string}[]};const p=item.properties??{},c=item.geometry?.coordinates;
 if(typeof item.id!=="string"||! /^[a-f0-9-]{36}$/i.test(item.id)||seen.has(item.id)||item.geometry?.type!=="Point"||!Array.isArray(c)||c.length<2||!Number.isFinite(c[0])||!Number.isFinite(c[1])||Math.abs(c[0])>180||Math.abs(c[1])>90)continue;
 const distance=streetDistance(lat,lon,c[1],c[0]);if(distance>radius)continue;
 const license=typeof p.license==="string"?p.license:"";const licenses:Record<string,string>={"CC-BY-SA-4.0":"https://creativecommons.org/licenses/by-sa/4.0/","CC-BY-4.0":"https://creativecommons.org/licenses/by/4.0/","CC0-1.0":"https://creativecommons.org/publicdomain/zero/1.0/"};if(!licenses[license])continue;
 if(p["geovisio:visibility"]!==undefined&&p["geovisio:visibility"]!=="anyone")continue;
 const image=imageUrl(item.assets?.sd?.href)??imageUrl(item.assets?.thumb?.href);if(!image)continue;
 const authors=Array.isArray(item.providers)?item.providers.filter(a=>a&&Array.isArray(a.roles)&&a.roles.includes("producer")&&typeof a.name==="string").map(a=>a.name!.slice(0,100)):[];const author=[...new Set(authors)].join(", ")||(typeof p["geovisio:producer"]==="string"?p["geovisio:producer"].slice(0,100):"");if(!author&&license!=="CC0-1.0")continue;
 const az=p["view:azimuth"],acc=p["quality:horizontal_accuracy"],date=typeof p.datetime==="string"&&Number.isFinite(Date.parse(p.datetime))?p.datetime.slice(0,10):"Date inconnue";
 seen.add(item.id);out.push({id:item.id,lat:c[1],lon:c[0],heading:typeof az==="number"&&Number.isFinite(az)?((az%360)+360)%360:null,date,author:author||"Panoramax",license,licenseUrl:licenses[license],image,distance,accuracy:typeof acc==="number"&&Number.isFinite(acc)&&acc>=0?acc:null});}
 return out.sort((a,b)=>a.distance-b.distance).slice(0,12);
}
export async function nearbyStreetPhotos(lat:number,lon:number,signal:AbortSignal){if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180)return [];
 const dy=150/111195,dx=dy/Math.cos(lat*Math.PI/180),q=new URLSearchParams({bbox:[Math.max(-180,lon-dx),lat-dy,Math.min(180,lon+dx),lat+dy].join(","),limit:"100"});
 const res=await fetch("https://api.panoramax.xyz/api/search?"+q,{signal,credentials:"omit",referrerPolicy:"no-referrer"});if(!res.ok)throw Error("Catalogue Panoramax indisponible");return parseStreetPhotos(await res.json(),lat,lon);}
