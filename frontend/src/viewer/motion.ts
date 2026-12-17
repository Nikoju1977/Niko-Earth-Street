/** Bounded radial joystick and device-aware rendering budgets. */
export type GraphicsMode = "auto" | "smooth" | "detail";
const RENDER_SCALE = [1,.85,.7,.58,.48];
// Mobile Auto renders below the CSS grid under load. Keep more edge samples
// without changing its peak pixel cap or the dedicated Fluidité preset.
const MOBILE_AUTO_SCALE = [1,.9,.78,.67,.57];
export function stick(x:number,y:number,dead=0.12): {x:number;y:number} {
  if(!Number.isFinite(x)||!Number.isFinite(y))return {x:0,y:0};
  dead=Number.isFinite(dead)?Math.max(0,Math.min(.95,dead)):.12;
  const r=Math.hypot(x,y);
  if(r<=dead)return {x:0,y:0};
  if(Number.isFinite(r)){
    const m=Math.min(1,(r-dead)/(1-dead));
    return {x:x/r*m,y:y/r*m};
  }
  // hypot overflowed for finite extreme inputs; normalize from a scaled copy.
  const s=Math.max(Math.abs(x),Math.abs(y));
  const nx=x/s,ny=y/s;
  const rn=Math.hypot(nx,ny);
  return {x:nx/rn,y:ny/rn};
}
export function damping(dt:number,rate:number){return 1-Math.exp(-Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0))*Math.max(0,Number.isFinite(rate)?rate:0));}
export function renderBudget(w:number,h:number,dpr:number,mode:GraphicsMode,level:number,mobile:boolean){
  const maxPixels=mobile?(mode==="detail"?1600000:1050000):3600000;
  w=Number.isFinite(w)&&w>0?w:1;h=Number.isFinite(h)&&h>0?h:1;dpr=Number.isFinite(dpr)&&dpr>0?dpr:1;level=Number.isFinite(level)?level:0;
  const cap=mode==="smooth"?1:mode==="detail"?2:mobile?1.15:1.75;
  const factors=mobile&&mode==="auto"?MOBILE_AUTO_SCALE:RENDER_SCALE;
  const area=w*h;
  // Avoid w*h overflowing for finite extreme dimensions, which would zero the budget.
  const budget=Number.isFinite(area)?Math.sqrt(maxPixels/Math.max(1,area)):Math.sqrt(maxPixels/w)/Math.sqrt(h);
  const base=Math.min(Math.max(1,dpr),cap,budget);
  const ratio=Math.max(0,Math.min(budget,base*(factors[Math.min(4,Math.max(0,Math.round(level)))]??1)));
  return {ratio,shadow:(!mobile||mode==="detail")&&level<(mode==="smooth"?1:mode==="detail"?3:2)};
}

/** Photo and shadow budgets stay bounded independently of screen resolution. */
export function visualBudget(mode:GraphicsMode,level:number,mobile:boolean){
 const q=Math.max(0,Math.min(4,Number.isFinite(level)?Math.round(level):0));
 const reduced=mode==="smooth"||q>=2;
 return {
  centre:reduced?1024:2048,
  neighbour:reduced?512:1024,
  tiles:mobile?(q>=3?3:5):(q>=3?5:9),
  shadowExtent:mobile?24:32,
  anisotropy:mobile?(q>=2?2:4):(q>=2?4:8)
 };
}

// Retain higher-resolution neighbours at full quality to avoid repeated downloads.
// Under memory pressure, actually reduce resident texture resolution.
export function residentPhotoSize(current:number,requested:number,centreBudget:number){
 if(![512,1024,2048].includes(current)||![512,1024,2048].includes(requested)||![1024,2048].includes(centreBudget))throw RangeError("Invalid photo budget");
 return centreBudget<=1024?Math.min(current,requested):current;
}
export function photoTextureBytes(size:number){
 if(![512,1024,2048].includes(size))throw RangeError("Invalid photo size");
 let bytes=0;for(let n=size;n>=1;n=Math.floor(n/2))bytes+=n*n*4;return bytes;
}

/** Preserve sharp metric road meshes at street height; aerial views can use the actual orthophoto. */
export function showSurfaceRoad(photoSize:number,altitude:number):boolean {
 return !Number.isFinite(altitude)||altitude<45||photoSize<2048;
}

/** Reduce canopy geometry under load without changing tree positions or collision data. */
export function canopyTier(mode:GraphicsMode,level:number,lod:"detail"|"coarse",fly:boolean):"detail"|"coarse"|"minimal"{
 const q=Number.isFinite(level)?Math.max(0,Math.min(4,level)):4;
 if(mode==="smooth"||q>=3)return "minimal";
 if(fly||lod==="coarse"||q>=2)return "coarse";
 return "detail";
}
export function detailedCanopy(mode:GraphicsMode,level:number,lod:"detail"|"coarse",fly:boolean):boolean{
 return canopyTier(mode,level,lod,fly)==="detail";
}
