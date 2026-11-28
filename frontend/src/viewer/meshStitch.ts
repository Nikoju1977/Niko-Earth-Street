// Local metric stitching: prior measured triangles have precedence.
// Subtract only near-coplanar coverage; never fabricate faces to fill a gap.
export type V3=[number,number,number];
export type Tri=[V3,V3,V3];
export type Pose={x:number;y:number;z:number;yaw:number};
export type Piece={face:number;weights:[V3,V3,V3];triangle:Tri};
const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a:V3)=>Math.hypot(...a);
const unit=(a:V3):V3=>{const n=norm(a);return n>1e-10?a.map(v=>v/n) as V3:[0,0,0];};
const normal=(t:Tri)=>unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
const area=(t:Tri)=>norm(cross(sub(t[1],t[0]),sub(t[2],t[0])))/2;
export function transform(p:V3,pose:Pose):V3{const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);return [c*p[0]+s*p[2]+pose.x,p[1]+pose.y,-s*p[0]+c*p[2]+pose.z];}
export function alignLandmarks(pairs:{scan:V3;world:V3}[]):{pose:Pose;error:number}{
 if(pairs.length<3||pairs.length>12||pairs.some(p=>![p.scan,p.world].every(a=>Array.isArray(a)&&a.length===3&&a.every(v=>Number.isFinite(v)&&Math.abs(v)<=100))))throw Error("3 à 12 couples de repères métriques requis");
 const avg=(k:"scan"|"world")=>[0,1,2].map(j=>pairs.reduce((s,p)=>s+p[k][j],0)/pairs.length) as V3;
 const a=avg("scan"),b=avg("world");let d=0,e=0,xx=0,zz=0,xz=0;
 for(const p of pairs){const u=sub(p.scan,a),v=sub(p.world,b);d+=u[0]*v[0]+u[2]*v[2];e+=u[2]*v[0]-u[0]*v[2];xx+=u[0]**2;zz+=u[2]**2;xz+=u[0]*u[2];}
 if(xx+zz<.25||(xx*zz-xz*xz)/(xx+zz)**2<.005||Math.hypot(d,e)<.1)throw Error("Repères trop proches ou alignés");
 const yaw=Math.atan2(e,d),q=transform(a,{x:0,y:0,z:0,yaw}),pose={x:b[0]-q[0],y:b[1]-q[1],z:b[2]-q[2],yaw};
 const error=Math.max(...pairs.map(p=>norm(sub(transform(p.scan,pose),p.world))));
 if(error>.12)throw Error("Raccord incohérent : erreur supérieure à 12 cm");
 return {pose,error};
}
const point=(t:Tri,w:V3):V3=>[0,1,2].map(j=>w[0]*t[0][j]+w[1]*t[1][j]+w[2]*t[2][j]) as V3;
function cut(poly:V3[],side:(w:V3)=>number,inside:boolean):V3[]{
 const out:V3[]=[];if(!poly.length)return out;
 for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=side(a),db=side(b),ia=inside?da>=0:da<0,ib=inside?db>=0:db<0;if(ia)out.push(a);if(ia!==ib){const t=da/(da-db);out.push(a.map((v,j)=>v+(b[j]-v)*t) as V3);}}
 return out;
}
function subtract(poly:V3[],t:Tri,old:Tri,n:V3):V3[][]{
 const center=point(t,[1/3,1/3,1/3]);
 if(Math.abs(dot(normal(t),n))<.96||Math.abs(dot(sub(center,old[0]),n))>.045||t.some(p=>Math.abs(dot(sub(p,old[0]),n))>.065))return [poly];
 let remaining=poly;const outside:V3[][]=[];
 for(let i=0;i<3&&remaining.length>=3;i++){const a=old[i],b=old[(i+1)%3],edge=sub(b,a);const side=(w:V3)=>dot(cross(edge,sub(point(t,w),a)),n)+1e-9;const o=cut(remaining,side,false);if(o.length>=3)outside.push(o);remaining=cut(remaining,side,true);}
 // No intersection: avoid needless subdivisions of adjoining faces.
 if(remaining.length<3)return [poly];
 let covered=0;for(let i=1;i+1<remaining.length;i++)covered+=area([point(t,remaining[0]),point(t,remaining[i]),point(t,remaining[i+1])]);
 return covered<1e-9?[poly]:outside;
}
export function stitchTriangles(previous:Tri[],incoming:Tri[],maxFaces=120000):{pieces:Piece[];removed:number}{
 if(previous.length+incoming.length>240000||maxFaces<1)throw Error("Budget d’assemblage dépassé");
 const bins=new Map<string,number[]>(),wide:number[]=[],normals=previous.map(normal);let work=0;
 function keys(t:Tri){const lo=[0,1,2].map(j=>Math.floor(Math.min(...t.map(p=>p[j]))-.07)),hi=[0,1,2].map(j=>Math.floor(Math.max(...t.map(p=>p[j]))+.07));const count=hi.reduce((n,v,j)=>n*(v-lo[j]+1),1);if(count>256)return null;const out:string[]=[];for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++)out.push(x+":"+y+":"+z);return out;}
 previous.forEach((t,i)=>{const k=keys(t);if(!k){wide.push(i);return;}for(const key of k){const list=bins.get(key)??[];list.push(i);bins.set(key,list);}});
 const pieces:Piece[]=[];let removed=0;
 incoming.forEach((t,face)=>{if(area(t)<1e-9)return;const k=keys(t),ids=k?new Set([...wide,...k.flatMap(v=>bins.get(v)??[])]):new Set(previous.map((_,i)=>i));
 let polys:V3[][]=[[[1,0,0],[0,1,0],[0,0,1]]];
 for(const i of ids){if((work+=polys.length)>3000000)throw Error("Assemblage trop dense : réduire la zone ou le maillage");polys=polys.flatMap(p=>subtract(p,t,previous[i],normals[i]));if(polys.length>128)throw Error("Raccord trop complexe");if(!polys.length)break;}
 let kept=0;
 for(const p of polys)for(let i=1;i+1<p.length;i++){const weights:[V3,V3,V3]=[p[0],p[i],p[i+1]],triangle=weights.map(w=>point(t,w)) as Tri;if(area(triangle)<1e-9)continue;kept+=area(triangle);pieces.push({face,weights,triangle});if(pieces.length>maxFaces)throw Error("Budget de triangles dépassé");}
 if(kept<area(t)-1e-8)removed++;
 });
 return {pieces,removed};
}
