import test from 'node:test';import assert from 'node:assert/strict';import {footprintIndex,blockedMotion,blockedRadius,blockedVehicle,groundTriangle,smoothHeight} from '../native/movement.mjs';
const b={p:[[1,-2],[1.2,-2],[1.2,2],[1,2]]};
test('swept movement cannot tunnel through thin wall',()=>{const ix=footprintIndex([b]);assert.equal(blockedMotion(ix,0,0,2,0),true);assert.equal(blockedMotion(ix,0,3,2,3),false);});
test('player may exit a building after spawn',()=>assert.equal(blockedMotion(footprintIndex([b]),1.1,0,2,0),false));
test('ground height matches rendered triangle, not bilinear saddle',()=>{const h=new Float32Array([0,0,0,40]);assert.equal(groundTriangle(h,.5,.5,1),0);assert.equal(groundTriangle(h,.75,.75,1),20);assert.equal(groundTriangle(h,1,1,1),40);});
test('camera height converges without overshoot and independent of timestep',()=>{let h=1.7;for(let i=0;i<60;i++)h=smoothHeight(h,90,1/60,5);assert.ok(Math.abs(h-smoothHeight(1.7,90,1,5))<1e-9);assert.ok(h<90&&h>89);});

test('pedestrian clearance detects parallel scrape and permits escape',()=>{const ix=footprintIndex([b]);assert.equal(blockedRadius(ix,.8,-3,.8,3,.32),true);assert.equal(blockedRadius(ix,.4,-3,.4,3,.32),false);assert.equal(blockedRadius(ix,.9,0,.5,0,.32),false);});test('car width and length hit a building before the centre crosses',()=>{const ix=footprintIndex([b]);assert.equal(blockedVehicle(ix,0,0,.2,0,0),true);assert.equal(blockedVehicle(ix,-4,0,-3,0,0),false);});
