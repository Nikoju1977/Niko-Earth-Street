// Conservative STAC inventory: explicit rights, separate panoramas from perspective views.
import {validCoords} from './core.mjs';
import {anchor,distance} from './catalog.mjs';
export function openLicense(value){try{const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;if(u.hostname==='creativecommons.org'&&/^\/licenses\/(by|by-sa)\/4\.0\/?$/.test(u.pathname))return u.href;if(['etalab.gouv.fr','www.etalab.gouv.fr'].includes(u.hostname)&&/licence-ouverte|open-licen/i.test(u.pathname))return u.href;}catch{}return null;}
export function inventoryView(f,where){
 const p=f?.properties||{},g=f?.geometry,io=p['pers:interior_orientation']||{};
 if(g?.type!=='Point'||!Array.isArray(g.coordinates)||!validCoords(g.coordinates[1],g.coordinates[0])||typeof f.id!=='string'||typeof f.collection!=='string')return null;
 const at=anchor(g.coordinates[1],g.coordinates[0]),meters=distance(where,at);if(meters>150)return null;
 const license=openLicense((Array.isArray(f.links)?f.links:[]).find(l=>l.rel==='license')?.href);
 const providers=Array.isArray(p.providers)?p.providers:Array.isArray(f.providers)?f.providers:[];
 const author=p['geovisio:producer']||providers.map(x=>x?.name).filter(Boolean).join(', ');
 if(!license||typeof author!=='string'||!author.trim()||typeof p.datetime!=='string'||!Number.isFinite(Date.parse(p.datetime)))return null;
 const projection=io.projection_type||p['view:projection'],fov=io.field_of_view;
 const kind=projection==='equirectangular'||fov===360?'panorama':['perspective','rectilinear','pinhole'].includes(projection)?'perspective':'unknown';
 if(kind==='unknown')return null;
 const assets=Object.values(f.assets||{}).filter(a=>a&&['image/jpeg','image/webp','image/png'].includes(a.type)&&Array.isArray(a.roles)&&a.roles.some(r=>r==='data'||r==='visual'));
 const sorted=assets.sort((a,b)=>Number(b.roles.includes('data'))-Number(a.roles.includes('data')));
 let asset=null;for(const a of sorted){try{const u=new URL(a.href);if(u.protocol==='https:'&&!u.username&&!u.password){asset={url:u.href,type:a.type};break;}}catch{}}
 if(!asset)return null;
 return {id:f.id,sequence:f.collection,where:at,distance:meters,kind,author:author.slice(0,200),license,date:p.datetime,heading:Number.isFinite(p['view:azimuth'])?p['view:azimuth']:null,...asset};
}
export function reconstructionPlan(features,where){
 if(!where||!anchor(where.lat,where.lon))throw Error('Position invalide');
 const seen=new Set(),views=[];for(const f of (Array.isArray(features)?features:[]).slice(0,500)){const v=inventoryView(f,where);if(!v||seen.has(v.url))continue;seen.add(v.url);views.push(v);}
 const groups=new Map();for(const v of views.filter(v=>v.kind==='perspective')){const key=JSON.stringify([v.sequence,v.author,v.date.slice(0,10),v.license]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(v);}
 const ordered=[...groups.values()].map(g=>g.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))).sort((a,b)=>b.length-a.length||a[0].distance-b[0].distance);
 const selected=[];for(const v of ordered[0]||[]){if(selected.length>=24)break;if(selected.some(x=>distance(x.where,v.where)<.5))continue;selected.push(v);}
 return {schema:'raus-world-plan-1',anchor:where,radiusMeters:150,observed:Array.isArray(features)?features.length:0,eligible:views.length,panoramas:views.filter(v=>v.kind==='panorama').length,perspective:views.filter(v=>v.kind==='perspective').length,selected,ready:selected.length>=12,limitations:'Métadonnées seulement ; recouvrement, netteté et recalage non vérifiés. Les panoramas sont exclus de COLMAP perspective.'};
}
