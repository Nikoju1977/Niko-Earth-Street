import {mapPoint,mapCoords,normalizedCenter,zoomCenter,photoTiles,photoRequests,parseMapZoom,MIN_Z,MAX_Z} from './photo-map.mjs';
import {validPositionParams} from './runtime.mjs';
import {parsePosition} from '../reality/core.mjs';
const $=id=>document.getElementById(id),canvas=$('map'),ctx=canvas.getContext('2d',{alpha:false}),params=new URLSearchParams(location.search);
let z=parseMapZoom(params.get('z')),center=mapPoint(...validPositionParams(params),z),satellite=params.get('imagery')==='satellite',raf=0,active=0,queue=[],w=1,h=1,lastStatus='';
const cache=new Map(),wanted=new Set(),pointers=new Map();let pinch=0;
function redraw(){if(!raf)raf=requestAnimationFrame(draw);}
function resize(){w=Math.max(1,canvas.clientWidth);h=Math.max(1,canvas.clientHeight);const d=Math.min(devicePixelRatio||1,2,Math.sqrt(4e6/Math.max(1,w*h)));canvas.width=Math.max(1,Math.floor(w*d));canvas.height=Math.max(1,Math.floor(h*d));ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);redraw();}
function stateURL(){const [lat,lon]=mapCoords(...center,z),u=new URL(location.href);u.searchParams.set('lat',lat.toFixed(7));u.searchParams.set('lon',lon.toFixed(7));u.searchParams.set('z',z);u.searchParams.set('imagery',satellite?'satellite':'best');return u;}
function request(req){let e=cache.get(req.url);if(e&&e.failed&&Date.now()-e.at>30000){cache.delete(req.url);e=null;}if(e){cache.delete(req.url);cache.set(req.url,e);return e;}e={req,at:Date.now(),queued:true};cache.set(req.url,e);queue.push(e);return e;}
function pump(){queue=queue.filter(e=>{if(wanted.has(e.req.url))return true;if(e.queued){cache.delete(e.req.url);e.queued=false;}return false;});while(active<6&&queue.length){const e=queue.shift();e.queued=false;active++;const img=new Image();let done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(timer);active--;if(ok&&img.naturalWidth&&img.naturalHeight)e.image=img;else{e.failed=true;e.at=Date.now();}redraw();};const timer=setTimeout(()=>{finish(false);img.src='';},10000);img.onload=()=>finish(true);img.onerror=()=>finish(false);img.crossOrigin='anonymous';img.src=e.req.url;}
while(cache.size>120){const k=[...cache].find(([url,e])=>!wanted.has(url)&&!e.queued&&(e.image||e.failed))?.[0];if(!k)break;cache.delete(k);}}
function draw(){raf=0;ctx.fillStyle='#192b31';ctx.fillRect(0,0,w,h);wanted.clear();let loaded=0,total=0;const credits=new Set();
for(const t of photoTiles(center,z,w,h)){total++;let best=null;for(const req of photoRequests(t,z,satellite)){wanted.add(req.url);const e=request(req);if(e.image){best={req,e};break;}if(e.failed)continue;}
if(best){const {req,e}=best,im=e.image;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(im,req.u*im.naturalWidth,req.v*im.naturalHeight,req.s*im.naturalWidth,req.s*im.naturalHeight,t.dx,t.dy,256,256);credits.add(req.source+' z'+req.z);loaded++;}}
const [lat,lon]=mapCoords(...center,z),label=lat.toFixed(6)+', '+lon.toFixed(6);$('position').textContent=label;if(document.activeElement!==$('coord'))$('coord').value=label;
$('sources').textContent=credits.size?[...credits].join(' · '):'Aucune photographie chargée';$('scale').textContent='Zoom '+z+' · '+(40075016.686*Math.cos(lat*Math.PI/180)/(256*2**z)).toFixed(2)+' m/px écran (pas résolution native)';
const message=loaded===total?'Photographies affichées':loaded+' / '+total+' tuiles photographiques';if(message!==lastStatus){$('state').textContent=message;lastStatus=message;}
const u=new URL('index.html',location.href);u.searchParams.set('view','hybrid');u.searchParams.set('lat',lat.toFixed(7));u.searchParams.set('lon',lon.toFixed(7));$('open3d').href=u.href;$('plus').disabled=z>=MAX_Z;$('minus').disabled=z<=MIN_Z;$('satellite').setAttribute('aria-pressed',String(satellite));pump();}
function changeZoom(delta,dx=0,dy=0){const next=Math.max(MIN_Z,Math.min(MAX_Z,z+delta));if(next!==z){center=zoomCenter(center,z,next,dx,dy);z=next;redraw();}}
function move(dx,dy){center=normalizedCenter(center[0]-dx,center[1]-dy,z);redraw();}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2){const [a,b]=[...pointers.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);}});
canvas.addEventListener('pointermove',e=>{const prev=pointers.get(e.pointerId);if(!prev)return;pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===1)move(e.clientX-prev[0],e.clientY-prev[1]);else if(pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch>0&&(d/pinch>1.5||d/pinch<.67)){changeZoom(d>pinch?1:-1,(a[0]+b[0])/2-w/2,(a[1]+b[1])/2-h/2);pinch=d;}}});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{pointers.delete(e.pointerId);pinch=0;});
canvas.addEventListener('wheel',e=>{e.preventDefault();changeZoom(e.deltaY<0?1:-1,e.clientX-w/2,e.clientY-h/2);},{passive:false});
$('plus').onclick=()=>changeZoom(1);$('minus').onclick=()=>changeZoom(-1);$('satellite').onclick=()=>{satellite=!satellite;$('satellite').setAttribute('aria-pressed',String(satellite));redraw();};
$('loc').onsubmit=e=>{e.preventDefault();const p=parsePosition($('coord').value);if(!p){$('state').textContent='Coordonnées invalides';return;}center=mapPoint(...p,z);$('coord').blur();redraw();};
$('gps').onclick=()=>navigator.geolocation?.getCurrentPosition(p=>{center=mapPoint(p.coords.latitude,p.coords.longitude,z);redraw();},()=>{$('state').textContent='Position indisponible';},{timeout:10000});
$('share').onclick=async()=>{try{await navigator.clipboard.writeText(stateURL().href);$('state').textContent='Lien copié';}catch{history.replaceState(null,'',stateURL());$('state').textContent='Lien disponible dans la barre d’adresse';}};
addEventListener('resize',resize);setInterval(()=>{if(!document.hidden)redraw();},30000);resize();
