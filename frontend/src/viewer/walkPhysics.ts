// Independent, bounded kinematic locomotion against loaded world collision queries.
// This is not a Rapier rigid-body solver. The collision geometry remains the map footprint.
export type WalkResult={x:number;z:number;hitX:boolean;hitZ:boolean};
export function sweepWalk(x:number,z:number,dx:number,dz:number,clear:(x:number,z:number)=>boolean):WalkResult{
 if(![x,z,dx,dz].every(Number.isFinite))return{x:Number.isFinite(x)?x:0,z:Number.isFinite(z)?z:0,hitX:true,hitZ:true};
 const length=Math.hypot(dx,dz);if(length>2)return{x,z,hitX:true,hitZ:true};
 if(length<1e-8)return{x,z,hitX:false,hitZ:false};
 const n=Math.max(1,Math.ceil(length/.10)),sx=dx/n,sz=dz/n;let hitX=false,hitZ=false;
 // A spawn inside a footprint is handled separately by the existing spawn search.
 // Do not ignore walls just because the starting point is blocked.
 for(let i=0;i<n;i++){
  if(clear(x+sx,z+sz)){x+=sx;z+=sz;continue;}
  if(sx!==0&&clear(x+sx,z))x+=sx;else if(sx!==0)hitX=true;
  if(sz!==0&&clear(x,z+sz))z+=sz;else if(sz!==0)hitZ=true;
 }
 return{x,z,hitX,hitZ};
}
export type JumpState={offset:number;velocity:number;held:boolean};
export const initialJump:JumpState={offset:0,velocity:0,held:false};
export function stepJump(state:JumpState,dt:number,pressed:boolean,groundLoaded:boolean):JumpState{
 if(!groundLoaded||![state.offset,state.velocity,dt].every(Number.isFinite)||dt<0)return{...initialJump,held:pressed};
 dt=Math.min(.05,dt);let offset=Math.max(0,state.offset),velocity=state.velocity;
 if(offset===0&&velocity<=0){velocity=0;if(pressed&&!state.held)velocity=3.8;}
 const next=offset+velocity*dt-.5*9.81*dt*dt;
 velocity-=9.81*dt;
 if(next<=0)return{offset:0,velocity:0,held:pressed};
 return{offset:next,velocity,held:pressed};
}
