export const SIDES=["north","east","south","west"] as const;
export type Side=typeof SIDES[number];
export type Photos=Partial<Record<Side,HTMLCanvasElement>>;
export type Fix={lat:number;lon:number;altitude:number|null;accuracy:number;vertical:number|null;time:number};
export function validFix(f:Fix){return Number.isFinite(f.lat)&&Math.abs(f.lat)<=90&&Number.isFinite(f.lon)&&Math.abs(f.lon)<=180&&Number.isFinite(f.accuracy)&&f.accuracy>=0&&(f.altitude===null||Number.isFinite(f.altitude))&&(f.vertical===null||Number.isFinite(f.vertical)&&f.vertical>=0)&&Number.isFinite(f.time);}
export function bestFix(fixes:Fix[]){return fixes.filter(validFix).sort((a,b)=>a.accuracy-b.accuracy||(a.vertical??Infinity)-(b.vertical??Infinity)||b.time-a.time)[0]??null;}
export function precision(f:Fix|null){return !f?"absente":f.accuracy<=1&&f.vertical!==null&&f.vertical<=1&&f.altitude!==null?"indication ≤1 m":f.accuracy<=5?"approximative ≤5 m horizontal":"insuffisante";}
export function fromPosition(p:GeolocationPosition):Fix{const c=p.coords;return {lat:c.latitude,lon:c.longitude,altitude:c.altitude,accuracy:c.accuracy,vertical:c.altitudeAccuracy,time:p.timestamp};}
export function quality(data:Uint8ClampedArray,w:number,h:number){if(w<3||h<3||data.length!==w*h*4)throw Error("Invalid frame");const g=new Float32Array(w*h);let sum=0,s=0,s2=0,n=0;for(let i=0;i<g.length;i++){g[i]=.299*data[i*4]+.587*data[i*4+1]+.114*data[i*4+2];sum+=g[i];}for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,v=g[i-1]+g[i+1]+g[i-w]+g[i+w]-4*g[i];s+=v;s2+=v*v;n++;}return {light:sum/g.length,sharpness:Math.max(0,s2/n-(s/n)**2)};}
export function validPhotos(p:Photos){return SIDES.some(k=>!!p[k])&&SIDES.every(k=>!p[k]||(p[k]!.width>0&&p[k]!.width<=1280&&p[k]!.height>0&&p[k]!.height<=1280));}
