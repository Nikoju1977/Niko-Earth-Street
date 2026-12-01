// Road geometry in local metric coordinates, independent of global tile origin.
export type RoadPoint=[number,number];
export type RoadVertex=[number,number,number];
export function cleanRoadPoints(points:readonly RoadPoint[]):RoadPoint[]{
 if(points.some(p=>p.length!==2||!p.every(Number.isFinite)))return [];
 const out:RoadPoint[]=[];
 for(const p of points){const last=out.at(-1);if(!last||Math.hypot(p[0]-last[0],p[1]-last[1])>=.001)out.push([p[0],p[1]]);}
 return out;
}
export function interiorPortal(p:RoadPoint,ox:number,oz:number,size:number,margin:number){
 if(![...p,ox,oz,size,margin].every(Number.isFinite)||size<=2*margin||margin<0)return false;
 const x=p[0]-ox,z=p[1]-oz;return x>=margin&&z>=margin&&x<=size-margin&&z<=size-margin;
}
export function roadNormal(a:ArrayLike<number>,b:ArrayLike<number>,c:ArrayLike<number>):RoadVertex|null{
 const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
 const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z);
 return Number.isFinite(l)&&l>1e-8?[x/l,y/l,z/l]:null;
}
