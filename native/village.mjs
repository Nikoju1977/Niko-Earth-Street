import {frame,local,inside} from '../geo.mjs';
export const VILLAGE={code:'44095',name:'La Meilleraye-de-Bretagne',lat:47.55960,lon:-1.40160,millesime:'2026-09-01'};
export const CADASTRE_SOURCE='https://cadastre.data.gouv.fr/data/etalab-cadastre/2026-09-01/geojson/communes/44/44095/cadastre-44095-batiments.json.gz';
export function readVillage(doc){
 if(doc?.type!=='FeatureCollection'||!Array.isArray(doc.features)||doc.features.length<1||doc.features.length>20000)throw Error('Cadastre invalide');
 const items=[];let skipped=0;for(const [i,f] of doc.features.entries()){
  const g=f?.geometry,polys=g?.type==='Polygon'?[g.coordinates]:g?.type==='MultiPolygon'?g.coordinates:[];
  let accepted=false;
  for(const [j,poly] of polys.entries()){const ring=poly?.[0];if(!Array.isArray(ring)||ring.length<4||ring.length>251||!ring.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[0]>-1.6&&p[0]<-1.2&&p[1]>47.4&&p[1]<47.7))continue;
   const geometry=ring.map(p=>({lat:p[1],lon:p[0]}));items.push({type:'way',id:'cad-'+i+'-'+j,tags:{building:'yes',source:'cadastre'},geometry,holes:poly.length-1});accepted=true;}
  if(!accepted)skipped++;
 }
 if(!items.length)throw Error('Aucun bâtiment cadastral valide');return {items,total:doc.features.length,skipped};
}
export function nearbyBuildings(inventory,lat,lon,radius=350,max=300){
 const f=frame(lat,lon);return inventory.items.map(item=>{const p=item.geometry.map(v=>local(f,v.lat,v.lon)),xs=p.map(a=>a[0]),zs=p.map(a=>a[1]),dx=Math.max(0,Math.min(...xs),-Math.max(...xs)),dz=Math.max(0,Math.min(...zs),-Math.max(...zs));return {item,d:Math.hypot(dx,dz)};}).filter(x=>x.d<=radius).sort((a,b)=>a.d-b.d).slice(0,max).map(x=>x.item);
}
let promise;
export async function villageInventory(fetcher=fetch){
 if(!promise)promise=(async()=>{const r=await fetcher(new URL('../data/meilleraye-buildings.json',import.meta.url),{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Cadastre HTTP '+r.status);return readVillage(await r.json());})().catch(e=>{promise=null;throw e;});
 return promise;
}
export function villageURL(page='index.html',lat=VILLAGE.lat,lon=VILLAGE.lon){return page+'?'+new URLSearchParams({lat:String(lat),lon:String(lon),village:'1',pilot:'1',game:'1',immersive:'1'});}
