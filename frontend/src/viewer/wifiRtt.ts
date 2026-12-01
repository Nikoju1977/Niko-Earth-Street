import type {RadioEstimate} from "./gpsWifi";
const M=111195,dl=(a:number,b:number)=>(a-b+540)%360-180;
type Range={alias:string;lat:number;lon:number;accuracy:number;dh:number;distance:number;sigma:number};
export function solveRtt(raw:unknown,now=Date.now()):RadioEstimate{
 const d=raw as {version?:string;time?:number;ranges?:Range[]};
 if(!d||d.version!=="niko-rtt-v1"||typeof d.time!=="number"||!Number.isFinite(d.time)||now-d.time>60000||d.time-now>5000||!Array.isArray(d.ranges)||d.ranges.length<3||d.ranges.length>8)throw Error("Relevé RTT récent et 3 à 8 bornes requis");
 const ids=new Set<string>();
 for(const a of d.ranges){if(!a||typeof a.alias!=="string"||!/^[-_a-zA-Z0-9]{1,32}$/.test(a.alias)||ids.has(a.alias)||![a.lat,a.lon,a.accuracy,a.dh,a.distance,a.sigma].every(Number.isFinite)||Math.abs(a.lat)>85||Math.abs(a.lon)>180||a.accuracy<.2||a.accuracy>10||Math.abs(a.dh)>10||a.distance<=Math.abs(a.dh)||a.distance>100||a.sigma<.5||a.sigma>10)throw Error("Distance ou référence RTT invalide");ids.add(a.alias);}
 const base=d.ranges[0],scale=M*Math.cos(base.lat*Math.PI/180);
 const pts=d.ranges.map(a=>({x:dl(a.lon,base.lon)*scale,y:(a.lat-base.lat)*M,r:Math.sqrt(a.distance**2-a.dh**2),u:Math.max(.5,a.accuracy+a.sigma*a.distance/Math.sqrt(a.distance**2-a.dh**2))}));
 if(pts.some(p=>Math.hypot(p.x,p.y)>200||p.u>20))throw Error("Géométrie RTT hors limites");
 const cx=pts.reduce((s,p)=>s+p.x,0)/pts.length,cy=pts.reduce((s,p)=>s+p.y,0)/pts.length;
 const xx=pts.reduce((s,p)=>s+(p.x-cx)**2,0),yy=pts.reduce((s,p)=>s+(p.y-cy)**2,0),xy=pts.reduce((s,p)=>s+(p.x-cx)*(p.y-cy),0);
 if(xx+yy<4||(xx*yy-xy*xy)/(xx+yy)**2<.015)throw Error("Bornes RTT colinéaires ou trop proches");
 let x=pts.reduce((s,p)=>s+p.x,0)/pts.length,y=pts.reduce((s,p)=>s+p.y,0)/pts.length;
 let aa=0,bb=0,cc=0;
 for(let i=0;i<30;i++){aa=bb=cc=0;let gx=0,gy=0;
 for(const p of pts){const dx=x-p.x,dy=y-p.y,len=Math.max(.001,Math.hypot(dx,dy)),e=len-p.r,w=1/(p.u*p.u),u=dx/len,v=dy/len;aa+=w*u*u;bb+=w*u*v;cc+=w*v*v;gx+=w*u*e;gy+=w*v*e;}
 const det=aa*cc-bb*bb;if(det<1e-10||det/((aa+cc)**2)<.015)throw Error("Bornes RTT mal réparties");
 const sx=(cc*gx-bb*gy)/det,sy=(aa*gy-bb*gx)/det;x-=sx;y-=sy;if(Math.hypot(sx,sy)<.001)break;
 }
 // Reject extrapolated and degenerate solutions, never report theoretical centimetres.
 if(!Number.isFinite(x)||!Number.isFinite(y)||Math.hypot(x,y)>150)throw Error("Position RTT instable");
 const residual=Math.sqrt(pts.reduce((s,p)=>s+(Math.hypot(x-p.x,y-p.y)-p.r)**2,0)/pts.length);
 if(residual>Math.max(3,2*Math.max(...pts.map(p=>p.u))))throw Error("Distances RTT incohérentes");
 const det=aa*cc-bb*bb,accuracy=Math.max(2,2*Math.sqrt((aa+cc)/det),residual,...d.ranges.map(a=>a.accuracy));
 if(!Number.isFinite(accuracy)||accuracy>25)throw Error("Incertitude RTT excessive");
 return {lat:base.lat+y/M,lon:(base.lon+x/scale+540)%360-180,accuracy,matches:pts.length,score:residual};
}
