import test from "node:test";
import assert from "node:assert/strict";
import {defaultAvatar,normalizeAvatar,smoothGait} from "../frontend/src/viewer/avatarProfile.ts";
import {languages,resolveLanguage,translate,rtl} from "../frontend/src/lib/locales.ts";
test("profile sanitizes malformed fields",()=>{const p=normalizeAvatar({skin:"invalid",height:9,build:-1,hairstyle:"invalid",jacket:"#aabbcc"});assert.equal(p.skin,defaultAvatar.skin);assert.equal(p.height,2.05);assert.equal(p.build,.8);assert.equal(p.hairstyle,"bald");assert.equal(p.jacket,"#aabbcc");});
test("gait transitions smoothly and settles after stopping",()=>{let s={speed:0,phase:0,gait:0,run:0};for(let i=0;i<120;i++)s=smoothGait(s,4,1/60);assert(s.run>.9);assert(s.gait>.9);for(let i=0;i<180;i++)s=smoothGait(s,0,1/60);assert(s.speed<.01);assert(s.gait<.01);assert(s.run<.01);});
test("avatar controls are translated in all catalog languages",()=>{assert.equal(languages.length,18);for(const l of languages){assert(translate(l,"Créer mon avatar").length>0);if(l!=="fr")assert.notEqual(translate(l,"Créer mon avatar"),"Créer mon avatar");}assert.equal(resolveLanguage("pt-BR"),"pt");assert.equal(resolveLanguage("unknown"),"fr");assert(rtl("ar"));});

import {visualBudget} from "../frontend/src/viewer/motion.ts";
test("mobile photographic budgets reduce resolution and residency under load",()=>{const high=visualBudget("detail",0,true),low=visualBudget("auto",3,true);assert.equal(high.centre,2048);assert.equal(low.centre,1024);assert.equal(low.neighbour,512);assert(low.tiles<high.tiles);assert(low.anisotropy<high.anisotropy);assert.equal(visualBudget("smooth",0,false).centre,1024);});

import {inspectAvatarGLB} from "../frontend/src/viewer/avatarGLB.ts";
function fixture(doc:object){const raw=new TextEncoder().encode(JSON.stringify(doc));const length=Math.ceil(raw.length/4)*4;const b=new ArrayBuffer(20+length),v=new DataView(b);v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,b.byteLength,true);v.setUint32(12,length,true);v.setUint32(16,0x4e4f534a,true);const a=new Uint8Array(b,20);a.fill(32);a.set(raw);return b;}
test("GLB avatar preflight rejects external dependencies and overbudget meshes",()=>{const doc={asset:{version:"2.0"},skins:[{}],animations:[{}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],accessors:[{count:9000}]};assert.equal(inspectAvatarGLB(fixture(doc),true).triangles,3000);assert.throws(()=>inspectAvatarGLB(fixture({...doc,images:[{uri:"https://example.com/image.jpg"}]}),true));assert.throws(()=>inspectAvatarGLB(fixture({...doc,accessors:[{count:180000}]}),true));assert.equal(inspectAvatarGLB(fixture({...doc,accessors:[{count:180000}]}),false).triangles,60000);});

test("GLB preflight accepts the three bundled model extensions, rejects unknown extensions and excessive decoded buffers",()=>{const doc={asset:{version:"2.0"},skins:[{}],animations:[{}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],accessors:[{count:9000}],extensionsRequired:["EXT_meshopt_compression","KHR_mesh_quantization","KHR_texture_basisu"],buffers:[{byteLength:1024}]};assert.equal(inspectAvatarGLB(fixture(doc),true).triangles,3000);assert.throws(()=>inspectAvatarGLB(fixture({...doc,extensionsRequired:["KHR_draco_mesh_compression"]}),true));assert.throws(()=>inspectAvatarGLB(fixture({...doc,buffers:[{byteLength:100*1024*1024}]}),true));});

