// Cosmetic sprung-body motion: wheels retain their actual contact coordinates.
export type SuspensionPose={pitch:number;roll:number;heave:number;speed:number};
export const initialSuspension=():SuspensionPose=>({pitch:0,roll:0,heave:0,speed:0});
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function suspensionPose(s:SuspensionPose,speed:number,steer:number,dt:number,airborne=false):SuspensionPose{
 if(![s.pitch,s.roll,s.heave,s.speed,speed,steer,dt].every(Number.isFinite))return initialSuspension();
 if(dt<=0)return s;
 const h=Math.min(.1,dt),a=clamp((speed-s.speed)/h,-12,8),lateral=clamp(speed*speed*clamp(steer,-1,1)*.025,-8,8),k=1-Math.exp(-h*7);
 const blend=(a:number,b:number)=>a+(b-a)*k;
 return {pitch:blend(s.pitch,airborne?0:clamp(-a*.0035,-.028,.042)),roll:blend(s.roll,airborne?0:lateral*.0045),heave:blend(s.heave,airborne?0:-Math.min(.018,Math.abs(lateral)*.0015)),speed};
}
