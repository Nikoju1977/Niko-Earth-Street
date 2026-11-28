import test from "node:test";import assert from "node:assert/strict";import {bestFix,validFix,precision,quality} from "../frontend/src/viewer/realityFix.ts";
const f={lat:47,lon:-1,altitude:80,accuracy:4,vertical:10,time:1000};
test("GPS does not invent altitude or average down uncertainty",()=>{assert.equal(bestFix([f,{...f,accuracy:2,altitude:null,vertical:null}])?.altitude,null);assert.equal(precision(f),"approximative ≤5 m horizontal");assert(!validFix({...f,accuracy:-1}));assert(!validFix({...f,lat:99}));assert.equal(bestFix([]),null);});
test("image quality indicators",()=>{const a=new Uint8ClampedArray(16*16*4).fill(100);assert(quality(a,16,16).sharpness<.001);for(let i=0;i<256;i++)for(let c=0;c<3;c++)a[i*4+c]=i%2?255:0;assert(quality(a,16,16).sharpness>100);});
