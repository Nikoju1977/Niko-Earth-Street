import {inside} from '../geo.mjs';
import {quadRoof} from './architecture.mjs';
const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function photoCandidate(f){
 const p=f?.properties||{},g=f?.geometry,io=p['pers:interior_orientation']||{};
 if(g?.type!=='Point'||!Array.isArray(g.coordinates)||g.coordinates.length<2||!g.coordinates.slice(0,2).every(Number.isFinite)||Math.abs(g.coordinates[0])>180||Math.abs(g.coordinates[1])>85.05112878)return null;
 const projection=io.projection_type||p['view:projection'],fov=io.field_of_view,dimensions=io.sensor_array_dimensions;
 const panorama=['equirectangular','spherical'].includes(projection)||fov===360;
 const perspective=!panorama&&(!projection||['perspective','rectilinear','pinhole'].includes(projection))&&Number.isFinite(fov)&&fov>=25&&fov<=115&&Array.isArray(dimensions)&&dimensions.length===2&&dimensions.every(v=>Number.isFinite(v)&&v>0);
 if(!panorama&&!perspective)return null;
 const heading=p['view:azimuth'],pitch=p['pers:pitch']??0,roll=p['pers:roll']??0,accuracy=p['quality:horizontal_accuracy'];
 if(!Number.isFinite(heading)||!Number.isFinite(pitch)||!Number.isFinite(roll)||Math.abs(pitch)>3||Math.abs(roll)>3||Number.isFinite(accuracy)&&accuracy>4)return null;
 const license=(Array.isArray(f.links)?f.links:[]).find(l=>l?.rel==='license')?.href||'';
 let l;try{l=new URL(license);}catch{return null;}
 const open=(l.hostname==='www.etalab.gouv.fr'||l.hostname==='etalab.gouv.fr')&&/licence-ouverte|open-licen/i.test(l.pathname)||l.hostname==='creativecommons.org'&&/^\/licenses\/(by|by-sa)\/4\.0\/?$/.test(l.pathname);
 if(!open||!['https:','http:'].includes(l.protocol)||l.username||l.password)return null;
 const providers=Array.isArray(p.providers)?p.providers:Array.isArray(f.providers)?f.providers:[];const producer=p['geovisio:producer'];const author=typeof producer==='string'?producer:typeof producer?.name==='string'?producer.name:providers.map(x=>x?.name).filter(Boolean).join(', ');
 if(typeof author!=='string'||!author.trim()||typeof p.datetime!=='string'||!Number.isFinite(Date.parse(p.datetime))||typeof f.id!=='string')return null;
 const assets=Object.values(f.assets||{}).filter(a=>a&&['image/jpeg','image/webp'].includes(a.type)&&Array.isArray(a.roles)&&a.roles.some(r=>r==='visual'||r==='data'));
 const asset=assets.find(a=>a.roles.includes('visual'))||assets[0];if(!asset)return null;
 let url;try{url=new URL(asset.href);if(url.protocol!=='https:'||url.username||url.password)return null;}catch{return null;}
 return {id:f.id,lon:g.coordinates[0],lat:g.coordinates[1],heading,pitch,roll,url:url.href,license:l.href,author:author.slice(0,140),date:p.datetime,kind:panorama?'panorama':'perspective',fov:panorama?360:fov,aspect:panorama?2:dimensions[0]/dimensions[1]};
}
function cameraVector(dx,dy,dz,heading,pitch=0,roll=0){
 const h=heading*rad,p=pitch*rad,r=roll*rad;
 let x=dx*Math.cos(h)+dz*Math.sin(h),z=dx*Math.sin(h)-dz*Math.cos(h),y=dy;
 [y,z]=[y*Math.cos(p)-z*Math.sin(p),y*Math.sin(p)+z*Math.cos(p)];
 [x,y]=[x*Math.cos(r)+y*Math.sin(r),-x*Math.sin(r)+y*Math.cos(r)];
 return [x,y,z];
}
export function panoUV(dx,dy,dz,heading,pitch=0,roll=0){const [x,y,z]=cameraVector(dx,dy,dz,heading,pitch,roll);return [((.5+Math.atan2(x,z)/(2*Math.PI))%1+1)%1,.5-Math.atan2(y,Math.hypot(x,z))/Math.PI];}
export function photoUV(dx,dy,dz,camera){if(camera.kind!=='perspective')return panoUV(dx,dy,dz,camera.heading,camera.pitch,camera.roll);const [x,y,z]=cameraVector(dx,dy,dz,camera.heading,camera.pitch,camera.roll),f=Math.tan(camera.fov*rad/2);if(!(z>0&&f>0&&camera.aspect>0))return null;const u=.5+x/(2*z*f),v=.5-y*camera.aspect/(2*z*f);return u>=0&&u<=1&&v>=0&&v<=1?[u,v]:null;}
export function wallInPhoto(w,camera){if(camera.kind!=='perspective')return true;for(const p of [w.a,w.c])for(const h of [0,w.height]){const uv=photoUV(p[0]-camera.x,w.b.y+h-camera.y,p[1]-camera.z,camera);if(!uv||uv.some(v=>v<.04||v>.96))return false;}return true;}
export function visibleWalls(buildings,camera,max=12){
 const walls=[];
 for(const b of buildings){if(!b.p?.length||inside(camera.x,camera.z,b.p))continue;const roof=quadRoof(b.p,b.roof,b.h),height=b.h-(roof?.rise||0);
 for(let i=0;i<b.p.length;i++){const a=b.p[i],c=b.p[(i+1)%b.p.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);if(len<2||len>45||height<2||height>25)continue;
 const x=(a[0]+c[0])/2,z=(a[1]+c[1])/2,vx=camera.x-x,vz=camera.z-z,d=Math.hypot(vx,vz);if(d<4||d>30)continue;
 let nx=-dz/len,nz=dx/len;if(inside(x+nx*.1,z+nz*.1,b.p)){nx=-nx;nz=-nz;}
 const front=(nx*vx+nz*vz)/d;if(front<.75)continue;
 // Reject walls with another footprint between the camera and multiple wall samples.
 let blocked=false;for(const t of [.15,.5,.85]){const wx=a[0]+dx*t,wz=a[1]+dz*t;for(let k=1;k<16&&!blocked;k++){const s=k/16,qx=camera.x+(wx-camera.x)*s,qz=camera.z+(wz-camera.z)*s;if(buildings.some(o=>inside(qx,qz,o.p)))blocked=true;}}
 if(blocked)continue;const wall={b,i,a,c,nx,nz,height,d,score:d/front};if(wallInPhoto(wall,camera))walls.push(wall);}}
 return walls.sort((a,b)=>a.score-b.score).slice(0,max);
}
export function wallMesh(w){
 const {a,c,nx,nz,height,b}=w,y=b.y,eps=.035,x0=a[0]+nx*eps,z0=a[1]+nz*eps,x1=c[0]+nx*eps,z1=c[1]+nz*eps;
 return {vertices:new Float32Array([x0,y,z0,0,1,x1,y,z1,1,1,x0,y+height,z0,0,0,x1,y+height,z1,1,0]),indices:new Uint16Array([0,1,2,2,1,3])};
}
export function projectWall(w,camera,img,width=128,height=128){
 const data=new Uint8ClampedArray(width*height*4);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){const u=(i+.5)/width,v=(j+.5)/height,x=w.a[0]+(w.c[0]-w.a[0])*u,z=w.a[1]+(w.c[1]-w.a[1])*u,y=w.b.y+w.height*(1-v);
 const uv=photoUV(x-camera.x,y-camera.y,z-camera.z,camera);if(!uv)throw Error('Façade hors champ');const [s,t]=uv;
 const sx=s*img.width-.5,sy=clamp(t*img.height-.5,0,img.height-1),x0=Math.floor(sx),y0=Math.floor(sy),x1=x0+1,y1=Math.min(img.height-1,y0+1),fx=sx-x0,fy=sy-y0,dst=(j*width+i)*4;
 const index=(x,y)=>(y*img.width+(camera.kind==='perspective'?clamp(x,0,img.width-1):((x%img.width+img.width)%img.width)))*4;
 const a=index(x0,y0),b=index(x1,y0),c=index(x0,y1),d=index(x1,y1);
 for(let k=0;k<4;k++)data[dst+k]=(img.data[a+k]*(1-fx)+img.data[b+k]*fx)*(1-fy)+(img.data[c+k]*(1-fx)+img.data[d+k]*fx)*fy;}
 return {data,width,height};
}

