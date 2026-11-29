// Original procedural wheel geometry. All dimensions in metres; axle is X.
import * as THREE from "three";
import type {GarageProfile} from "./garageProfile";
export const WHEEL_RADIUS=.34;
export const WHEEL_STYLES:Record<GarageProfile["chassis"],number>={classic:5,sport:7,suv:6,roadster:5,rally:10,pickup:6,gt:10,electric:5};
export const TYRE_PROFILE:readonly (readonly [number,number])[]=[
 [.229,-.12],[.27,-.128],[.302,-.125],[.326,-.102],[.34,-.077],[.34,.077],[.326,.102],[.302,.125],[.27,.128],[.229,.12],[.229,-.12]
];
export const RIM_PROFILE:readonly (readonly [number,number])[]=[
 [.197,-.112],[.231,-.112],[.231,.112],[.197,.112],[.197,-.112]
];
function lathe(profile:readonly (readonly [number,number])[],segments:number){
 const g=new THREE.LatheGeometry(profile.map(([r,a])=>new THREE.Vector2(r,a)),segments);
 g.rotateZ(Math.PI/2);return g;
}
export function makeWheelGeometry(){
 const tyre=lathe(TYRE_PROFILE,40),barrel=lathe(RIM_PROFILE,32);
 const disc=new THREE.RingGeometry(.067,.174,32);disc.rotateY(Math.PI/2);
 return {tyre,barrel,disc};
}
export function wheelSpokeAngles(chassis:GarageProfile["chassis"]){
 const n=WHEEL_STYLES[chassis];return Array.from({length:n},(_,i)=>i*Math.PI*2/n);
}
