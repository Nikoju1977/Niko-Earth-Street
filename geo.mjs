export const Z=18,N=2**Z,MAX_LAT=85.05112878,C=40075016.686;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const wrap=(n,m)=>((n%m)+m)%m;
export function global(lat,lon){const a=clamp(lat,-MAX_LAT,MAX_LAT)*Math.PI/180;return [wrap((lon+180)/360,1)*N,clamp((1-Math.asinh(Math.tan(a))/Math.PI)*N/2,0,N-1e-8)];}
export function coords(x,y){return [Math.atan(Math.sinh(Math.PI*(1-2*clamp(y,0,N)/N)))*180/Math.PI,wrap(x,N)/N*360-180];}
export function frame(lat,lon){const [x,y]=global(lat,lon);return {x,y,m:C/N*Math.cos(clamp(lat,-MAX_LAT,MAX_LAT)*Math.PI/180)};}
export function local(f,lat,lon){const [x,y]=global(lat,lon);return [(wrap(x-f.x+N/2,N)-N/2)*f.m,(y-f.y)*f.m];}
export function position(f,x,z){return coords(f.x+x/f.m,f.y+z/f.m);}
export function parent(x,y,z){const factor=2**(Z-z);return {x:Math.floor(wrap(x,N)/factor),y:Math.floor(y/factor),u:wrap(x,factor)/factor,v:wrap(y,factor)/factor,s:1/factor};}
export function regional(lat,lon){if(lat>=41&&lat<=51.4&&lon>=-5.6&&lon<=9.8)return 'IGN';if(lat>=24&&lat<=49.5&&lon>=-125&&lon<=-66)return 'USGS';return null;}
export function sourceURL(source,z,x,y){if(source==='EOX')return `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`;if(source==='IGN')return `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}&FORMAT=image/jpeg`;if(source==='USGS')return `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`;if(source==='DEM')return `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;throw Error('Source inconnue');}
export function dem(r,g,b){return r*256+g+b/256-32768;}
export function inside(x,z,p){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;}return hit;}
export function height(tags={}){const h=parseFloat(tags.height),l=parseFloat(tags['building:levels']);return Number.isFinite(h)&&h>0?clamp(h,2,350):Number.isFinite(l)&&l>0?clamp(l*3.1,2,350):7;}
export function wanted(f,x,z,yaw,radius){const gx=f.x+x/f.m,gy=f.y+z/f.m,tx=Math.floor(gx),ty=Math.floor(gy),out=[];for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){const a=tx+dx,b=ty+dy;if(b<0||b>=N)continue;const vx=a+.5-gx,vz=b+.5-gy;out.push({x:a,y:b,key:`${a}/${b}`,p:Math.hypot(vx,vz)-.5*(-vx*Math.sin(yaw)-vz*Math.cos(yaw))/Math.max(.5,Math.hypot(vx,vz))});}return out.sort((a,b)=>a.p-b.p);}
