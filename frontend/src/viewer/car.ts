// Kinematic low-speed driving model, SI units. No external vehicle assets.
export type CarState={x:number;z:number;yaw:number;speed:number;steer:number};
export type CarInput={throttle:number;steer:number;brake:boolean;boost:boolean};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const approach=(a:number,b:number,d:number)=>a<b?Math.min(b,a+d):Math.max(b,a-d);
export function driveCar(state:CarState,input:CarInput,dt:number,blocked:(x:number,z:number,yaw:number)=>boolean):CarState{
 let s={...state};
 const duration=clamp(Number.isFinite(dt)?dt:0,0,.05);
 const steps=Math.max(1,Math.ceil(duration*120)),h=duration/steps;
 for(let i=0;i<steps;i++){
  const t=clamp(input.throttle,-1,1), turn=clamp(input.steer,-1,1);
  const target=input.brake?0:t>=0?t*(input.boost?27:16):t*5;
  const braking=input.brake||s.speed*target<0||Math.abs(target)<Math.abs(s.speed);
  const speed=approach(s.speed,target,h*(input.brake?10:braking?5:3.4));
  const steer=approach(s.steer,turn,h*4);
  const angle=steer*.52/(1+Math.abs(speed)*.045);
  const yaw=s.yaw-speed/2.65*Math.tan(angle)*h;
  const x=s.x-Math.sin(yaw)*speed*h,z=s.z-Math.cos(yaw)*speed*h;
  if(Math.abs(speed)>0.0001&&blocked(x,z,yaw)){s={...s,speed:0,steer};break;}
  s={x,z,yaw,speed,steer};
 }
 return s;
}
