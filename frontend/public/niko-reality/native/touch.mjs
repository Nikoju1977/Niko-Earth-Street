export function joystickVector(dx,dy,radius=42,dead=.12){if(![dx,dy,radius,dead].every(Number.isFinite)||radius<=0||dead<0||dead>=1)return {x:0,y:0};const n=Math.hypot(dx,dy);if(n<=radius*dead)return {x:0,y:0};const strength=Math.min(1,(n/radius-dead)/(1-dead));return {x:dx/n*strength,y:-dy/n*strength};}
export function approachVelocity(value,target,dt,rate=7){return value+(target-value)*(1-Math.exp(-Math.max(0,dt)*rate));}
export function motionRate(mode,moving){return moving?(mode==='drive'?3:mode==='fly'?4:9):(mode==='drive'?5:10);}