// Independent photo per facade; greedily cover new walls, not simply most walls in one image.
export function planWallViews(cameras,maxViews=3,maxWalls=24){
 const remaining=cameras.filter(c=>c?.walls?.length),used=new Map(),out=[];let total=0;
 while(remaining.length&&out.length<maxViews&&total<maxWalls){
 const fresh=c=>c.walls.filter(w=>!used.get(w.b)?.has(w.i));
 remaining.sort((a,b)=>{const score=c=>fresh(c).reduce((s,w)=>s+1/Math.max(1,w.score),0);return score(b)-score(a);});
 const c=remaining.shift(),walls=fresh(c).slice(0,maxWalls-total);if(!walls.length)continue;
 for(const w of walls){if(!used.has(w.b))used.set(w.b,new Set());used.get(w.b).add(w.i);}total+=walls.length;out.push({camera:c.camera,walls});
 }return out;
}
export function wallTextureSize(w,eco=false){const length=Math.hypot(w.c[0]-w.a[0],w.c[1]-w.a[1]),density=eco?12:24,limit=eco?192:384;return [Math.max(32,Math.min(limit,Math.round(length*density))),Math.max(32,Math.min(limit,Math.round(w.height*density)))];}
export function validWallLayer(layer,buildings,x,z,radius=85){return buildings.includes(layer.wall.b)&&layer.y===layer.wall.b.y&&layer.h===layer.wall.b.h&&Math.hypot((layer.wall.a[0]+layer.wall.c[0])/2-x,(layer.wall.a[1]+layer.wall.c[1])/2-z)<=radius;}
