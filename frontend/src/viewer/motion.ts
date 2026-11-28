/** Bounded radial joystick and device-aware rendering budgets. */
export type GraphicsMode = "auto" | "smooth" | "detail";
export function stick(x:number,y:number,dead=0.12): {x:number;y:number} {
  if(!Number.isFinite(x)||!Number.isFinite(y))return {x:0,y:0};
  const r=Math.hypot(x,y);
  if(r<=dead)return {x:0,y:0};
  const m=Math.min(1,(r-dead)/(1-dead));
  return {x:x/r*m,y:y/r*m};
}
export function damping(dt:number,rate:number){return 1-Math.exp(-Math.max(0,Math.min(.1,dt))*rate);}
export function renderBudget(w:number,h:number,dpr:number,mode:GraphicsMode,level:number,mobile:boolean){
  const maxPixels=mobile?1600000:3600000;
  const cap=mode==="smooth"?1:mode==="detail"?2:mobile?1.35:1.75;
  const factors=[1,.85,.7,.58,.48];
  const base=Math.min(Math.max(1,dpr),cap,Math.sqrt(maxPixels/Math.max(1,w*h)));
  const ratio=Math.max(.35,base*(factors[Math.min(4,Math.max(0,Math.round(level)))]??1));
  return {ratio,shadow:level<(mode==="smooth"?1:mode==="detail"?3:2)};
}
