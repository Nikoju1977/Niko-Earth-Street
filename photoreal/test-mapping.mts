import test from "node:test";import assert from "node:assert/strict";import {mercatorBounds,orthoWmsUrl} from "../frontend/src/viewer/ignOrtho.ts";
test("shared tile edges and WMS exact extent",()=>{const a=mercatorBounds(8128,5730),b=mercatorBounds(8129,5730),c=mercatorBounds(8128,5731);assert(Math.abs(a[2]-b[0])<1e-8);assert(Math.abs(a[1]-c[3])<1e-8);const u=new URL(orthoWmsUrl(8128,5730,2048));assert.equal(u.searchParams.get("CRS"),"EPSG:3857");assert.deepEqual(u.searchParams.get("BBOX")!.split(",").map(Number),a);assert.equal(u.searchParams.get("WIDTH"),"2048");assert.throws(()=>mercatorBounds(-1,0));assert.throws(()=>orthoWmsUrl(1,1,4096));});

import {residentPhotoSize,photoTextureBytes} from "../frontend/src/viewer/motion.ts";
test("resident photo textures shrink only under reduced graphics budget",()=>{
 assert.equal(residentPhotoSize(2048,1024,2048),2048);
 assert.equal(residentPhotoSize(2048,1024,1024),1024);
 assert.equal(residentPhotoSize(1024,512,1024),512);
 assert.equal(residentPhotoSize(512,1024,1024),512);
 assert.throws(()=>residentPhotoSize(4096,1024,1024));
});
test("RGBA8 mipmapped texture storage estimate decreases by about 75 percent per halving",()=>{
 assert.equal(photoTextureBytes(2048),22369620);
 assert.equal(photoTextureBytes(1024),5592404);
 assert.equal(photoTextureBytes(512),1398100);
 assert(photoTextureBytes(1024)/photoTextureBytes(2048)<.251);
});

import {CONIFER_PROFILE,CONIFER_PROFILE_COARSE,canopyRadius,seededNoise} from "../frontend/src/viewer/landscapeDetail.ts";
test("tree silhouettes remain bounded and deterministic",()=>{
 assert.equal(CONIFER_PROFILE[0][0],0);assert.equal(CONIFER_PROFILE.at(-1)?.[0],0);assert.equal(CONIFER_PROFILE.at(-1)?.[1],2.6);
 assert(CONIFER_PROFILE_COARSE.length<=12);assert(CONIFER_PROFILE.length<=20);assert(CONIFER_PROFILE.length>CONIFER_PROFILE_COARSE.length);for(const profile of [CONIFER_PROFILE,CONIFER_PROFILE_COARSE])for(let i=1;i<profile.length;i++)assert(profile[i][1]>=profile[i-1][1]);
 assert((CONIFER_PROFILE_COARSE.length-1)*8*2<=176);assert((CONIFER_PROFILE.length-1)*8*2<=304);
 for(let i=0;i<100;i++){const r=canopyRadius(Math.sin(i),Math.cos(i),Math.sin(i*2));assert(r>=.859&&r<=1.141);}
});
test("procedural texture noise is repeatable and stays in range",()=>{const a=seededNoise(123),b=seededNoise(123);for(let i=0;i<100;i++){const x=a();assert.equal(x,b());assert(x>=0&&x<1);}assert.notEqual(seededNoise(1)(),seededNoise(2)());});
