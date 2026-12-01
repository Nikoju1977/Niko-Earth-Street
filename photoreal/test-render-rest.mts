import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderRestMs} from '../frontend/src/viewer/adaptiveQuality.ts';
test('fast rendering remains unrestricted',()=>{assert.equal(renderRestMs(8),0);assert.equal(renderRestMs(39),0);});
test('slow rendering yields bounded time to UI',()=>{assert.equal(renderRestMs(40),14);assert.equal(renderRestMs(90),30);assert.equal(renderRestMs(600),96);});
test('open panels retain interaction budget',()=>{assert.equal(renderRestMs(8,true),32);assert.equal(renderRestMs(150,true),50);});
test('invalid samples are ignored',()=>{for(const n of [NaN,Infinity,-1])assert.equal(renderRestMs(n),0);});
