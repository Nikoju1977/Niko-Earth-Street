import test from "node:test";
import assert from "node:assert/strict";
import {normalizeGarage,DEFAULT_GARAGE} from "../frontend/src/viewer/garageProfile.ts";
test("defaults and untrusted storage",()=>{for(const bad of [null,undefined,123,{}, {chassis:"x",color:"bad",finish:"x",rims:"x"}])assert.deepEqual(normalizeGarage(bad),DEFAULT_GARAGE);});
test("valid profile roundtrip",()=>{const p={chassis:"suv",color:"#aabbcc",finish:"matte",rims:"bronze"};assert.deepEqual(normalizeGarage(JSON.parse(JSON.stringify(p))),p);});
test("color normalized",()=>assert.equal(normalizeGarage({color:"#AABBCC"}).color,"#aabbcc"));
