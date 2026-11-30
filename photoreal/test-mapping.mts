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

import {CONIFER_PROFILE,canopyRadius,seededNoise} from "../frontend/src/viewer/landscapeDetail.ts";
test("tree silhouettes remain bounded and deterministic",()=>{
 assert.equal(CONIFER_PROFILE[0][0],0);assert.equal(CONIFER_PROFILE.at(-1)?.[0],0);assert.equal(CONIFER_PROFILE.at(-1)?.[1],2.6);
 assert(CONIFER_PROFILE.length<=12);for(let i=1;i<CONIFER_PROFILE.length;i++)assert(CONIFER_PROFILE[i][1]>=CONIFER_PROFILE[i-1][1]);
 for(let i=0;i<100;i++){const r=canopyRadius(Math.sin(i),Math.cos(i),Math.sin(i*2));assert(r>=.859&&r<=1.141);}
});
test("procedural texture noise is repeatable and stays in range",()=>{const a=seededNoise(123),b=seededNoise(123);for(let i=0;i<100;i++){const x=a();assert.equal(x,b());assert(x>=0&&x<1);}assert.notEqual(seededNoise(1)(),seededNoise(2)());});

import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {createRequire} from "node:module";
const ts = createRequire(new URL("../frontend/package.json",import.meta.url))("typescript");
test("road ribbon normals follow slope and underside orientation",()=>{
 const source=readFileSync(new URL("../frontend/src/viewer/tile.worker.ts",import.meta.url),"utf8");
 const start=source.indexOf("function densify("),end=source.indexOf("// ---------- ponts et tunnels",start);
 assert(start>=0&&end>start);
 const code=ts.transpileModule(source.slice(start,end),{compilerOptions:{target:9 /* TypeScript ScriptTarget.ES2022 */}}).outputText;
 const sandbox={H:(x:number,z:number)=>0.2*x+0.1*z,Math};
 const normals=runInNewContext(code+`\nconst result=[];for(const down of [false,true]){const vertices=[];ribbon({v:(x,y,z,nx,ny,nz)=>vertices.push([nx,ny,nz])},[[0,0],[20,0]],6,0.1,4,[1,1,1],0,undefined,down);result.push(vertices);}result;`,sandbox);
 for(let i=0;i<2;i++){assert(normals[i].length>0);for(const [x,y,z] of normals[i]){const sign=i===0?1:-1;assert(Math.abs(Math.hypot(x,y,z)-1)<1e-8);assert(y*sign>0);assert(Math.abs(x+0.2*y)<1e-8);assert(Math.abs(z+0.1*y)<1e-8);}}
});

test("road reversal retains full-width cross section",()=>{
 const source=readFileSync(new URL("../frontend/src/viewer/tile.worker.ts",import.meta.url),"utf8");
 const start=source.indexOf("function densify("),end=source.indexOf("// ---------- ponts et tunnels",start);
 assert(start>=0&&end>start);
 const code=ts.transpileModule(source.slice(start,end),{compilerOptions:{target:9 /* TypeScript ScriptTarget.ES2022 */}}).outputText;
 const vertices=runInNewContext(code+`\nconst vertices=[];ribbon({v:(x,y,z)=>vertices.push([x,y,z])},[[0,0],[10,0],[0,0]],6,0.1,4,[1,1,1]);vertices;`,{H:()=>0,Math});
 assert.equal(vertices.length,12);
 const atTurn=vertices.filter(([x]:number[])=>Math.abs(x-10)<1e-8);
 assert(atTurn.length>=2);
 assert(atTurn.every((v:number[])=>v.every(Number.isFinite)));
 const zs=atTurn.map((v:number[])=>v[2]);
 assert(Math.abs(Math.max(...zs)-Math.min(...zs)-6)<1e-8);
});
