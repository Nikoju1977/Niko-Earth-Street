import type {Fix} from "./realityFix";
export type Signals=Record<string,number>;
export type RadioAnchor={lat:number;lon:number;accuracy:number;signals:Signals};
export type RadioMap={version:"niko-wifi-fingerprint-v1";anchors:RadioAnchor[]};
export type RadioEstimate={lat:number;lon:number;accuracy:number;matches:number;score:number};
const M=111195;
const lonDiff=(a:number,b:number)=>((a-b+540)%360)-180;
const wrap=(lon:number)=>((lon+540)%360)-180;
const distance=(a:{lat:number;lon:number},b:{lat:number;lon:number})=>Math.hypot((a.lat-b.lat)*M,lonDiff(a.lon,b.lon)*M*Math.cos((a.lat+b.lat)*Math.PI/360));
export function readSignals(raw:unknown):Signals{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Empreinte Wi-Fi invalide");
 const entries=Object.entries(raw);
 if(entries.length<3||entries.length>24||entries.some(([k,v])=>!/^[-_a-zA-Z0-9]{1,32}$/.test(k)||typeof v!=="number"||!Number.isFinite(v)||v< -100||v> -10))throw Error("3 à 24 signaux RSSI (-100 à -10 dBm) et alias requis");
 return Object.fromEntries(entries) as Signals;
}
export function readRadioMap(raw:unknown):RadioMap{
 if(!raw||typeof raw!=="object")throw Error("Carte Wi-Fi invalide");
 const map=raw as RadioMap;
 if(map.version!=="niko-wifi-fingerprint-v1"||!Array.isArray(map.anchors)||map.anchors.length<4||map.anchors.length>200)throw Error("4 à 200 points de référence requis");
 const anchors=map.anchors.map(a=>{
  if(!a||![a.lat,a.lon,a.accuracy].every(Number.isFinite)||Math.abs(a.lat)>85||Math.abs(a.lon)>180||a.accuracy<1||a.accuracy>20)throw Error("Coordonnées de référence invalides");
  return {lat:a.lat,lon:a.lon,accuracy:a.accuracy,signals:readSignals(a.signals)};
 });
 const first=anchors[0];
 if(anchors.some(a=>distance(first,a)>300))throw Error("Une carte radio doit couvrir une zone locale de 300 m maximum");
 if(!anchors.some(a=>distance(first,a)>=3))throw Error("Points radio trop rapprochés");
 return {version:"niko-wifi-fingerprint-v1",anchors};
}
export function estimateWifi(map:RadioMap,signals:Signals):RadioEstimate|null{
 const current=readSignals(signals);
 const candidates=map.anchors.map(a=>{
  const common=Object.keys(current).filter(k=>Object.prototype.hasOwnProperty.call(a.signals,k));
  const missing=new Set([...Object.keys(current),...Object.keys(a.signals)]).size-common.length;
  const score=Math.sqrt((common.reduce((s,k)=>s+(current[k]-a.signals[k])**2,0)+missing*144)/Math.max(1,common.length+missing));
  return {a,score,common:common.length};
 }).filter(x=>x.common>=3&&x.score<=12).sort((a,b)=>a.score-b.score);
 if(candidates.length<3)return null;
 const best=candidates[0],near=candidates.filter(c=>c.score<=best.score+4).slice(0,5);
 if(near.length<3)return null;
 // Similar radio signatures in widely separated positions are ambiguous.
 if(near.some(c=>distance(c.a,best.a)>25))return null;
 const w=near.map(c=>1/(4+c.score*c.score)),sum=w.reduce((a,b)=>a+b,0),origin=best.a;
 const lat=near.reduce((s,c,i)=>s+c.a.lat*w[i],0)/sum;
 const lon=wrap(origin.lon+near.reduce((s,c,i)=>s+lonDiff(c.a.lon,origin.lon)*w[i],0)/sum);
 const accuracy=Math.max(4,...near.map(c=>c.a.accuracy+distance(c.a,{lat,lon})));
 return {lat,lon,accuracy,matches:near.length,score:best.score};
}
export function fusePosition(gps:Fix,wifi:RadioEstimate|null,now=Date.now()):{fix:Fix;source:"GPS"|"GPS+Wi-Fi";reason:string}{
 if(![gps.lat,gps.lon,gps.accuracy,gps.time].every(Number.isFinite)||Math.abs(gps.lat)>85||Math.abs(gps.lon)>180||gps.accuracy<0||now-gps.time>60000||gps.time-now>5000)throw Error("Mesure GPS récente requise");
 const fallback=(reason:string)=>({fix:{...gps},source:"GPS" as const,reason});
 if(!wifi||![wifi.lat,wifi.lon,wifi.accuracy].every(Number.isFinite)||wifi.accuracy<4||wifi.accuracy>25)return fallback("Empreinte Wi-Fi insuffisante ou ambiguë");
 const gap=distance(gps,wifi);
 if(gap>Math.min(50,Math.max(10,gps.accuracy+wifi.accuracy)))return fallback("GPS et Wi-Fi incohérents");
 if(wifi.accuracy>=gps.accuracy)return fallback("GPS plus précis que l’empreinte radio");
 // Browser geolocation may already use Wi-Fi: do not assume independent sensors.
 const mix=Math.min(.75,gps.accuracy/(gps.accuracy+wifi.accuracy));
 const lat=gps.lat+(wifi.lat-gps.lat)*mix,lon=wrap(gps.lon+lonDiff(wifi.lon,gps.lon)*mix);
 const accuracy=Math.max(wifi.accuracy+distance({lat,lon},wifi),gap*.5,4);
 if(accuracy>=gps.accuracy)return fallback("Pas d’amélioration conservatrice");
 return {fix:{...gps,lat,lon,accuracy},source:"GPS+Wi-Fi",reason:"Estimation radio calibrée ; incertitude indicative, non garantie"};
}