import {readRadioMap,estimateWifi,fusePosition} from "../frontend/src/viewer/gpsWifi.ts";
test("GPS Wi-Fi calibrated fingerprints improve only coherent uncertain fixes and preserve altitude",()=>{const lat=47.5,lon=-1.4,signals={a:-55,b:-61,c:-75};const map=readRadioMap({version:"niko-wifi-fingerprint-v1",anchors:[{lat,lon,accuracy:1,signals},{lat:lat+.000005,lon,accuracy:1,signals:{...signals,a:-56}},{lat,lon:lon+.000005,accuracy:1,signals:{...signals,b:-62}},{lat:lat+.00006,lon,accuracy:1,signals:{a:-90,b:-89,c:-50}}]});const wifi=estimateWifi(map,signals);assert(wifi);const gps={lat:lat+.00003,lon,accuracy:15,altitude:62,vertical:8,time:1000};const r=fusePosition(gps,wifi,1000);assert.equal(r.source,"GPS+Wi-Fi");assert(r.fix.accuracy>=4&&r.fix.accuracy<15);assert.equal(r.fix.altitude,62);assert.equal(r.fix.vertical,8);assert.equal(fusePosition({...gps,accuracy:2},wifi,1000).source,"GPS");assert.equal(fusePosition({...gps,lat:48},wifi,1000).source,"GPS");assert.throws(()=>fusePosition(gps,wifi,70000));assert.equal(estimateWifi(map,{a:-100,b:-100,c:-100}),null);});

import {solveRtt} from "../frontend/src/viewer/wifiRtt.ts";
test("RTT multilateration recovers a known point and rejects degenerate or stale references",()=>{const lat=47.5,lon=-1.4,M=111195,scale=M*Math.cos(lat*Math.PI/180),time=1000;const ranges=[[0,0],[12,0],[0,12],[12,12]].map(([x,y],i)=>({alias:"a"+i,lat:lat+y/M,lon:lon+x/scale,accuracy:.2,dh:1,distance:Math.hypot(x-4,y-5,1),sigma:.5}));const raw={version:"niko-rtt-v1",time,ranges};const p=solveRtt(raw,time);assert(Math.abs((p.lat-lat)*M-5)<.05);assert(Math.abs((p.lon-lon)*scale-4)<.05);assert(p.accuracy>=2);assert.throws(()=>solveRtt(raw,time+61000));assert.throws(()=>solveRtt({...raw,ranges:ranges.map(a=>({...a,lat}))},time));});

import {stitchTriangles,alignLandmarks,transform,type Tri,type V3} from "../frontend/src/viewer/meshStitch.ts";
test("measured triangle stitching removes identical surfaces and retains genuine gaps",()=>{const a:Tri=[[0,0,0],[2,0,0],[0,0,2]],b:Tri=[[2,0,0],[4,0,0],[2,0,2]],c:Tri=[[1,0,0],[3,0,0],[1,0,2]],wall:Tri=[[0,0,0],[0,2,0],[0,0,2]];assert.equal(stitchTriangles([a],[a]).pieces.length,0);assert.equal(stitchTriangles([a],[b]).pieces.length,1);const p=stitchTriangles([a],[c]);assert(p.removed===1&&p.pieces.length>0);const area=(t:Tri)=>Math.abs((t[1][0]-t[0][0])*(t[2][2]-t[0][2])-(t[1][2]-t[0][2])*(t[2][0]-t[0][0]))/2;assert(Math.abs(p.pieces.reduce((s,v)=>s+area(v.triangle),0)-1.5)<1e-6);assert.equal(stitchTriangles([a],[wall]).pieces.length,1);});
test("metric landmarks recover yaw and translation and reject collinear or incoherent pairs",()=>{const pose={x:3,y:.1,z:4,yaw:.7};const src:V3[]=[[0,0,0],[2,0,0],[0,0,2]];const pairs=src.map(scan=>({scan,world:transform(scan,pose)}));const r=alignLandmarks(pairs);assert(Math.abs(r.pose.yaw-pose.yaw)<1e-8);assert(Math.abs(r.pose.x-pose.x)<1e-8);assert(r.error<1e-8);assert.throws(()=>alignLandmarks(pairs.map(p=>({...p,scan:[p.scan[0],0,0]}))));});

