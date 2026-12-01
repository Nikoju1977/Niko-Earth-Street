// Original, deterministic sky approximation; RGB values are linear.
export type RGB=[number,number,number];
export type SkySettings={top:RGB;horizon:RGB;ground:RGB;sun:RGB;sunDirection:RGB;clouds:number;day:boolean};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const finiteOr=(v:number,fallback:number)=>Number.isFinite(v)?v:fallback;
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function hash(x:number,y:number){let h=Math.imul(x,374761393)+Math.imul(y,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function noise(x:number,y:number){const ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy,u=a*a*(3-2*a),v=b*b*(3-2*b);return lerp(lerp(hash(ix,iy),hash(ix+1,iy),u),lerp(hash(ix,iy+1),hash(ix+1,iy+1),u),v);}
function fbm(x:number,y:number){return noise(x,y)*.53+noise(x*2.03+13,y*2.03-7)*.27+noise(x*4.11-21,y*4.11+8)*.13+noise(x*8.15,y*8.15)*.07;}
export function skySample(x:number,y:number,z:number,s:SkySettings):RGB{
 const len=Math.hypot(x,y,z);
 if(!Number.isFinite(len)||len<=0){
  return [clamp(finiteOr(s.horizon[0],0)),clamp(finiteOr(s.horizon[1],0)),clamp(finiteOr(s.horizon[2],0))];
 }
 x/=len;y/=len;z/=len;
 const above=Math.max(0,y),f=above**.55;
 const sunDot=x*s.sunDirection[0]+y*s.sunDirection[1]+z*s.sunDirection[2];
 const dot=Number.isFinite(sunDot)?clamp(sunDot):0;
 const scatter=smooth(0,.02,y);
 const horizonGlow=s.day?dot**12*(1-above)*.17*scatter:0;
 const halo=s.day?(dot**95*.16+dot**650*.12)*scatter:0;
 let mask=0,shade=0,cloudRim=0;
 if(y>.025){
  const p=1/Math.max(.15,y+.18),u=x*p*2.9+7,v=z*p*2.9-3;
  const n=fbm(u,v),coverage=clamp(finiteOr(s.clouds,0));
  const threshold=lerp(.75,.27,coverage);
  mask=smooth(threshold,threshold+.18,n)*smooth(.025,.16,y)*Math.min(1,coverage*1.6);
  shade=fbm(u+.12*s.sunDirection[0],v+.12*s.sunDirection[2]);
  // Soft silver lining only around cloud edges toward the sun.
  cloudRim=(1-smooth(threshold+.04,threshold+.22,n))*dot**8*mask;
 }
 const color:RGB=[0,0,0];
 for(let i=0;i<3;i++){
  const base=y>=0?lerp(s.horizon[i],s.top[i],f):lerp(s.horizon[i],s.ground[i],smooth(0,.35,-y));
  const lit=base+s.sun[i]*(horizonGlow+halo);
  const cloud=s.day?lerp(.30,.93,smooth(.26,.70,shade))*(.82+.18*s.sun[i])+cloudRim*.16*s.sun[i]:lerp(.015,.07,shade);
  color[i]=clamp(lerp(lit,cloud,mask));
 }
 return color;
}
