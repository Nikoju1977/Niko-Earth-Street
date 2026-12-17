import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderRestMs,interactionRenderDeadline,sampleFrame} from '../frontend/src/viewer/adaptiveQuality.ts';
test('fast rendering remains unrestricted',()=>{assert.equal(renderRestMs(8),0);assert.equal(renderRestMs(39),0);});
test('slow rendering yields bounded time to UI',()=>{assert.equal(renderRestMs(40),14);assert.equal(renderRestMs(90),30);assert.equal(renderRestMs(249),83);assert.equal(renderRestMs(250),125);assert.equal(renderRestMs(600),300);assert.equal(renderRestMs(2000),300);});
test('open panels retain interaction budget',()=>{assert.equal(renderRestMs(8,true),100);assert.equal(renderRestMs(150,true),300);assert.equal(renderRestMs(250,true),500);assert.equal(renderRestMs(2000,true),1000);});
test('invalid samples are ignored',()=>{for(const n of [NaN,Infinity,-1])assert.equal(renderRestMs(n),0);});

test('intentional menu pacing resets quality measurement window',()=>{
 const active={start:100,frames:40};
 const paused=sampleFrame(active,1100,false);
 assert.deepEqual(paused,{window:{start:-1,frames:0},fps:null});
 const resumed=sampleFrame(paused.window,1200,true);
 assert.deepEqual(resumed,{window:{start:1200,frames:1},fps:null});
});

test('menu and mode transitions preserve render rest and allow DOM updates',()=>{assert.equal(interactionRenderDeadline(0,100),220);assert.equal(interactionRenderDeadline(500,100),500);assert.equal(interactionRenderDeadline(150,100),220);});
