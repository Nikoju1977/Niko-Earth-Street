import test from 'node:test';import assert from 'node:assert/strict';import {joystickVector,approachVelocity,motionRate} from '../native/touch.mjs';import {bufferBytes} from '../native/webgpu.mjs';
test('analog stick deadzone and normalized diagonal',()=>{assert.deepEqual(joystickVector(2,2),{x:0,y:0});const a=joystickVector(42,-42);assert.ok(Math.abs(Math.hypot(a.x,a.y)-1)<1e-10);assert.ok(a.x>0&&a.y>0);});
test('analog speed increases continuously',()=>{assert.ok(joystickVector(12,0).x<joystickVector(30,0).x);assert.equal(joystickVector(42,0).x,1);});
test('vehicle acceleration is slower and independent of timestep',()=>{assert.ok(motionRate('drive',true)<motionRate('walk',true));let v=0;for(let i=0;i<60;i++)v=approachVelocity(v,14,1/60,3);assert.ok(Math.abs(v-approachVelocity(0,14,1,3))<1e-9);});
test('GPU buffers are 4-byte aligned',()=>assert.equal(bufferBytes(60,6),100));
