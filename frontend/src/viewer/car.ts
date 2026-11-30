// Fictional 7.0 L V8 restomod, SI units. Torque map is a design target, not dyno data.
export const V8={mass:1680,wheelRadius:.34,wheelbase:2.74,finalDrive:3.73,efficiency:.85,idle:850,redline:6500,gears:[2.97,2.07,1.43,1,0.84,0.57],reverse:2.9,cdA:.83,rolling:.014};
const curve=[[850,360],[1500,510],[2500,680],[3500,810],[4500,850],[5000,835],[6000,770],[6500,675]];
export type CarState={x:number;z:number;yaw:number;speed:number;steer:number;rpm:number;gear:number;shift:number;slip:number};
export type CarInput={throttle:number;steer:number;brake:boolean;boost:boolean};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const approach=(a:number,b:number,d:number)=>a<b?Math.min(b,a+d):Math.max(b,a-d);
const safeYaw=(y:number)=>Math.abs(y)>=1e4?Math.atan2(Math.sin(y),Math.cos(y)):y;
export const initialDrive={rpm:V8.idle,gear:1,shift:0,slip:0};
export function engineTorque(rpm:number){const r=clamp(Number.isFinite(rpm)?rpm:V8.idle,V8.idle,V8.redline);for(let i=1;i<curve.length;i++){const [x,y]=curve[i], [a,b]=curve[i-1];if(r<=x)return b+(y-b)*(r-a)/(x-a);}return curve[curve.length-1][1];}
export function driveCar(state:CarState,input:CarInput,dt:number,blocked:(x:number,z:number,yaw:number)=>boolean,onImpact?:(speed:number,x:number,z:number,yaw:number)=>void):CarState{
 let s={...state};
 if(!Number.isFinite(s.speed)||!Number.isFinite(s.rpm)||!Number.isFinite(s.steer)||!Number.isFinite(s.shift)||!Number.isFinite(s.slip)||!Number.isInteger(s.gear)||s.gear===0||s.gear< -1||s.gear>6)s={...s,speed:0,steer:0,...initialDrive};
 if(![s.x,s.z,s.yaw].every(Number.isFinite))return {...s,x:0,z:0,yaw:0,speed:0,steer:0,...initialDrive};
 s={...s,speed:clamp(s.speed,-6,61.1),rpm:clamp(s.rpm,V8.idle,V8.redline),steer:clamp(s.steer,-1,1),shift:clamp(s.shift,0,.22),slip:clamp(s.slip,0,1)};
 if(Math.abs(s.yaw)>=1e4)s={...s,yaw:safeYaw(s.yaw)};
 const duration=clamp(Number.isFinite(dt)?dt:0,0,.05);
 const steps=Math.max(1,Math.ceil(duration*120)),h=duration/steps;
 for(let i=0;i<steps;i++){
  const t=clamp(Number.isFinite(input.throttle)?input.throttle:0,-1,1), turn=clamp(Number.isFinite(input.steer)?input.steer:0,-1,1);
  const opposite=Math.abs(s.speed)>.25&&t*s.speed<0;
  let gear=s.gear,shift=Math.max(0,s.shift-h);
  if(Math.abs(s.speed)<.25&&t<-.05&&!input.brake)gear=-1;
  else if(Math.abs(s.speed)<.25&&t>.05&&gear<0)gear=1;
  const ratio=(g:number)=> (g<0?V8.reverse:V8.gears[g-1])*V8.finalDrive;
  const rpmAt=(g:number)=>Math.abs(s.speed)/V8.wheelRadius*ratio(g)*60/(2*Math.PI);
  if(gear>0&&shift===0){
   if(rpmAt(gear)>6100&&gear<6){gear++;shift=.22;}
   else if(gear>1&&rpmAt(gear)<1900&&rpmAt(gear-1)<5500){gear--;shift=.18;}
  }
  const throttle=input.brake||opposite?0:Math.abs(t);
  const coupled=rpmAt(gear);
  const rpmGoal=clamp(Math.max(V8.idle,coupled,V8.idle+throttle*1900*(1-clamp(Math.abs(s.speed)/9,0,1))),V8.idle,V8.redline);
  const rpm=approach(s.rpm,rpmGoal,h*6500);
  const requested=shift>0||coupled>V8.redline?0:engineTorque(rpm)*throttle*ratio(gear)*V8.efficiency/V8.wheelRadius;
  const steer=approach(s.steer,turn,h*3.4);
  const rawAngle=steer*.51/(1+Math.abs(s.speed)*.05);
  const curvatureLimit=9.81*.85/Math.max(1,s.speed*s.speed);
  const curvature=clamp(Math.tan(rawAngle)/V8.wheelbase,-curvatureLimit,curvatureLimit);
  const lateral=s.speed*s.speed*curvature;
  const grip=V8.mass*9.81*(input.boost?1.12:1.04)*.60*Math.sqrt(Math.max(.12,1-(lateral/(9.81*1.04))**2));
  const traction=Math.min(requested,grip);
  const slip=requested>1?clamp((requested-traction)/requested,0,1):0;
  const direction=gear<0?-1:1;
  const resist=.5*1.225*V8.cdA*s.speed*Math.abs(s.speed)+V8.mass*9.81*V8.rolling*Math.sign(s.speed);
  let speed=s.speed;
  if(input.brake||opposite)speed=approach(speed,0,h*(input.brake?9.5:6.5));
  else if(throttle<.025)speed=approach(speed,0,h*(Math.abs(resist)/V8.mass+.65));
  else speed=clamp(speed+(direction*traction-resist)/V8.mass*h,-6,61.1);
  const yaw=s.yaw-speed*curvature*h;
  const x=s.x-Math.sin(yaw)*speed*h,z=s.z-Math.cos(yaw)*speed*h;
  if(Math.abs(speed)>0.0001&&blocked(x,z,yaw)){onImpact?.(speed,x,z,yaw);s={...s,speed:0,steer,rpm:V8.idle,gear:1,shift:0,slip:0};break;}
  s={x,z,yaw,speed,steer,rpm,gear,shift,slip};
 }
 return s;
}
