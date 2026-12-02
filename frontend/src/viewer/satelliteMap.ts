export type Source="ign"|"nasa";
export function mapPoint(lat:number,lon:number,z:number){const n=2**z,r=Math.max(-85.05112878,Math.min(85.05112878,lat))*Math.PI/180;return {x:(lon+180)/360*n,y:Math.max(0,Math.min(n-1e-8,(1-Math.asinh(Math.tan(r))/Math.PI)/2*n))};}
export function mapCoordinates(x:number,y:number,z:number){const n=2**z;return {lat:Math.atan(Math.sinh(Math.PI*(1-2*Math.max(0,Math.min(n,y))/n)))*180/Math.PI,lon:((x/n*360)%360+360)%360-180};}
export function tileImage(source:Source,z:number,x:number,y:number){const n=2**z;if(!Number.isInteger(z)||z<0||z>(source==="ign"?19:8)||!Number.isInteger(x)||!Number.isInteger(y)||y<0||y>=n)return null;x=((x%n)+n)%n;return source==="ign"?"https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image%2Fjpeg&TILEMATRIXSET=PM&TILEMATRIX="+z+"&TILEROW="+y+"&TILECOL="+x:"https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/"+z+"/"+y+"/"+x+".jpeg";}
export function imageryGrid(lat:number,lon:number,z:number,width:number,height:number,source:Source){const p=mapPoint(lat,lon,z),cols=Math.min(9,Math.ceil(width/512)+1),rows=Math.min(7,Math.ceil(height/512)+1),out:{key:string;url:string;left:number;top:number}[]=[];for(let dy=-rows;dy<=rows;dy++)for(let dx=-cols;dx<=cols;dx++){const x=Math.floor(p.x)+dx,y=Math.floor(p.y)+dy,left=(x-p.x)*256,top=(y-p.y)*256;if(left>width/2||left+256< -width/2||top>height/2||top+256< -height/2)continue;const url=tileImage(source,z,x,y);if(url)out.push({key:source+"/"+z+"/"+x+"/"+y,url,left,top});}return out;}
export function markerOffset(lat:number,lon:number,center:{lat:number;lon:number},z:number){const p=mapPoint(center.lat,center.lon,z),q=mapPoint(lat,lon,z),n=2**z;return {x:(((q.x-p.x+n/2)%n+n)%n-n/2)*256,y:(q.y-p.y)*256};}

/** Position (in map pixels) under a finger, independent of the current zoom. */
export function satelliteAnchor(center:{lat:number;lon:number},zoom:number,offset:{x:number;y:number}){
 const p=mapPoint(center.lat,center.lon,zoom);
 const scale=256*2**zoom;
 return {x:p.x/2**zoom+offset.x/scale,y:p.y/2**zoom+offset.y/scale};
}

/** Keep the same geographic point under a moving pinch midpoint. */
export function satelliteCenter(anchor:{x:number;y:number},zoom:number,offset:{x:number;y:number}){
 const n=2**zoom;
 return mapCoordinates(anchor.x*n-offset.x/256,anchor.y*n-offset.y/256,zoom);
}
