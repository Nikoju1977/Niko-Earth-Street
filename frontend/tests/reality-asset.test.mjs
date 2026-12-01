import assert from "node:assert/strict";
import {test} from "node:test";
import {demoGlb,validateGlb} from "../src/viewer/realityAssetFormat.mjs";
const modify=(fn)=>{const a=demoGlb();fn(new DataView(a));return a;};
test("local demonstration house has 16 triangles",()=>assert.equal(validateGlb(demoGlb()).triangles,16));
test("reject truncated GLB",()=>assert.throws(()=>validateGlb(demoGlb().slice(0,-4))));
test("reject wrong magic",()=>assert.throws(()=>validateGlb(modify(v=>v.setUint32(0,0,true)))));
test("reject wrong binary chunk length",()=>assert.throws(()=>validateGlb(modify(v=>v.setUint32(20+v.getUint32(12,true),0,true)))));
test("reject wrong glTF version",()=>assert.throws(()=>validateGlb(modify(v=>v.setUint32(4,1,true)))));
test("reject huge JSON chunk",()=>assert.throws(()=>validateGlb(modify(v=>v.setUint32(12,0xffffffff,true)))));

test("Three.js parses the demo into two meshes with metric bounds",async()=>{
 const {GLTFLoader}=await import("three/addons/loaders/GLTFLoader.js");
 const {Box3,Vector3}=await import("three");
 const gltf=await new GLTFLoader().parseAsync(demoGlb(),"");
 let meshes=0,triangles=0;
 gltf.scene.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
 assert.equal(meshes,2);assert.equal(triangles,16);
 const bounds=new Box3().setFromObject(gltf.scene).getSize(new Vector3());
 assert(Math.abs(bounds.y-2.4)<.00001);assert.equal(bounds.x,2);assert.equal(bounds.z,2);
});
