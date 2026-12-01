/** Météo et éclairage en direct pour la position courante (Open-Meteo, gratuit, sans clé).
 *
 *  - Calcule la vraie position du soleil (élévation, azimut) à partir de (lat, lon, heure UTC).
 *  - Interroge Open-Meteo une fois par zone (~10 km, cache 10 min) pour connaître la couverture
 *    nuageuse, la pluie, la neige, le brouillard, l'orage, le vent et la température réels.
 */

export type PrecipKind = "none" | "rain" | "snow";

export interface LiveWeather {
  lat: number;
  lon: number;
  temp: number;           // °C
  code: number;           // code WMO
  clouds: number;         // 0..1
  precip: PrecipKind;
  precipIntensity: number;// 0..1
  foggy: boolean;
  storm: boolean;
  windSpeed: number;      // km/h
  windDir: number;        // degrés (d'où vient le vent, 0 = Nord)
  isDay: boolean;
  elev: number;           // hauteur du soleil en degrés (-90..90)
  az: number;             // azimut du soleil en degrés (0 = Nord, 90 = Est, 180 = Sud)
  source?: "model" | "stale" | "fallback";
  validAt?: number;
  label: string;          // résumé court en français
}

/** Position astronomique du soleil (élévation et azimut en degrés) à un instant donné. */
export function solarPosition(latDeg: number, lonDeg: number, date = new Date()): { elev: number; az: number } {
  const rad = Math.PI / 180;
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const doy = Math.floor((date.getTime() - start) / 86400000) + 1;
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const gamma = (2 * Math.PI / 365) * (doy - 1 + (utcHours - 12) / 24);
  // Équation du temps (minutes) et déclinaison solaire (radians)
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma)
    - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
  const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma)
    - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma)
    - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
  const trueSolarMin = (utcHours * 60 + eqTime + 4 * lonDeg + 1440) % 1440;
  const ha = ((trueSolarMin / 4) - 180) * rad;
  const lat = latDeg * rad;
  const sinElev = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const elev = Math.asin(Math.max(-1, Math.min(1, sinElev)));
  const cosAz = (Math.sin(decl) - Math.sin(lat) * Math.sin(elev)) / Math.max(1e-5, Math.cos(lat) * Math.cos(elev));
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz))) / rad;
  if (ha > 0) az = 360 - az;
  return { elev: elev / rad, az };
}

function wmoDesc(code: number, elev: number): string {
  if (code >= 95) return "Orage";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "Neige";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "Pluie";
  if (code === 45 || code === 48) return "Brouillard";
  if (code === 3) return "Couvert";
  if (code === 2) return "Nuageux";
  if (code === 1) return "Éclaircies";
  if (elev < -4) return "Nuit claire";
  if (elev < 4) return "Crépuscule";
  if (elev < 13) return "Heure dorée";
  return "Soleil";
}

function parsePrecip(code: number, rain: number, snow: number): { kind: PrecipKind; intensity: number } {
  if (snow > 0 || (code >= 71 && code <= 77) || code === 85 || code === 86) {
    const heavy = code === 75 || code === 86 || snow >= 1.0;
    const light = code === 71 || code === 77 || (snow > 0 && snow < 0.2);
    return { kind: "snow", intensity: heavy ? 1 : light ? 0.4 : 0.7 };
  }
  if (rain > 0 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    const heavy = code === 65 || code === 82 || code >= 95 || rain >= 4;
    const light = (code >= 51 && code <= 55) || code === 61 || code === 80 || (rain > 0 && rain < 0.8);
    return { kind: "rain", intensity: heavy ? 1 : light ? 0.35 : 0.7 };
  }
  return { kind: "none", intensity: 0 };
}

const CACHE = new Map<string, { at: number; data: LiveWeather }>();
const TTL_MS = 10 * 60 * 1000;

/** Fallback astronomique pur si le réseau ne répond pas. */
export function fallbackWeather(lat: number, lon: number): LiveWeather {
  const { elev, az } = solarPosition(lat, lon);
  return {
    lat, lon, temp: NaN, code: 0, clouds: 0.2, precip: "none", precipIntensity: 0,
    foggy: false, storm: false, windSpeed: 8, windDir: 240, isDay: elev > -1, elev, az,
    source: "fallback", label: "Météo indisponible · ciel astronomique simulé",
  };
}

