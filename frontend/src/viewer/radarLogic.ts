// Private local measurement, never uploads physical coordinates or device identifiers.
export type Fix={lat:number;lon:number;accuracy:number;time:number};
// `last` is the distance anchor; `recent` is the latest accepted GPS fix.
export type Trail={cells:string[];distance:number;fixes:number;last:Fix|null;recent?:Fix};
export const emptyTrail=():Trail=>({cells:[],distance:0,fixes:0,last:null});
export function distance(a:{lat:number;lon:number},b:{lat:number;lon:number}){
 const r=Math.PI/180,dy=(b.lat-a.lat)*r,dx=(b.lon-a.lon)*r;
 const h=Math.sin(dy/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dx/2)**2;
 return 12742000*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
export function localCell(lat:number,lon:number){
 // Approximate 100 m projected grid, not a reconstruction or a live traffic feed.
 const x=Math.floor((lon+180)*111320/100),y=Math.floor((lat+90)*111320/100);
 return x+":"+y;
}
export function acceptFix(t:Trail,p:Fix):Trail{
 if(![p.lat,p.lon,p.accuracy,p.time].every(Number.isFinite)||Math.abs(p.lat)>85||Math.abs(p.lon)>180||p.accuracy<0||p.accuracy>35)return t;
 const last=t.last,recent=t.recent??last,seconds=recent?(p.time-recent.time)/1000:0;
 if(recent&&seconds<5)return t;
 const d=last?distance(last,p):0;
 // Speed uses the recent fix, while cumulative distance keeps its own anchor.
 if(recent&&seconds<=120&&distance(recent,p)/seconds>65)return t;
 // Do not turn stationary GPS jitter or a long gap into a travelled route.
 const moved=!!last&&seconds<=120&&d>=Math.max(12,(p.accuracy+last.accuracy)/2);
 const cell=localCell(p.lat,p.lon),cells=t.cells.includes(cell)?t.cells:[...t.cells,cell].slice(-2048);
 return {cells,distance:t.distance+(moved?d:0),fixes:t.fixes+1,last:!last||moved||seconds>120?p:last,recent:p};
}
export function virtualRelative(a:{lat:number;lon:number;heading:number},b:{lat:number;lon:number}){
 const r=Math.PI/180,dl=(b.lon-a.lon)*r,la=a.lat*r,lb=b.lat*r;
 const bearing=Math.atan2(Math.sin(dl)*Math.cos(lb),Math.cos(la)*Math.sin(lb)-Math.sin(la)*Math.cos(lb)*Math.cos(dl))/r;
 const angle=(bearing-a.heading)*r;
 return {distance:distance(a,b),angle};
}

// WGS84 ellipsoidal local tangent plane. All calculations remain float64.
// Horizontal only: the browser's altitude and vertical uncertainty are not inferred.
const A84=6378137,E2=6.6943799901413165e-3,RAD=Math.PI/180;
type GeoPoint={lat:number;lon:number};
function validGeo(p:GeoPoint){return Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;}
function ecef(p:GeoPoint){const phi=p.lat*RAD,lam=p.lon*RAD,s=Math.sin(phi),c=Math.cos(phi),n=A84/Math.sqrt(1-E2*s*s);return [n*c*Math.cos(lam),n*c*Math.sin(lam),n*(1-E2)*s];}
export function localMetric(a:GeoPoint,b:GeoPoint){
 if(!validGeo(a)||!validGeo(b))throw Error("Coordonnées invalides");
 const p=ecef(a),q=ecef(b),dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],phi=a.lat*RAD,lam=a.lon*RAD;
 const east=-Math.sin(lam)*dx+Math.cos(lam)*dy,north=-Math.sin(phi)*Math.cos(lam)*dx-Math.sin(phi)*Math.sin(lam)*dy+Math.cos(phi)*dz;
 return {east,north,distance:Math.hypot(east,north)};
}
export function preciseVirtualRelative(a:GeoPoint&{heading:number},b:GeoPoint){
 if(!Number.isFinite(a.heading))throw Error("Cap invalide");
 // A tangent plane wraps distant or antipodal points back near the origin.
 if(distance(a,b)>2000)throw Error("Position hors portée du radar local");
 const d=localMetric(a,b);return {...d,angle:Math.atan2(d.east,d.north)-a.heading*RAD};
}
export function reportedAccuracy(m:number){
 if(!Number.isFinite(m)||m<=0)return "incertitude inconnue";
 return m<1?"± "+(Math.ceil(m*100-1e-10))+" cm":"± "+(Math.ceil(m*10-1e-10)/10).toFixed(1)+" m";
}
// Import a receiver-provided RTK measurement; cannot authenticate the file or
// establish field accuracy. All coordinates remain in memory, never uploaded.
export type RtkObservation={schema:"niko-rtk-v1";datum:"WGS84";solution:"fixed"|"float"|"single";lat:number;lon:number;horizontal95M:number;timestamp:number};
export function parseRtk(value:unknown,now=Date.now()):RtkObservation{
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Relevé RTK invalide");
 if(!Number.isFinite(now))throw Error("Horodatage courant invalide");
 const p=value as RtkObservation,own=(k:string)=>Object.prototype.hasOwnProperty.call(value,k);
 if(!["schema","datum","solution","lat","lon","horizontal95M","timestamp"].every(own)||p.schema!=="niko-rtk-v1"||p.datum!=="WGS84"||!["fixed","float","single"].includes(p.solution)||!validGeo(p)||!Number.isFinite(p.horizontal95M)||p.horizontal95M<=0||p.horizontal95M>100||!Number.isFinite(p.timestamp)||!Number.isInteger(p.timestamp)||p.timestamp<=0||p.timestamp>now+5000)throw Error("Format, référentiel ou incertitude RTK invalide");
 return {schema:p.schema,datum:p.datum,solution:p.solution,lat:p.lat,lon:p.lon,horizontal95M:p.horizontal95M,timestamp:p.timestamp};
}
export function compareRtk(a:RtkObservation,b:RtkObservation){
 const left=parseRtk(a),right=parseRtk(b);
 if(distance(left,right)>1100)throw Error("Référence locale : distance maximale 1 km");
 const d=localMetric(left,right),uncertainty=left.horizontal95M+right.horizontal95M;
 if(d.distance>1000)throw Error("Référence locale : distance maximale 1 km");
 return {...d,uncertainty,centimetricDeclared:left.solution==="fixed"&&right.solution==="fixed"&&uncertainty<=.01};
}
