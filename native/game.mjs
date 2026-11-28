// Local gameplay, separate from observed geospatial data.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function driveStep(speed,yaw,throttle,steer,brake,dt){
 dt=clamp(dt,0,.1);throttle=clamp(throttle,-1,1);steer=clamp(steer,-1,1);
 const target=brake?0:throttle>=0?throttle*18:throttle*5;
 const rate=brake?14:Math.sign(speed)!==Math.sign(target)&&Math.abs(speed)>.1?10:Math.abs(target)<Math.abs(speed)?4:6;
 const next=speed+clamp(target-speed,-rate*dt,rate*dt);
 const turn=steer*1.35*Math.min(1,Math.abs(next)/3)*Math.sign(next)*dt;
 return {speed:next,yaw:yaw-turn,vx:-Math.sin(yaw-turn)*next,vz:-Math.cos(yaw-turn)*next};
}
export function cameraBob(phase,speed,dt){
 const blend=clamp(speed/1.8,0,1);
 return {phase:(phase+dt*10*blend)%(2*Math.PI),offset:Math.sin(phase)*.045*blend};
}
export function chaseEye(x,z,y,yaw,blocked,heightAt){
 const dx=Math.sin(yaw),dz=Math.cos(yaw);let d=0;
 for(let k=.25;k<=5;k+=.25){if(blocked(x,z,x+dx*k,z+dz*k))break;d=k;}
 const cx=x+dx*d,cz=z+dz*d,ground=heightAt(cx,cz);
 return {eye:[cx,Math.max(y+2.7,Number.isFinite(ground)?ground+2.7:y+2.7),cz],distance:d};
}
export function vehicleMesh(x,y,z,yaw){
 const vertices=[],indices=[],c=Math.cos(yaw),s=Math.sin(yaw);
 const box=(cx,cy,cz,w,h,l)=>{const k=vertices.length/5;for(const [a,b,d] of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]){
 const u=cx+a*w/2,v=cz+d*l/2;vertices.push(x+c*u+s*v,y+cy+b*h/2,z-s*u+c*v,0,0);
 }for(const j of [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5])indices.push(k+j);};
 box(0,.58,0,1.8,.72,4.2);box(0,1.13,.25,1.52,.62,2.1);
 for(const a of [-1,1])for(const b of [-1,1])box(a*.88,.33,b*1.3,.28,.66,.68);
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}
