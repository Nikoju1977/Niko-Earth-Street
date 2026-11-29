// WGS84 ellipsoid / local East-North-Up. No network operations.
import type {Fix} from "./realityFix";
const A=6378137,E2=6.6943799901413165e-3,R=Math.PI/180;
export type Calibration={heading:number;phoneX:number;phoneZ:number;phoneHeight:number;floorOffset:number};
export const initialCalibration:Calibration={heading:0,phoneX:0,phoneZ:0,phoneHeight:1.5,floorOffset:0};
export function validCalibration(c:Calibration,w:number,d:number,h:number){return Object.values(c).every(Number.isFinite)&&c.heading>=0&&c.heading<360&&Math.abs(c.phoneX)<=w/2&&Math.abs(c.phoneZ)<=d/2&&c.phoneHeight>=0&&c.phoneHeight<=h&&Math.abs(c.floorOffset)<=30;}
export function enu(x:number,y:number,z:number,c:Calibration){const a=c.heading*R,dx=x-c.phoneX,dz=z-c.phoneZ;return {east:dx*Math.cos(a)-dz*Math.sin(a),north:-dx*Math.sin(a)-dz*Math.cos(a),up:y-c.phoneHeight};}
export function localWgs84(f:Fix,c:Calibration,x:number,y:number,z:number){
 const lat=f.lat*R,lon=f.lon*R,h=f.altitude??0,n=A/Math.sqrt(1-E2*Math.sin(lat)**2),v=enu(x,y,z,c);
 const sl=Math.sin(lat),cl=Math.cos(lat),so=Math.sin(lon),co=Math.cos(lon);
 const X=(n+h)*cl*co-so*v.east-sl*co*v.north+cl*co*v.up;
 const Y=(n+h)*cl*so+co*v.east-sl*so*v.north+cl*so*v.up;
 const Z=(n*(1-E2)+h)*sl+cl*v.north+sl*v.up;
 const p=Math.hypot(X,Y);let phi=Math.atan2(Z,p*(1-E2));
 for(let k=0;k<8;k++){const n=A/Math.sqrt(1-E2*Math.sin(phi)**2);phi=Math.atan2(Z+E2*n*Math.sin(phi),p);}
 const radius=A/Math.sqrt(1-E2*Math.sin(phi)**2);
 const alt=Math.abs(Math.cos(phi))>1e-8?p/Math.cos(phi)-radius:Math.abs(Z)-radius*(1-E2);
 return {lat:phi/R,lon:Math.atan2(Y,X)/R,altitude:f.altitude===null?null:alt};
}
export function horizontalDistance(a:{lat:number;lon:number},b:{lat:number;lon:number}){const lat=(a.lat+b.lat)*R/2,s=Math.sin(lat),n=A/Math.sqrt(1-E2*s*s),m=A*(1-E2)/Math.pow(1-E2*s*s,1.5);const dl=((b.lon-a.lon+540)%360-180)*R;return Math.hypot((b.lat-a.lat)*R*m,dl*n*Math.cos(lat));}
export function footprint(f:Fix,c:Calibration,w:number,d:number){return [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([x,z])=>localWgs84(f,c,x,0,z));}

export type VerticalAnchor={groundEllipsoid?:number;verticalAccuracy?:number;mapGroundAltitude?:number;datumOffset?:number};
/** The supplied offset is h(ellipsoid) minus H(map datum), not a guessed geoid correction. */
export function verticalAnchor(f:Fix,c:Calibration,datumOffset?:number):VerticalAnchor{
 if(f.altitude===null||!Number.isFinite(f.altitude)||!Number.isFinite(c.phoneHeight)||c.phoneHeight<0||c.phoneHeight>6)return {};
 const groundEllipsoid=f.altitude-c.phoneHeight;if(Math.abs(groundEllipsoid)>12000)return {};
 const verticalAccuracy=f.vertical!==null&&Number.isFinite(f.vertical)&&f.vertical>=0?f.vertical:undefined;
 const out:VerticalAnchor={groundEllipsoid,verticalAccuracy};
 if(datumOffset!==undefined){if(!Number.isFinite(datumOffset)||Math.abs(datumOffset)>200)throw Error("Correction de référentiel altimétrique invalide");if(verticalAccuracy===undefined||verticalAccuracy>5)throw Error("Altitude GPS trop incertaine pour un placement absolu (±5 m maximum)");out.datumOffset=datumOffset;out.mapGroundAltitude=groundEllipsoid-datumOffset;}
 return out;
}
export function verticalPlacement(a:VerticalAnchor&{floorOffset?:number},terrain:number|null){
 if(terrain===null||!Number.isFinite(terrain))return null;
 if(a.mapGroundAltitude!==undefined&&Number.isFinite(a.mapGroundAltitude)&&a.verticalAccuracy!==undefined&&a.verticalAccuracy<=5)return a.mapGroundAltitude;
 return terrain+(a.floorOffset??0);
}
