import test from 'node:test';import assert from 'node:assert/strict';import {CITY_CATALOG,LILLE,NETHERLANDS,cityAt,catalogByURL,streamingProfile} from '../reality/core.mjs';import {testWebGPU} from '../reality/gpu.mjs';
test('Lille photomesh regional selection',()=>{assert.equal(cityAt(50.6292,3.0573),LILLE);assert.equal(catalogByURL(LILLE.url),LILLE);});
test('non photographic 3DBAG never auto selected as photomesh',()=>{assert.equal(cityAt(NETHERLANDS.lat,NETHERLANDS.lon),null);assert.equal(CITY_CATALOG.length,3);});
test('stream quality bounds cache memory',()=>{const a=streamingProfile('eco'),b=streamingProfile('hd');assert.ok(a.cacheBytes<b.cacheBytes);assert.ok(a.maximumScreenSpaceError>b.maximumScreenSpaceError);assert.equal(streamingProfile('auto',2).cacheBytes,a.cacheBytes);});
test('WebGPU unavailable keeps fallback',async()=>{assert.equal((await testWebGPU(null)).ok,false);assert.equal((await testWebGPU({requestAdapter:async()=>null})).ok,false);});
