import test from "node:test";
import assert from "node:assert/strict";
import {makeBodySurface,sampleBody,bodySection,BODY_RING,ARCH_RADIUS} from "../frontend/src/viewer/carBodySurface.ts";
import {EXTRA_BODIES} from "../frontend/src/viewer/garageBodies.ts";
test("body panels remain smooth, mirrored, finite and clear the tyre crown",()=>{
 for(const spec of Object.values(EXTRA_BODIES)){
  const rows=sampleBody(spec.body,true);
  for(const r of rows){
   const ring=bodySection(r);assert.equal(ring.length,BODY_RING);
   for(let i=0;i<BODY_RING;i++){assert(ring[i].every(Number.isFinite));assert(Math.abs(ring[i][0]+ring[BODY_RING-1-i][0])<1e-10);}
   const dz=Math.min(Math.abs(r[0]-1.37),Math.abs(r[0]+1.37));if(dz<ARCH_RADIUS)assert(r[2]+1e-9>=.34+Math.sqrt(ARCH_RADIUS**2-dz**2));
   assert(r[2]<=r[3]&&r[3]<=r[4]);
  }
  const geo=makeBodySurface(spec.body,true);
  assert(geo.getAttribute("position").count<2200);
  assert(Array.from(geo.getAttribute("normal").array).every(Number.isFinite));
  assert(geo.index&&geo.index.count<15000);geo.dispose();
  if(spec.roof.length){const roof=makeBodySurface(spec.roof);assert(Array.from(roof.getAttribute("normal").array).every(Number.isFinite));roof.dispose();}
 }
});
test("interpolation retains the source envelope outside wheel arches",()=>{
 const rows=EXTRA_BODIES.gt.body,sampled=sampleBody(rows,false);
 for(const r of sampled){const i=Math.min(rows.length-2,Math.max(0,rows.findIndex(x=>x[0]>r[0])-1));if(r[0]===rows.at(-1)![0])continue;for(let k=1;k<5;k++)assert(r[k]>=Math.min(rows[i][k],rows[i+1][k])-1e-9&&r[k]<=Math.max(rows[i][k],rows[i+1][k])+1e-9);}
});
