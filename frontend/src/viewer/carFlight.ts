// Fictional anti-gravity assist. Altitude is absolute (metres), not relative to changing terrain.
export const FLIGHT_MAX_KMH=221;
export const FLIGHT_MAX_MS=FLIGHT_MAX_KMH/3.6;
export type FlightPhase="takeoff"|"hover"|"landing"|"jump";
export type FlightState={phase:FlightPhase;y:number;vy:number;speed:number};
export const approach=(v:number,target:number,delta:number)=>v<target?Math.min(target,v+delta):Math.max(target,v-delta);
export function verticalFlight(s:FlightState,ground:number,dt:number,up:number,canLand:boolean):FlightState|null{
 // Ignore invalid terrain samples without forcing a landing or corrupting flight state.
 if(!Number.isFinite(ground))return s;
 // Zero, negative or non-finite elapsed time must not advance flight or trigger a landing.
 if(!Number.isFinite(dt)||dt<=0)return s;
 s={...s,y:Number.isFinite(s.y)?s.y:ground+8,vy:Number.isFinite(s.vy)?s.vy:0,speed:Number.isFinite(s.speed)?s.speed:0};
 s.speed=Math.max(0,Math.min(FLIGHT_MAX_MS,s.speed));
 const h=Math.min(.05,dt),above=s.y-ground;
 up=Number.isFinite(up)?up:0;
 let phase=s.phase,vy=s.vy;
 if(phase==="jump"){vy-=9.81*h;if(s.y+vy*h<=ground){if(canLand)return null;return {...s,phase:"takeoff",y:Math.max(s.y,ground),vy:0};}return {...s,y:s.y+vy*h,vy};}
 if(phase==="landing"&&!canLand){phase="hover";vy=Math.max(0,vy);}
 if(phase==="takeoff"&&above>=8)phase="hover";
 const goal=phase==="takeoff"?7:phase==="landing"?-Math.min(4,Math.max(.35,above*1.1)):Math.max(-1,Math.min(1,up))*12;
 vy=approach(vy,goal,14*h);
 let y=s.y+vy*h;
 if(phase==="landing"&&y-ground<=.10)return null;
 const min=ground+(phase==="landing"?0:phase==="takeoff"?0:5);
 if(y<min){y=min;vy=Math.max(0,vy);}
 if(y>ground+220){y=ground+220;vy=Math.min(0,vy);}
 return {...s,phase,y,vy};
}
