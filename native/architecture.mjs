import {inside} from '../geo.mjs';
export const DEFAULT_ROOF=[.48,.46,.43];
export function roofSpec(tags={},p=[],h=7){
 const raw=String(tags['roof:shape']||'').toLowerCase();
 const type=String(tags.building||'');
 const shape=raw==='gabled'||raw==='hipped'||raw==='pyramidal'?raw:!raw&&['house','detached','semidetached_house','residential'].includes(type)&&p.length===4&&h<=12?'gabled':'flat';
 const rh=parseFloat(tags['roof:height']),sourced=tags.source==='IGN BD TOPO'&&Number.isFinite(rh)&&rh>=0&&rh<=Math.min(15,h*.7);const resolved=sourced&&rh<.25?'flat':sourced&&rh>=.25&&!raw&&p.length===4?'gabled':shape;
 return {shape:resolved,rise:resolved==='flat'?0:Math.min(h*(sourced?.7:.45),Number.isFinite(rh)&&rh>0?rh:Math.max(.7,h*.24)),estimated:!raw&&resolved!=='flat',riseSource:sourced?'IGN BD TOPO':'estimé'};
}
export function quadRoof(p,spec,h){
 if(!spec||spec.shape==='flat'||p.length!==4||!Number.isFinite(spec.rise)||spec.rise<=0)return null;
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
 const turns=p.map((_,i)=>cross(p[i],p[(i+1)%4],p[(i+2)%4]));
 if(!turns.every(x=>x>1e-5)&&!turns.every(x=>x< -1e-5))return null;
 const lengths=p.map((a,i)=>Math.hypot(a[0]-p[(i+1)%4][0],a[1]-p[(i+1)%4][1]));
 // Restrict ridges to approximately rectangular quadrilaterals; otherwise preserve flat geometry.
 if(Math.min(...lengths)<1||Math.abs(lengths[0]-lengths[2])>Math.max(lengths[0],lengths[2])*.25||Math.abs(lengths[1]-lengths[3])>Math.max(lengths[1],lengths[3])*.25)return null;
 for(let i=0;i<4;i++){const a=p[i],b=p[(i+1)%4],c=p[(i+2)%4];if(Math.abs((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))>lengths[i]*lengths[(i+1)%4]*.35)return null;}
 const q=lengths[0]>=lengths[1]?p:[p[1],p[2],p[3],p[0]];
 const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],a=mid(q[0],q[3]),b=mid(q[1],q[2]),c=mid(a,b);
 const rise=Math.min(h*(spec.riseSource==='IGN BD TOPO'?.7:.45),spec.rise);
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 const inset=spec.shape==='hipped'?Math.min(.4,Math.min(...lengths)/Math.max(...lengths)/2):0;
 const r0=spec.shape==='pyramidal'?c:mix(a,b,inset),r1=spec.shape==='pyramidal'?c:mix(b,a,inset);
 return {q,r0,r1,rise};
}
export function sampledRoofColor(p,read){
 if(!p||p.length<3)return null;
 const xs=p.map(a=>a[0]),zs=p.map(a=>a[1]),loX=Math.min(...xs),hiX=Math.max(...xs),loZ=Math.min(...zs),hiZ=Math.max(...zs);
 if(hiX-loX<2||hiZ-loZ<2)return null;
 const values=[];
 for(let j=1;j<=5;j++)for(let i=1;i<=5;i++){
  const x=loX+(hiX-loX)*i/6,z=loZ+(hiZ-loZ)*j/6;
  if(!inside(x,z,p))continue;
  const rgb=read(x,z);
  if(rgb&&rgb.length===3&&rgb.every(v=>Number.isFinite(v)&&v>=0&&v<=255))values.push(rgb);
 }
 if(values.length<5)return null;
 return [0,1,2].map(k=>{const a=values.map(v=>v[k]).sort((a,b)=>a-b);return Math.max(.08,Math.min(.95,a[Math.floor(a.length/2)]/255));});
}
export function samplePixels(data,w,h,u,v){
 if(!data||w<1||h<1||u<0||u>=1||v<0||v>=1)return null;
 const k=(Math.floor(v*h)*w+Math.floor(u*w))*4;
 return data[k+3]>=240?[data[k],data[k+1],data[k+2]]:null;
}
