import test from "node:test";import assert from "node:assert/strict";import {readObj,readPly,normalizeNative} from "../frontend/src/viewer/nativeScan.ts";import {validLocalMesh} from "../frontend/src/viewer/localMesh.ts";
test("OBJ metric conversion and negative indices",()=>{const r=normalizeNative(readObj("v 0 0 0\nv 2 0 0\nv 0 0 2\nf -3 -2 -1"),"z",1);assert(validLocalMesh(r.mesh,r.model));assert.equal(r.mesh.vertices[2][1],2);assert.throws(()=>normalizeNative(readObj("v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 9"),"y",1));});
test("PLY ASCII colors",()=>{const s="ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n0 0 0 255 0 0\n1 0 0 0 255 0\n0 1 0 0 0 255\n3 0 1 2\n";const r=normalizeNative(readPly(new TextEncoder().encode(s).buffer),"z",1);assert(validLocalMesh(r.mesh,r.model));assert.deepEqual(r.mesh.colors?.[0],[255,0,0]);});
test("PLY binary little endian and truncation",()=>{const h=new TextEncoder().encode("ply\nformat binary_little_endian 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n");const b=new ArrayBuffer(h.length+36+13);new Uint8Array(b).set(h);const d=new DataView(b);[0,0,0,1,0,0,0,1,0].forEach((v,i)=>d.setFloat32(h.length+i*4,v,true));d.setUint8(h.length+36,3);[0,1,2].forEach((v,i)=>d.setInt32(h.length+37+i*4,v,true));assert.equal(readPly(b).faces.length,1);assert.throws(()=>readPly(b.slice(0,-1)));});

test("dense RTAB-Map grid above legacy limits imports without inventing faces",()=>{
 const n=201,lines:string[]=[];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)lines.push(`v ${x*.01} ${y*.01} 0 1 0 0`);
 for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){const a=y*n+x+1,b=a+1,c=a+n,d=c+1;lines.push(`f ${a} ${b} ${c}`,`f ${b} ${d} ${c}`);}
 const r=normalizeNative(readObj(lines.join("\n")),"y",1);
 assert.equal(r.mesh.vertices.length,40401);assert.equal(r.mesh.faces.length,80000);assert(validLocalMesh(r.mesh,r.model));assert.deepEqual(r.mesh.colors?.[40000],[255,0,0]);
});
test("raw point clouds and splats are not silently imported as measured mesh",()=>{
 const raw="ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\n";
 const ply=(s:string)=>new TextEncoder().encode(s).buffer;
 assert.throws(()=>readPly(ply(raw+"end_header\n0 0 0\n1 0 0\n0 1 0\n")),/sans faces/);
 assert.throws(()=>readPly(ply(raw+"property float opacity\nend_header\n")),/Gaussian splat/);
});
test("vertex cap and triangle cap remain enforced",()=>{
 assert.throws(()=>readObj("v 0 0 0\n".repeat(60001)),/60 000 sommets/);
 assert.throws(()=>readObj("v 0 0 0\nv 1 0 0\nv 0 1 0\n"+"f 1 2 3\n".repeat(120001)),/120 000 triangles/);
});
