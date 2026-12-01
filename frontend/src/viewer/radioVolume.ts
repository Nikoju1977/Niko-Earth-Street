import type {Point} from "./depthCloud";
type Range={alias:string;x:number;y:number;z:number;accuracy:number;distance:number;sigma:number};
export type RadioPosition3D={point:Point;uncertainty:number;residual:number;matches:number;time:number};
const norm=(a:number[])=>Math.hypot(...a);
function solve(a:number[][],b:number[]):Point{
 const m=a.map((r,i)=>[...r,b[i]]),scale=Math.max(...a.flat().map(Math.abs));if(!scale)throw Error("Bornes mal réparties");
 for(let i=0;i<3;i++){let p=i;for(let j=i+1;j<3;j++)if(Math.abs(m[j][i])>Math.abs(m[p][i]))p=j;
 if(Math.abs(m[p][i])<scale*.015)throw Error("Géométrie radio dégénérée : répartissez les bornes sur plusieurs hauteurs");
 [m[i],m[p]]=[m[p],m[i]];const q=m[i][i];for(let k=i;k<4;k++)m[i][k]/=q;
 for(let j=0;j<3;j++)if(j!==i){const f=m[j][i];for(let k=i;k<4;k++)m[j][k]-=f*m[i][k];}}
 return m.map(r=>r[3]) as Point;
}
export function solveRadioVolume(raw:unknown,now=Date.now()):RadioPosition3D{
 const d=raw as {version?:string;time?:number;ranges?:Range[]};
 if(!d||d.version!=="niko-rtt-local-3d-v1"||typeof d.time!=="number"||!Number.isFinite(d.time)||d.time>now+5000||now-d.time>300000||!Array.isArray(d.ranges)||d.ranges.length<4||d.ranges.length>8)throw Error("Relevé RTT 3D récent (5 min), 4 à 8 bornes étalonnées requis");
 const ranges=d.ranges;
 const aliases=new Set<string>(),pts:Point[]=[],weights:number[]=[];
 for(const a of ranges){if(!a||typeof a.alias!=="string"||!/^[-_a-zA-Z0-9]{1,32}$/.test(a.alias)||aliases.has(a.alias)||![a.x,a.y,a.z,a.accuracy,a.distance,a.sigma].every(Number.isFinite)||Math.abs(a.x)>15||Math.abs(a.z)>15||a.y<0||a.y>6||a.accuracy<.1||a.accuracy>5||a.distance<=0||a.distance>60||a.sigma<.5||a.sigma>10)throw Error("Borne RTT locale invalide");aliases.add(a.alias);pts.push([a.x,a.y,a.z]);weights.push(1/(a.accuracy+a.sigma)**2);}
 // Check surveyed anchors span three dimensions; reject coplanar geometry.
 const mean=pts[0],cov=Array.from({length:3},()=>[0,0,0]);
 for(const p of pts.slice(1))for(let i=0;i<3;i++)for(let j=0;j<3;j++)cov[i][j]+=(p[i]-mean[i])*(p[j]-mean[j]);
 solve(cov,[1,1,1]);
 let point=pts.reduce((s,p)=>s.map((v,i)=>v+p[i]/pts.length) as Point,[0,0,0] as Point),h:number[][]=[];
 for(let k=0;k<30;k++){h=Array.from({length:3},()=>[0,0,0]);const g=[0,0,0];
 for(let i=0;i<pts.length;i++){const delta=point.map((v,j)=>v-pts[i][j]),dist=Math.max(.001,norm(delta)),u=delta.map(v=>v/dist),err=dist-ranges[i].distance,w=weights[i];
 for(let j=0;j<3;j++){g[j]+=w*u[j]*err;for(let l=0;l<3;l++)h[j][l]+=w*u[j]*u[l];}}
 const step=solve(h,g);if(norm(step)>10)throw Error("Recalage RTT instable");point=point.map((v,i)=>v-step[i]) as Point;if(norm(step)<.001)break;}
 if(!point.every(Number.isFinite)||Math.abs(point[0])>15||Math.abs(point[2])>15||point[1]<0||point[1]>6)throw Error("Position hors du référentiel local");
 const residual=Math.sqrt(pts.reduce((sum,p,i)=>sum+(norm(point.map((v,j)=>v-p[j]))-ranges[i].distance)**2,0)/pts.length);
 if(residual>2)throw Error("Distances RTT incohérentes : répétez la mesure");
 const inverseTrace=[0,1,2].reduce((sum,i)=>sum+solve(h,[0,1,2].map(j=>i===j?1:0))[i],0),uncertainty=Math.max(1.5,2*Math.sqrt(inverseTrace),residual,...ranges.map(a=>a.accuracy));
 if(!Number.isFinite(uncertainty)||uncertainty>6)throw Error("Incertitude 3D excessive");
 return {point,uncertainty,residual,matches:pts.length,time:d.time};
}
export function radioVisitCells(samples:RadioPosition3D[],step=2){
 if(!Number.isFinite(step)||step<1||step>5||samples.length>64)throw Error("Limites radio invalides");
 return new Set(samples.map(s=>s.point.map(v=>Math.floor(v/step)).join(":"))).size;
}
