import {quadRoof} from './architecture.mjs';
export function planTiles(origin,x,z,yaw,vx,vz,radius,baseWanted){const base=baseWanted(origin,x,z,yaw,radius),future=baseWanted(origin,x+vx*Math.min(6,120/Math.max(.1,Math.hypot(vx,vz))),z+vz*Math.min(6,120/Math.max(.1,Math.hypot(vx,vz))),yaw,radius),seen=new Set(base.map(t=>t.key));return base.map(t=>({...t,prefetch:false})).concat(future.filter(t=>!seen.has(t.key)).slice(0,8).map(t=>({...t,p:t.p+radius+2,prefetch:true})));}

export function triangulate(poly){
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 if(!Array.isArray(poly)||poly.length<3||poly.length>250||!poly.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return null;
 let ids=poly.map((_,i)=>i).filter(i=>{const a=poly[i],b=poly[(i+poly.length-1)%poly.length];return Math.hypot(a[0]-b[0],a[1]-b[1])>1e-6;});
 let change=true;while(change&&ids.length>3){change=false;for(let i=0;i<ids.length;i++){if(Math.abs(cross(poly[ids[(i+ids.length-1)%ids.length]],poly[ids[i]],poly[ids[(i+1)%ids.length]]))<1e-7){ids.splice(i,1);change=true;break;}}}
 let area=0;for(let i=0;i<ids.length;i++){const a=poly[ids[i]],b=poly[ids[(i+1)%ids.length]];area+=a[0]*b[1]-b[0]*a[1];}
 if(ids.length<3||Math.abs(area)<1e-6)return null;if(area<0)ids.reverse();
 const out=[];while(ids.length>3){let ear=false;for(let i=0;i<ids.length;i++){const ia=ids[(i+ids.length-1)%ids.length],ib=ids[i],ic=ids[(i+1)%ids.length],a=poly[ia],b=poly[ib],c=poly[ic];if(cross(a,b,c)<=1e-7)continue;const contains=ids.some(j=>j!==ia&&j!==ib&&j!==ic&&cross(a,b,poly[j])>=-1e-7&&cross(b,c,poly[j])>=-1e-7&&cross(c,a,poly[j])>=-1e-7);if(contains)continue;out.push(ia,ib,ic);ids.splice(i,1);ear=true;break;}if(!ear)return null;}out.push(...ids);return out;
}

export function buildingMesh(poly,h,y,spec=null){
 const n=poly.length;if(n<3||n>250||!Number.isFinite(h)||h<=0||!Number.isFinite(y))return null;
 const roof=triangulate(poly);if(!roof)return null;
 const pitched=quadRoof(poly,spec,h),eave=y+h-(pitched?.rise||0),vertices=[],indices=[],depth=Number.isFinite(spec?.baseDepth)?Math.max(0,Math.min(12,spec.baseDepth)):0;
 for(let i=0;i<n;i++){const a=poly[i],b=poly[(i+1)%n],k=vertices.length/5,len=Math.hypot(b[0]-a[0],b[1]-a[1]);vertices.push(a[0],y-depth,a[1],0,-depth,b[0],y-depth,b[1],len,-depth,a[0],eave,a[1],0,eave-y,b[0],eave,b[1],len,eave-y);indices.push(k,k+1,k+2,k+2,k+1,k+3);}
 if(!pitched){const off=vertices.length/5;for(const [x,z]of poly)vertices.push(x,y+h,z,-1,0);for(const i of roof)indices.push(off+i);}
 else{
  const {q,r0,r1}=pitched,top=y+h;
  const tri=(a,ay,b,by,c,cy,roofFace=true)=>{if(Math.hypot(a[0]-b[0],ay-by,a[1]-b[1])<1e-5||Math.hypot(b[0]-c[0],by-cy,b[1]-c[1])<1e-5)return;const k=vertices.length/5,uv=roofFace?-1:0;vertices.push(a[0],ay,a[1],uv,0,b[0],by,b[1],uv,0,c[0],cy,c[1],uv,0);indices.push(k,k+1,k+2);};
  tri(q[0],eave,q[1],eave,r1,top);tri(q[0],eave,r1,top,r0,top);
  tri(q[2],eave,q[3],eave,r0,top);tri(q[2],eave,r0,top,r1,top);
  const gable=spec.shape==='gabled';
  tri(q[3],eave,q[0],eave,r0,top,!gable);tri(q[1],eave,q[2],eave,r1,top,!gable);
 }
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}

export function roadWidth(tags={}){const w=Number.parseFloat(tags.width);if(Number.isFinite(w)&&w>=.5&&w<=30&&/^\d+(\.\d+)?\s*(m)?$/.test(String(tags.width)))return w;const lanes=Number(tags.lanes);if(Number.isInteger(lanes)&&lanes>=1&&lanes<=8&&!['footway','path','cycleway','steps','pedestrian'].includes(tags.highway))return Math.min(28,lanes*3.1);return ({motorway:12,trunk:9,primary:7,secondary:6,tertiary:5,residential:4.5,service:3,footway:1.5,path:1.2,cycleway:2,pedestrian:3,track:2.5,living_street:4,steps:1.4})[tags.highway]??3;}

export function roadMesh(p,width,heights){if(p.length<2||p.length>500||!Number.isFinite(width)||width<=0||heights.length!==p.length)return null;const vertices=[],indices=[];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.01)continue;const x=-dz/len*width/2,z=dx/len*width/2,k=vertices.length/5,ya=heights[i-1]+.12,yb=heights[i]+.12;vertices.push(a[0]+x,ya,a[1]+z,0,0,a[0]-x,ya,a[1]-z,1,0,b[0]+x,yb,b[1]+z,0,1,b[0]-x,yb,b[1]-z,1,1);indices.push(k,k+1,k+2,k+2,k+1,k+3);}return indices.length?{vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}:null;}

// Median footprint elevation resists individual corner artefacts; not a new measured DTM.
export function buildingGround(poly,read){const points=poly.map(p=>read(...p)).filter(Number.isFinite).sort((a,b)=>a-b);if(!points.length)return null;return points[Math.floor(points.length/2)];}
export function densifyRoad(poly,spacing=4,limit=500){if(poly.length<2||poly.length>limit)return poly;let total=0;for(let i=1;i<poly.length;i++)total+=Math.hypot(poly[i][0]-poly[i-1][0],poly[i][1]-poly[i-1][1]);const step=Math.max(spacing,total/Math.max(1,limit-poly.length)),out=[poly[0]];for(let i=1;i<poly.length;i++){const a=poly[i-1],b=poly[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));for(let j=1;j<=n;j++)out.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);}return out.length<=limit?out:poly;}

export function terrainRoadMesh(p,width,heights){if(p.length<2||p.length!==heights.length)return null;const vertices=[],indices=[];let start=0;while(start<p.length){while(start<p.length&&!Number.isFinite(heights[start]))start++;let end=start;while(end<p.length&&Number.isFinite(heights[end]))end++;if(end-start>=2){const g=roadMesh(p.slice(start,end),width,heights.slice(start,end));if(g){const off=vertices.length/5;for(const v of g.vertices)vertices.push(v);for(const i of g.indices)indices.push(i+off);}}start=end+1;}return indices.length?{vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}:null;}

export function buildingFoundation(poly,read){const points=poly.map(p=>read(...p)).filter(Number.isFinite).sort((a,b)=>a-b);if(!points.length)return null;const y=points[Math.floor(points.length/2)];return {y,depth:Math.min(12,Math.max(0,y-points[0]+.15))};}
