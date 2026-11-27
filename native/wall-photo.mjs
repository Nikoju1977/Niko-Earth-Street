import {inside} from '../geo.mjs';
import {quadRoof} from './architecture.mjs';
const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function photoCandidate(f){
 const p=f?.properties||{},g=f?.geometry,io=p['pers:interior_orientation']||{};
 if(g?.type!=='Point'||!Array.isArray(g.coordinates)||!g.coordinates.slice(0,2).every(Number.isFinite)||g.coordinates.length<2)return null;
 if(io.projection_type!=='equirectangular'&&p['view:projection']!=='equirectangular'&&io.field_of_view!==360)return null;
 const heading=p['view:azimuth'],pitch=p['pers:pitch']??0,roll=p['pers:roll']??0,accuracy=p['quality:horizontal_accuracy'];
 if(!Number.isFinite(heading)||!Number.isFinite(pitch)||!Number.isFinite(roll)||Math.abs(pitch)>3||Math.abs(roll)>3||Number.isFinite(accuracy)&&accuracy>4)return null;
 const license=(f.links||[]).find(l=>l.rel==='license')?.href||'';
 let l;try{l=new URL(license);}catch{return null;}
 const open=(l.hostname==='www.etalab.gouv.fr'||l.hostname==='etalab.gouv.fr')&&/licence-ouverte|open-licen/i.test(l.pathname)||l.hostname==='creativecommons.org'&&/^\/licenses\/(by|by-sa)\/4\.0\/?$/.test(l.pathname);
 if(!open)return null;
 const author=p['geovisio:producer']||p.providers?.map(x=>x.name).filter(Boolean).join(', ')||f.providers?.map(x=>x.name).filter(Boolean).join(', ');
 if(typeof author!=='string'||!author.trim()||typeof p.datetime!=='string'||typeof f.id!=='string')return null;
 const assets=Object.values(f.assets||{}).filter(a=>['image/jpeg','image/webp'].includes(a.type)&&a.roles?.some(r=>r==='visual'||r==='data'));
 const asset=assets.find(a=>a.roles.includes('visual'))||assets[0];if(!asset)return null;
 let url;try{url=new URL(asset.href);if(url.protocol!=='https:'||url.username||url.password)return null;}catch{return null;}
 return {id:f.id,lon:g.coordinates[0],lat:g.coordinates[1],heading,pitch,roll,url:url.href,license:l.href,author:author.slice(0,140),date:p.datetime};
}
export function panoUV(dx,dy,dz,heading,pitch=0,roll=0){
 const h=heading*rad,p=pitch*rad,r=roll*rad;
 let x=dx*Math.cos(h)+dz*Math.sin(h),z=dx*Math.sin(h)-dz*Math.cos(h),y=dy;
 [y,z]=[y*Math.cos(p)-z*Math.sin(p),y*Math.sin(p)+z*Math.cos(p)];
 [x,y]=[x*Math.cos(r)+y*Math.sin(r),-x*Math.sin(r)+y*Math.cos(r)];
 return [((.5+Math.atan2(x,z)/(2*Math.PI))%1+1)%1,.5-Math.atan2(y,Math.hypot(x,z))/Math.PI];
}
export function visibleWalls(buildings,camera,max=12){
 const walls=[];
 for(const b of buildings){if(!b.p?.length||inside(camera.x,camera.z,b.p))continue;const roof=quadRoof(b.p,b.roof,b.h),height=b.h-(roof?.rise||0);
 for(let i=0;i<b.p.length;i++){const a=b.p[i],c=b.p[(i+1)%b.p.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);if(len<2||len>45||height<2||height>25)continue;
 const x=(a[0]+c[0])/2,z=(a[1]+c[1])/2,vx=camera.x-x,vz=camera.z-z,d=Math.hypot(vx,vz);if(d<4||d>30)continue;
 let nx=-dz/len,nz=dx/len;if(inside(x+nx*.1,z+nz*.1,b.p)){nx=-nx;nz=-nz;}
 const front=(nx*vx+nz*vz)/d;if(front<.75)continue;
 // Reject walls with another footprint between the camera and multiple wall samples.
 let blocked=false;for(const t of [.15,.5,.85]){const wx=a[0]+dx*t,wz=a[1]+dz*t;for(let k=1;k<16&&!blocked;k++){const s=k/16,qx=camera.x+(wx-camera.x)*s,qz=camera.z+(wz-camera.z)*s;if(buildings.some(o=>inside(qx,qz,o.p)))blocked=true;}}
 if(blocked)continue;walls.push({b,i,a,c,nx,nz,height,d,score:d/front});}}
 return walls.sort((a,b)=>a.score-b.score).slice(0,max);
}
export function wallMesh(w){
 const {a,c,nx,nz,height,b}=w,y=b.y,eps=.035,x0=a[0]+nx*eps,z0=a[1]+nz*eps,x1=c[0]+nx*eps,z1=c[1]+nz*eps;
 return {vertices:new Float32Array([x0,y,z0,0,1,x1,y,z1,1,1,x0,y+height,z0,0,0,x1,y+height,z1,1,0]),indices:new Uint16Array([0,1,2,2,1,3])};
}
export function projectWall(w,camera,img,width=128,height=128){
 const data=new Uint8ClampedArray(width*height*4);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){const u=(i+.5)/width,v=(j+.5)/height,x=w.a[0]+(w.c[0]-w.a[0])*u,z=w.a[1]+(w.c[1]-w.a[1])*u,y=w.b.y+w.height*(1-v);
 const [s,t]=panoUV(x-camera.x,y-camera.y,z-camera.z,camera.heading,camera.pitch,camera.roll);
 const ix=clamp(Math.floor(s*img.width),0,img.width-1),iy=clamp(Math.floor(t*img.height),0,img.height-1),src=(iy*img.width+ix)*4,dst=(j*width+i)*4;
 data.set(img.data.subarray(src,src+4),dst);}
 return {data,width,height};
}
