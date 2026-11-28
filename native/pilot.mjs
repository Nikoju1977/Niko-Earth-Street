import {VILLAGE} from './village.mjs';
import {frame,local} from '../geo.mjs';
export const PILOT_RADIUS=100;
export function pilotDistance(lat,lon){if(!Number.isFinite(lat)||!Number.isFinite(lon))return Infinity;return Math.hypot(...local(frame(VILLAGE.lat,VILLAGE.lon),lat,lon));}
export function readPilot(data){if(data?.version!==1||data?.center?.lat!==VILLAGE.lat||data?.center?.lon!==VILLAGE.lon||!Array.isArray(data.elements)||!data.elements.length||data.elements.length>300)throw Error('Inventaire pilote invalide');const elements=data.elements.filter(e=>e?.tags?.source==='IGN BD TOPO'&&typeof e.id==='string'&&Array.isArray(e.geometry)&&e.geometry.length>=4&&e.geometry.length<=251&&e.geometry.every(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&pilotDistance(p.lat,p.lon)<900));if(elements.length!==data.elements.length)throw Error('Géométries pilotes invalides');return {elements,partial:true,provider:'IGN BD TOPO · inventaire local',date:data.date,coverageRadius:350};}
let cached;
export async function pilotInventory(fetcher=fetch){if(!cached)cached=(async()=>{const r=await fetcher(new URL('../data/meilleraye-topo.json',import.meta.url),{signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('Inventaire pilote HTTP '+r.status);return readPilot(await r.json());})().catch(e=>{cached=null;throw e;});return cached;}
