import test from "node:test";
import assert from "node:assert/strict";
import {normalizeGarage,DEFAULT_GARAGE} from "../frontend/src/viewer/garageProfile.ts";
test("defaults and untrusted storage",()=>{for(const bad of [null,undefined,123,{}, {chassis:"x",color:"bad",finish:"x",rims:"x"}])assert.deepEqual(normalizeGarage(bad),DEFAULT_GARAGE);});
test("valid profile roundtrip",()=>{const p={chassis:"suv",color:"#aabbcc",finish:"matte",rims:"bronze"};assert.deepEqual(normalizeGarage(JSON.parse(JSON.stringify(p))),p);});
test("color normalized",()=>assert.equal(normalizeGarage({color:"#AABBCC"}).color,"#aabbcc"));

import {CHASSIS,GARAGE_CATALOG} from "../frontend/src/viewer/garageProfile.ts";
import {EXTRA_BODIES,isExtraChassis} from "../frontend/src/viewer/garageBodies.ts";
test("eight distinct selectable chassis survive storage normalization",()=>{assert.equal(CHASSIS.length,8);assert.equal(new Set(CHASSIS.map(id=>GARAGE_CATALOG[id].outline)).size,8);for(const chassis of CHASSIS)assert.equal(normalizeGarage({...DEFAULT_GARAGE,chassis}).chassis,chassis);assert(!isExtraChassis("toString"));});
test("five additional profiles retain common driving envelope",()=>{assert.equal(Object.keys(EXTRA_BODIES).length,5);for(const b of Object.values(EXTRA_BODIES)){for(const rows of [b.body,b.roof])for(let i=0;i<rows.length;i++){assert.equal(rows[i].length,5);assert(rows[i].every(Number.isFinite));assert(Math.abs(rows[i][0])<=2.36&&rows[i][1]<=.92);if(i)assert(rows[i][0]>rows[i-1][0]);}assert(b.top<1.6);}});
