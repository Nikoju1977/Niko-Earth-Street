// Adapted from Open World js/navigate.js (MIT, Muhammad Hassnain, 2026).
// Routing providers and GeoJSON coordinate convention retained; bounded request,
// validation, cancellation and typed results added for RAUS.
const ROUTERS = ['https://routing.openstreetmap.de/routed-car/route/v1/driving','https://router.project-osrm.org/route/v1/driving'];
export type RoutePoint = {lat:number; lon:number};
export type WorldRoute = {geometry:{type:'LineString'; coordinates:number[][]}; distance:number; duration:number};
function valid(p:RoutePoint) {return Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=85.05112878&&Math.abs(p.lon)<=180;}
export function parseRoute(payload:unknown):WorldRoute {
  if (!payload || typeof payload !== 'object') throw new Error('Réponse invalide');
  const j=payload as {code?:unknown;routes?:unknown[]};
  if(j.code!=='Ok'||!Array.isArray(j.routes)||!j.routes.length) throw new Error('Aucun itinéraire');
  const r=j.routes[0] as Partial<WorldRoute>|null;
  if(!r||!r.geometry||r.geometry.type!=='LineString'||!Array.isArray(r.geometry.coordinates)||r.geometry.coordinates.length<2||r.geometry.coordinates.length>100000||!r.geometry.coordinates.every(c=>Array.isArray(c)&&c.length>=2&&valid({lat:c[1],lon:c[0]}))||typeof r.distance!=='number'||!Number.isFinite(r.distance)||r.distance<0||typeof r.duration!=='number'||!Number.isFinite(r.duration)||r.duration<0) throw new Error('Itinéraire invalide');
  return {geometry:{type:'LineString',coordinates:r.geometry.coordinates.map(c=>[c[0],c[1]])},distance:r.distance,duration:r.duration};
}
export async function fetchWorldRoute(from:RoutePoint,to:RoutePoint,signal:AbortSignal):Promise<WorldRoute>{
  if(!valid(from)||!valid(to)) throw new Error('Coordonnées invalides');
  const path=[from,to].map(p=>`${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
  for(const base of ROUTERS){
    if(signal.aborted) throw new DOMException('Annulé','AbortError');
    const ctrl=new AbortController(); const cancel=()=>ctrl.abort();
    signal.addEventListener('abort',cancel,{once:true});
    const timer=setTimeout(cancel,12000);
    try{
      const res=await fetch(`${base}/${path}?overview=full&geometries=geojson&steps=false`,{signal:ctrl.signal});
      if(!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload=await res.json();
      if(signal.aborted) throw new DOMException('Annulé','AbortError');
      if(ctrl.signal.aborted) continue;
      const route=parseRoute(payload);
      if(signal.aborted) throw new DOMException('Annulé','AbortError');
      if(ctrl.signal.aborted) continue;
      return route;
    }catch{if(signal.aborted)throw new DOMException('Annulé','AbortError');}
    finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
  }
  throw new Error('Service routier indisponible ou aucun itinéraire trouvé.');
}
