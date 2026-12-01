import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../frontend/node_modules/three/build/three.module.js";
import {OPTICS,makeOptic,lensGeometry} from "../frontend/src/viewer/vehicleOptics.ts";
test("optics geometry is bounded and finite",()=>{
 const g=lensGeometry(.30,.08);assert(g.boundingBox&&g.boundingBox.max.x<.16);assert([...g.getAttribute("normal").array].every(Number.isFinite));g.dispose();
});
test("eight original optical signatures have bounded geometry and correctly facing lenses",()=>{
 const m=new THREE.MeshBasicMaterial();
 for(const id of Object.keys(OPTICS) as (keyof typeof OPTICS)[])for(const rear of [false,true]){
   const g=makeOptic(id,rear,{housing:m,chrome:m,white:m,red:m});
   assert(g.children.length>=4&&g.children.length<=9);assert.equal(g.rotation.y,rear?0:Math.PI);
   for(const o of g.children){const mesh=o as THREE.Mesh;assert([...mesh.geometry.getAttribute("position").array].every(Number.isFinite));mesh.geometry.dispose();}
 }
 m.dispose();
});
