import test from "node:test";
import assert from "node:assert/strict";
import {TYRE_PROFILE,RIM_PROFILE,WHEEL_RADIUS,WHEEL_STYLES,wheelSpokeAngles} from "../frontend/src/viewer/wheelDetail.ts";
test("original wheel contact radius and open annular profiles",()=>{
 assert.equal(Math.max(...TYRE_PROFILE.map(p=>p[0])),WHEEL_RADIUS);
 for(const p of [TYRE_PROFILE,RIM_PROFILE]){assert.deepEqual(p[0],p.at(-1));assert(p.every(([r,a])=>Number.isFinite(r)&&Number.isFinite(a)&&r>0&&Math.abs(a)<=.13));}
 assert(Math.min(...RIM_PROFILE.map(p=>p[0]))>=.19);
});
test("eight chassis with bounded equally spaced spoke layouts",()=>{
 assert.equal(Object.keys(WHEEL_STYLES).length,8);
 for(const id of Object.keys(WHEEL_STYLES) as (keyof typeof WHEEL_STYLES)[]){const angles=wheelSpokeAngles(id);assert(angles.length>=5&&angles.length<=10);assert.equal(new Set(angles).size,angles.length);for(let i=1;i<angles.length;i++)assert(Math.abs(angles[i]-angles[i-1]-2*Math.PI/angles.length)<1e-10);}
});
