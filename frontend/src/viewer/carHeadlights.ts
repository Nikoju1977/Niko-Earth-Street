import * as THREE from "three";
export type HeadlightMode="auto"|"low"|"high"|"off";
export const HEADLIGHT_MODES=["auto","low","high","off"] as const;
export function nextHeadlightMode(mode:HeadlightMode):HeadlightMode{return HEADLIGHT_MODES[(HEADLIGHT_MODES.indexOf(mode)+1)%HEADLIGHT_MODES.length];}
export function beamSettings(mode:HeadlightMode,night:number,driving:boolean,airborne:boolean){
 const active=driving&&!airborne&&(mode==="low"||mode==="high"||(mode==="auto"&&night>.18));
 const high=mode==="high";
 return {active,high,distance:high?140:65,angle:high?.23:.39,drop:high?.015:.055,intensity:active?(high?2500:1050):0};
}
// Two local, shadow-free spotlights aimed along the vehicle's nose (-Z).
export class CarHeadlights{
 readonly group=new THREE.Group();
 readonly lights:THREE.SpotLight[]=[];
 constructor(){
  for(const x of [-.65,.65]){
   const light=new THREE.SpotLight(0xffefd7,0,65,.39,.45,2);
   light.castShadow=false;light.position.set(x,.65,-2.36);
   this.group.add(light,light.target);this.lights.push(light);
  }
  this.group.visible=false;
 }
 update(mode:HeadlightMode,night:number,driving:boolean,airborne:boolean,damage=0){
  const b=beamSettings(mode,night,driving,airborne);
  this.group.visible=b.active;
  const factor=1-.85*THREE.MathUtils.clamp(Number.isFinite(damage)?damage:0,0,1);
  for(const light of this.lights){
   light.intensity=b.intensity*factor;light.distance=b.distance;light.angle=b.angle;
   light.penumbra=b.high?.35:.60;
   light.target.position.set(light.position.x+(b.high?0:Math.sign(light.position.x)*1.5),light.position.y-b.distance*b.drop,light.position.z-b.distance);
  }
  return b.active;
 }
 dispose(){for(const l of this.lights){l.dispose();l.target.removeFromParent();l.removeFromParent();}this.group.removeFromParent();}
}

// Distinguish rear position lights from brake lights, and daytime running lights from beams.
export function vehicleLampLevels(braking:boolean,beamOn:boolean,damage:number){
 const d=THREE.MathUtils.clamp(Number.isFinite(damage)?damage:0,0,1);
 return {front:(beamOn?3:.28)*(1-.85*d),rear:braking?3:beamOn?.65:.10};
}
