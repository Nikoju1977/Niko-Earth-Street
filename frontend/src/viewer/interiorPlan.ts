// Synthetic plan, metres, independent of actual building interiors.
export type Rect={x:number;z:number;w:number;d:number};
export const WALLS:Rect[]=[
{x:-4.1,z:0,w:.2,d:10.2},{x:4.1,z:0,w:.2,d:10.2},{x:0,z:-5.1,w:8.4,d:.2},{x:0,z:5.1,w:8.4,d:.2},
{x:0,z:-3.35,w:.16,d:3.3},{x:0,z:1.55,w:.16,d:4.1},
{x:1.15,z:-1.6,w:2.3,d:.16},{x:3.55,z:-1.6,w:1.1,d:.16}
];
export const FURNITURE:Rect[]=[
{x:-2.95,z:2.5,w:1,d:2.2},{x:-1.95,z:2.5,w:.65,d:1.1},
{x:-2.95,z:-3.6,w:1.3,d:1.85},{x:2.8,z:-3.7,w:1.6,d:1.9},
{x:2.85,z:2.6,w:1.35,d:1.2},{x:3.5,z:.2,w:.6,d:1.5}
];
export function walkable(x:number,z:number,r=.28){return [x,z,r].every(Number.isFinite)&&r>=0&&r<=1&&Math.abs(x)<=4-r&&Math.abs(z)<=5-r&&![...WALLS,...FURNITURE].some(q=>Math.abs(x-q.x)<q.w/2+r&&Math.abs(z-q.z)<q.d/2+r);}
export function walkStep(x:number,z:number,dx:number,dz:number){
 if(![x,z,dx,dz].every(Number.isFinite))return {x,z};
 const d=Math.hypot(dx,dz);if(d>5){dx*=5/d;dz*=5/d;}
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.1)),a=dx/n,b=dz/n;
 for(let i=0;i<n;i++){if(walkable(x+a,z+b)){x+=a;z+=b;}else if(walkable(x+a,z))x+=a;else if(walkable(x,z+b))z+=b;}
 return{x,z};
}