import {locomotionMode} from "../frontend/src/viewer/avatarProfile.ts";
test("animation transitions use hysteresis and preserve optional run fallback",()=>{assert.equal(locomotionMode("idle",.12,true),"idle");assert.equal(locomotionMode("walk",.12,true),"walk");assert.equal(locomotionMode("walk",2.7,true),"walk");assert.equal(locomotionMode("run",2.7,true),"run");assert.equal(locomotionMode("run",3,false),"walk");assert.equal(locomotionMode("run",NaN,true),"idle");});

import {jacketSurface,blinkAmount} from "../frontend/src/viewer/characterDetail.ts";
import {remoteAvatarProfile} from "../frontend/src/viewer/avatarProfile.ts";
test("tailored jacket UVs match vertices and seam, exterior triangle winding",()=>{
 const {positions:p,uvs:u,indices:i}=jacketSurface();assert.equal(p.length/3,u.length/2);assert(p.every(Number.isFinite));assert(u.every(v=>v>=0&&v<=1));assert(i.every(v=>Number.isInteger(v)&&v>=0&&v<p.length/3));assert.deepEqual(p.slice(0,3),p.slice(32*3,33*3));assert.equal(u[0],0);assert.equal(u[64],1);
 const [a,b,c]=i.slice(0,3).map(k=>p.slice(3*k,3*k+3));const ab=b.map((v,k)=>v-a[k]),ac=c.map((v,k)=>v-a[k]);assert(ab[1]*ac[2]-ab[2]*ac[1]>0);
});
test("blink animation is bounded and deterministic",()=>{assert.equal(blinkAmount(NaN),0);assert.equal(blinkAmount(0),0);assert(blinkAmount(2.85)>.99);for(let t=0;t<10;t+=.01)assert(blinkAmount(t)>=0&&blinkAmount(t)<=1);});
test("remote characters have stable valid diverse styles",()=>{const p=remoteAvatarProfile("player-1");assert.deepEqual(p,remoteAvatarProfile("player-1"));assert.deepEqual(p,normalizeAvatar(p));const variants=new Set(Array.from({length:20},(_,i)=>JSON.stringify(remoteAvatarProfile("player-"+i))));assert(variants.size>5);});

test("agent: asymmetric smooth eyelid motion retains timing and geometry",()=>{
 assert.equal(blinkAmount(2.76),0);assert(blinkAmount(2.7601)<.0001);assert(blinkAmount(2.82)>.99);assert(blinkAmount(2.85)>.99);assert(blinkAmount(2.94)>0);assert.equal(blinkAmount(2.98),0);assert(Math.abs(blinkAmount(2.9)-blinkAmount(2.9+3.695991))<1e-8);
});

import {prefersReferenceAvatar} from "../frontend/src/viewer/avatarProfile.ts";
test("animated reference is default only and saved character customization survives restart",()=>{
 assert(prefersReferenceAvatar(defaultAvatar));assert(prefersReferenceAvatar({...defaultAvatar,jacket:"#151518"}));
 assert(!prefersReferenceAvatar({...defaultAvatar,hairstyle:"short"}));
 assert(!prefersReferenceAvatar({...defaultAvatar,height:1.8}));
 assert(!prefersReferenceAvatar({...defaultAvatar,jacket:"#ff0000"}));
 assert(!prefersReferenceAvatar({...defaultAvatar,build:1.2}));
});

import {normalizeAvatarShoulder,AVATAR_SHOULDER_OFFSET} from "../frontend/src/viewer/avatarProfile.ts";
test("shoulder choice is constrained to left, center, or right",()=>{
 assert.equal(AVATAR_SHOULDER_OFFSET[normalizeAvatarShoulder("left")],-.45);
 assert.equal(AVATAR_SHOULDER_OFFSET[normalizeAvatarShoulder("center")],0);
 assert.equal(AVATAR_SHOULDER_OFFSET[normalizeAvatarShoulder("__proto__")],.45);
});