export const weatherZoneKey=(lat:number,lon:number)=>`${lat.toFixed(1)},${lon.toFixed(1)}`;
export function refreshSolar(w:LiveWeather,lat:number,lon:number,date=new Date()):LiveWeather{const sol=solarPosition(lat,lon,date);return {...w,lat,lon,...sol,isDay:sol.elev>-1};}
export function parseCurrentWeather(cur:unknown,lat:number,lon:number,now=Date.now()):LiveWeather|null{
 if(!cur||typeof cur!=="object")return null;const p=cur as Record<string,unknown>;
 const required=["time","weather_code","cloud_cover","rain","snowfall","wind_speed_10m","wind_direction_10m","temperature_2m","showers"];
 if(!required.every(k=>typeof p[k]==="number"&&Number.isFinite(p[k])))return null;
 const n=(k:string)=>p[k] as number, validAt=n("time")*1000,code=n("weather_code");
 if(validAt<now-60*60*1000||validAt>now+15*60*1000||!Number.isInteger(code)||code<0||code>99||n("cloud_cover")<0||n("cloud_cover")>100||n("rain")<0||n("showers")<0||n("snowfall")<0||n("wind_speed_10m")<0||n("wind_direction_10m")<0||n("wind_direction_10m")>360)return null;
 const sol=solarPosition(lat,lon,new Date(now)),temp=n("temperature_2m"),windSpeed=n("wind_speed_10m"),{kind,intensity}=parsePrecip(code,n("rain")+n("showers"),n("snowfall"));
 return {lat,lon,temp,code,clouds:n("cloud_cover")/100,precip:kind,precipIntensity:intensity,foggy:code===45||code===48,storm:code>=95,windSpeed,windDir:n("wind_direction_10m"),isDay:sol.elev>-1,...sol,source:"model",validAt,label:`${Math.round(temp)}°C · ${wmoDesc(code,sol.elev)} · modèle Open-Meteo · ${new Date(validAt).toISOString().slice(11,16)} UTC`};
}
export function weatherRefreshDue(now:number,last:number,changed:boolean){return changed||now-last>=TTL_MS;}
export async function fetchLiveWeather(lat:number,lon:number,signal?:AbortSignal):Promise<LiveWeather>{
 const key=weatherZoneKey(lat,lon),hit=CACHE.get(key);
 if(hit&&Date.now()-hit.at<TTL_MS&&Date.now()-(hit.data.validAt??0)<=60*60*1000)return refreshSolar(hit.data,lat,lon);
 const ctrl=new AbortController(),abort=()=>ctrl.abort();if(signal?.aborted)ctrl.abort();else signal?.addEventListener("abort",abort,{once:true});const timer=setTimeout(abort,10000);
 try{
 const url=`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=weather_code,cloud_cover,precipitation,rain,showers,snowfall,wind_speed_10m,wind_direction_10m,is_day,temperature_2m&timezone=GMT&timeformat=unixtime`;
 const res=await fetch(url,{signal:ctrl.signal});if(!res.ok)throw Error("HTTP "+res.status);
 const j=await res.json(),data=parseCurrentWeather(j.current,lat,lon);if(!data)throw Error("Incomplete weather");
 CACHE.delete(key);CACHE.set(key,{at:Date.now(),data});while(CACHE.size>64){const first=CACHE.keys().next().value;if(first===undefined)break;CACHE.delete(first);}return data;
 }catch{
 if(hit&&Date.now()-(hit.data.validAt??0)<=60*60*1000)return {...refreshSolar(hit.data,lat,lon),source:"stale",label:hit.data.label+" · dernière donnée, réseau indisponible"};
 return fallbackWeather(lat,lon);
 }finally{clearTimeout(timer);signal?.removeEventListener("abort",abort);}
}

/** Local simulated atmosphere: no network or device-location request. Hour is local mean solar time. */
export const MANUAL_WEATHER={
 clear:{label:"Soleil",code:0,clouds:.04,precip:"none",precipIntensity:0,foggy:false,storm:false,windSpeed:6,temp:20},
 cloudy:{label:"Nuageux",code:3,clouds:.94,precip:"none",precipIntensity:0,foggy:false,storm:false,windSpeed:15,temp:15},
 rain:{label:"Pluie",code:63,clouds:.88,precip:"rain",precipIntensity:.65,foggy:false,storm:false,windSpeed:20,temp:12},
 storm:{label:"Orage",code:95,clouds:1,precip:"rain",precipIntensity:1,foggy:false,storm:true,windSpeed:65,temp:16},
 snow:{label:"Neige",code:73,clouds:.86,precip:"snow",precipIntensity:.75,foggy:false,storm:false,windSpeed:12,temp:-2},
 fog:{label:"Brouillard",code:45,clouds:.74,precip:"none",precipIntensity:0,foggy:true,storm:false,windSpeed:3,temp:8}
} as const;
export type ManualWeatherKind=keyof typeof MANUAL_WEATHER;
export type ManualAtmosphere={hour:number;kind:ManualWeatherKind;intensity:number;wind:number};
export const DEFAULT_MANUAL:ManualAtmosphere={hour:12,kind:"clear",intensity:.65,wind:12};
const bound=(v:unknown,min:number,max:number,fallback:number)=>typeof v==="number"&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
export function normalizeManual(value:unknown):ManualAtmosphere{
 const p=(value&&typeof value==="object"?value:{}) as Partial<ManualAtmosphere>;
 return {hour:bound(p.hour,0,23.75,12),kind:typeof p.kind==="string"&&Object.hasOwn(MANUAL_WEATHER,p.kind)?p.kind:"clear",intensity:bound(p.intensity,0,1,.65),wind:bound(p.wind,0,90,12)};
}
export function manualAtmosphere(value:unknown,lat:number,lon:number,date=new Date()):LiveWeather{
 const p=normalizeManual(value),w=MANUAL_WEATHER[p.kind],y=bound(lat,-85,85,0),x=bound(lon,-180,180,0);
 const offset=x*240000,day=new Date((Number.isFinite(date.getTime())?date.getTime():0)+offset);
 day.setUTCHours(0,0,0,0);
 const at=new Date(day.getTime()+p.hour*3600000-offset),sol=solarPosition(y,x,at);
 const h=Math.floor(p.hour),m=Math.floor((p.hour-h)*60);
 return {...w,lat:y,lon:x,...sol,isDay:sol.elev>-1,windSpeed:p.wind,windDir:240,precipIntensity:w.precip==="none"?0:p.intensity,precip:p.intensity===0?"none":w.precip,storm:w.storm&&p.intensity>0,label:"Simulation · "+w.label+" · "+String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+" solaire"};
}
