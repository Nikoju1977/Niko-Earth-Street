import {inside} from '../geo.mjs';
export const LIDAR_RESOURCE='ign_lidar_hd_mnx_mono_wld';
export function lidarArea(lat,lon){return Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=45.88&&lat<=50.39&&lon>=-2.60&&lon<=7.62;}
export function roofPoints(p){
 if(!Array.isArray(p)||p.length<3||!p.every(v=>v.length===2&&v.every(Number.isFinite)))return [];
 const xs=p.map(v=>v[0]),ys=p.map(v=>v[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);
 if(b-a<2||d-c<2)return [];
 const out=[];for(const [u,v] of [[.5,.5],[.3,.3],[.7,.7],[.3,.7],[.7,.3]]){const x=a+(b-a)*u,y=c+(d-c)*v;if(inside(x,y,p))out.push([x,y]);}
 return out.length>=3?out:[];
}
export function lidarURL(points){
 if(!points.length||points.length>40||!points.every(p=>lidarArea(p.lat,p.lon)))throw Error('LiDAR coordinates out of bounds');
 return 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json?'+new URLSearchParams({resource:LIDAR_RESOURCE,lat:points.map(p=>p.lat.toFixed(7)).join('|'),lon:points.map(p=>p.lon.toFixed(7)).join('|'),delimiter:'|',measures:'true',zonly:'false'});
}
function validHeight(z){return typeof z==='number'&&Number.isFinite(z)&&z>-500&&z<5000;}
function type(m){const t=String(m?.title||'').toUpperCase();return /\bMNT\b/.test(t)?'MNT':/\bMNS\b/.test(t)?'MNS':/\bMNH\b/.test(t)?'MNH':null;}
export function sampleHeight(point,e){
 if(!e||!Number.isFinite(e.lat)||!Number.isFinite(e.lon)||Math.abs(e.lat-point.lat)>2e-6||Math.abs(e.lon-point.lon)>2e-6||!Array.isArray(e.measures))return null;
 const vals={};for(const m of e.measures){const t=type(m);if(t&&validHeight(m.z)&&!Object.hasOwn(vals,t))vals[t]=m.z;}
 // Do not infer the meaning of the default z or combine unnamed data layers.
 const h=Number.isFinite(vals.MNS)&&Number.isFinite(vals.MNT)?vals.MNS-vals.MNT:vals.MNH;
 return Number.isFinite(h)&&h>=1.8&&h<=250?h:null;
}
export function heightEstimate(samples){
 const a=samples.filter(v=>typeof v==='number'&&Number.isFinite(v)).sort((x,y)=>x-y);
 if(a.length<3)return null;
 const mid=a[Math.floor(a.length/2)];
 if(a.at(-1)-a[0]>Math.max(3,mid*.45))return null;
 return Math.round(mid*10)/10;
}
export async function fetchLidar(points,signal,fetcher=fetch){
 const r=await fetcher(lidarURL(points),{signal});if(!r.ok)throw Error('LiDAR HTTP '+r.status);
 const j=await r.json();if(!Array.isArray(j.elevations)||j.elevations.length!==points.length)throw Error('Invalid LiDAR response');
 return points.map((p,i)=>sampleHeight(p,j.elevations[i]));
}
