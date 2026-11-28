import {cityAt,validCoords,streamingProfile,nativeURL,LYON} from './core.mjs';
import {joystickVector} from '../native/touch.mjs';
import {stepPosition,groundAllowed,drivePhoto,cameraOffset} from './photo-motion.mjs';
const $=id=>document.getElementById(id),p=new URLSearchParams(location.search);
let lat=p.has('lat')?Number(p.get('lat')):45.7578,lon=p.has('lon')?Number(p.get('lon')):4.8320;if(!validCoords(lat,lon)){lat=45.7578;lon=4.8320;}
let heading=Number(p.get('heading'))||0,pitch=-8,travel=['walk','drive','fly'].includes(p.get('travel'))?p.get('travel'):'walk',height=null,altitude=100,ready=false,viewer,tiles,C,speedNow=0,follow=false,vehicle=null;
const status=s=>$('state').textContent=s,back=()=>{$('back').href=$('return').href=nativeURL(lat,lon,heading,pitch)+'&game=1&immersive=1';$('pos').textContent=lat.toFixed(5)+', '+lon.toFixed(5);};
back();const source=cityAt(lat,lon);
function unavailable(reason){ready=false;document.body.classList.add('unavailable');$('message').hidden=false;$('reason').textContent=reason;status('Source photographique indisponible');}
function library(){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/cesium@1.124.0/Build/Cesium/Cesium.js';s.onload=resolve;s.onerror=()=>reject(Error('Bibliothèque Cesium inaccessible'));document.head.append(s);});}
function timeout(promise,ms){let timer;return Promise.race([promise,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Délai dépassé')),ms))]).finally(()=>clearTimeout(timer));}
function view(h){const chase=travel==='drive'&&follow&&height!==null,q=cameraOffset(lat,lon,heading,chase);viewer.camera.setView({destination:C.Cartesian3.fromDegrees(q.lon,q.lat,h+(chase?2.3:0)),orientation:{heading:C.Math.toRadians(heading),pitch:C.Math.toRadians(chase?Math.min(-20,pitch):pitch),roll:0}});}
function mode(m){travel=m;speedNow=0;$('follow').disabled=m!=='drive';for(const b of document.querySelectorAll('[data-travel]'))b.setAttribute('aria-pressed',String(b.dataset.travel===m));if(m==='fly'){pitch=-35;}else pitch=-8;}
for(const b of document.querySelectorAll('[data-travel]'))b.onclick=()=>mode(b.dataset.travel);mode(travel);$('follow').onclick=()=>{follow=!follow;$('follow').setAttribute('aria-pressed',String(follow));$('follow').textContent=follow?'Vue suivie':'Vue conducteur';};
let stick={x:0,y:0},pointer=null;const keys=new Set(),el=$('stick'),knob=el.querySelector('i');function stop(){speedNow=0;stick={x:0,y:0};pointer=null;knob.style.transform='';keys.clear();}
function move(e){if(pointer!==e.pointerId)return;const b=el.getBoundingClientRect();stick=joystickVector(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2,36);knob.style.transform='translate('+stick.x*36+'px,'+(-stick.y*36)+'px)';}
el.onpointerdown=e=>{if(pointer!==null)return;e.preventDefault();pointer=e.pointerId;el.setPointerCapture(pointer);move(e);};el.onpointermove=move;for(const k of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(k,e=>{if(pointer===e.pointerId){stick={x:0,y:0};pointer=null;knob.style.transform='';}});
for(const b of document.querySelectorAll('[data-key]')){const k=b.dataset.key;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k);};for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>keys.delete(k));}
const map={w:'forward',z:'forward',s:'back',a:'strafeL',q:'strafeL',d:'strafeR',arrowup:'forward',arrowdown:'back',arrowleft:'left',arrowright:'right',' ':'up',control:'down'};addEventListener('keydown',e=>{const k=map[e.key.toLowerCase()];if(k){e.preventDefault();keys.add(k);}});addEventListener('keyup',e=>keys.delete(map[e.key.toLowerCase()]));addEventListener('blur',stop);document.addEventListener('visibilitychange',stop);
let drag=null;
function heightAt(a,b){try{return viewer.scene.sampleHeight(C.Cartographic.fromDegrees(b,a));}catch{return undefined;}}
async function start(){
 if(!source){unavailable('Aucun photomaillage ouvert vérifié à cette position. Les images de rue ne constituent pas une scène 3D.');return;}
 try{status('Chargement du photomaillage '+source.name);globalThis.CESIUM_BASE_URL='https://cdn.jsdelivr.net/npm/cesium@1.124.0/Build/Cesium/';const link=document.createElement('link');link.rel='stylesheet';link.href=globalThis.CESIUM_BASE_URL+'Widgets/widgets.css';document.head.append(link);await timeout(library(),20000);C=globalThis.Cesium;
 viewer=new C.Viewer('world',{baseLayer:false,baseLayerPicker:false,geocoder:false,animation:false,timeline:false,homeButton:false,sceneModePicker:false,navigationHelpButton:false,fullscreenButton:false,terrainProvider:new C.EllipsoidTerrainProvider()});viewer.scene.globe.show=false;viewer.scene.screenSpaceCameraController.enableInputs=false;viewer.resolutionScale=Math.min(1,1.3/(devicePixelRatio||1));tiles=await timeout(C.Cesium3DTileset.fromUrl(source.url,streamingProfile('auto',navigator.deviceMemory??4)),25000);viewer.scene.primitives.add(tiles);$('credit').textContent=source.credit+' · capture '+source.capture;
 let desired=pitch;pitch=-55;view(350);pitch=desired;
 const canvas=viewer.scene.canvas;canvas.style.touchAction='none';canvas.onpointerdown=e=>{if(drag)return;canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};};canvas.onpointermove=e=>{if(drag?.id!==e.pointerId)return;heading-=(e.clientX-drag.x)*.22;pitch=Math.max(-85,Math.min(70,pitch-(e.clientY-drag.y)*.18));drag.x=e.clientX;drag.y=e.clientY;};for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{if(drag?.id===e.pointerId)drag=null;});
 status('Recherche de la hauteur photographique…');const a=C.Cartographic.fromDegrees(lon,lat);try{const result=await timeout(viewer.scene.sampleHeightMostDetailed([a]),18000);height=Number.isFinite(result[0]?.height)?result[0].height:null;}catch{}if(height===null){const h=heightAt(lat,lon);if(Number.isFinite(h))height=h;}
 if(height===null){mode('fly');status('Relief de surface non déterminé · survol seul');view(350);}else{status('Photomaillage réel · déplacement caméra');view(height+(travel==='fly'?altitude:travel==='walk'?1.7:1.55));}
 ready=true;requestAnimationFrame(frame);
 }catch(e){try{viewer?.destroy();}catch{}unavailable('Impossible de charger le modèle : '+e.message);}
}
let last=0;
function frame(now){if(!ready)return;const dt=Math.min(.1,Math.max(0,(now-(last||now))/1000));last=now;if(document.hidden){requestAnimationFrame(frame);return;}try{
 heading+=(+keys.has('right')-+keys.has('left'))*100*dt;const f=stick.y+(+keys.has('forward')-+keys.has('back')),s=stick.x+(+keys.has('strafeR')-+keys.has('strafeL')),norm=Math.max(1,Math.hypot(f,s));let forward=f/norm,side=s/norm;let speed=travel==='fly'?35:1.8;if(travel==='drive'){const d=drivePhoto(speedNow,heading,forward,side,keys.has('down'),dt);speedNow=d.speed;heading=d.heading;speed=Math.abs(speedNow);forward=Math.sign(speedNow);side=0;}
 const candidate=stepPosition(lat,lon,heading,forward,side,speed,dt);if(Math.abs(forward)+Math.abs(side)>.001&&cityAt(candidate.lat,candidate.lon)===source){if(travel==='fly'){lat=candidate.lat;lon=candidate.lon;const h=heightAt(lat,lon);if(Number.isFinite(h))height=h;}else{const h=heightAt(candidate.lat,candidate.lon);if(height===null){if(Number.isFinite(h))height=h;}if(groundAllowed(height,h,speed*dt)){lat=candidate.lat;lon=candidate.lon;height=h;}else{speedNow=0;status('Sol inconnu ou obstacle · déplacement suspendu');}}}
 if(travel==='fly'){altitude=Math.max(20,Math.min(500,altitude+(+keys.has('up')-+keys.has('down'))*30*dt));view((height??250)+altitude);}else if(height!==null)view(height+(travel==='walk'?1.7:1.55));else{mode('fly');status('Hauteur indisponible · survol seul');}
 $('speed').textContent=travel==='drive'?Math.round(Math.abs(speedNow)*3.6)+' km/h':'';back();requestAnimationFrame(frame);
 }catch(e){unavailable('Moteur interrompu : '+e.message);}}
void start();
