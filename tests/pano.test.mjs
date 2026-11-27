import test from 'node:test';import assert from 'node:assert/strict';import {gray,match,chain,blend,cylindrical} from '../reality/pano-engine.mjs';
function image(start){const w=120,h=80,data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let k=(x+y*w)*4,t=(x+start)*374761393+y*668265263;t=Math.imul(t^(t>>>13),1274126177);const v=(t^(t>>>16))&255;data.set([v,v,v,255],k);}return {w,h,data,g:gray(data,w,h)};}
test('recover shuffled overlapping real pixel translations',()=>{const a=image(0),b=image(60),m=match(a,b);assert.ok(m);assert.equal(m.dx,60);assert.equal(m.dy,0);const c=chain([b,a]);assert.equal(c.placed.length,2);assert.equal(blend([b,a],c.placed).w,180);});
test('reject blank images and preserve missing transparency',()=>{const a={w:120,h:80,g:new Float32Array(9600)};assert.equal(match(a,a),null);const c=cylindrical(image(0).data,120,80,65);assert.ok(c.w<120&&c.data.length===c.w*c.h*4);});

test('recover odd translations without coarse lattice aliasing',()=>{const a=image(0),b=image(57),m=match(a,b);assert.ok(m);assert.equal(m.dx,57);assert.equal(m.dy,0);});
