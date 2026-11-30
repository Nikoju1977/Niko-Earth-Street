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
