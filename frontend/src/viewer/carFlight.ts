// Fictional anti-gravity assist. Altitude is absolute (metres), not relative to changing terrain.
export const FLIGHT_MAX_KMH=221;
export const FLIGHT_MAX_MS=FLIGHT_MAX_KMH/3.6;
export type FlightPhase="takeoff"|"hover"|"landing"|"jump";
export type FlightState={phase:FlightPhase;y:number;vy:number;speed:number};
export const approach=(v:number,target:number,delta:number)=>v<target?Math.min(target,v+delta):Math.max(target,v-delta);
export function verticalFlight(s:FlightState,ground:number,dt:number,up:number,canLand:boolean):FlightState|null{
 const h=Math.max(0,Math.min(.05,dt)),above=s.y-ground;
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
