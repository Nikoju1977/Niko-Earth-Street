import test from "node:test";
import assert from "node:assert/strict";
import {inspectSplat} from "../frontend/src/viewer/localSplat.ts";
function asset(){const a=new ArrayBuffer(64),v=new DataView(a);
 for(let i=0;i<2;i++){let p=i*32;v.setFloat32(p,i,true);for(let k=0;k<3;k++)v.setFloat32(p+12+k*4,.1,true);v.setUint8(p+27,255);v.setUint8(p+28,255);for(let k=29;k<32;k++)v.setUint8(p+k,128);}
 return a;
}
test("two valid Gaussian records",()=>{const r=inspectSplat(asset(),true);assert.equal(r.count,2);assert.equal(r.span,1);assert.deepEqual(r.min,[0,0,0]);});
test("reject malformed length, oversized assets and invalid scale",()=>{assert.throws(()=>inspectSplat(new ArrayBuffer(31),true));assert.throws(()=>inspectSplat(new ArrayBuffer(80001*32),true));const a=asset();new DataView(a).setFloat32(12,NaN,true);assert.throws(()=>inspectSplat(a,true));});
test("reject invalid rotations and degenerate bounds",()=>{const a=asset(),v=new DataView(a);for(let k=28;k<32;k++)v.setUint8(k,128);assert.throws(()=>inspectSplat(a,true));const b=asset();new DataView(b).setFloat32(32,0,true);assert.throws(()=>inspectSplat(b,true));});
