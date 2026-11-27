import test from 'node:test';import assert from 'node:assert/strict';import {tileMesh,cameraMatrix,elevationGrid,sampleHeight,pixelRatio,preferSource} from '../native/core.mjs';
test('indexed terrain mesh',()=>{let m=tileMesh(0,0,100);assert.equal(m.vertices.length,1445);assert.equal(m.indices.length,1536);assert.ok(Math.max(...m.indices)<289);});
test('adjacent terrain edges',()=>{const a=tileMesh(0,0,100,2),b=tileMesh(100,0,100,2);assert.equal(a.vertices[10],b.vertices[0]);});
test('camera projection',()=>{const m=cameraMatrix([0,0,0],0,0,1);assert.equal(m[11],-1);assert.ok(m[0]>0);});
test('camera translation',()=>{const m=cameraMatrix([10,2,3],0,0,1),q=[10,2,-7,1],p=[0,0,0,0];for(let j=0;j<4;j++)for(let i=0;i<4;i++)p[i]+=m[j*4+i]*q[j];assert.ok(Math.abs(p[0])<1e-5&&Math.abs(p[1])<1e-5&&Math.abs(p[3]-10)<1e-5);});
test('DEM interpolation shared parent edge',()=>{const d=new Uint8Array(64);for(let i=0;i<16;i++){d[i*4]=128;d[i*4+1]=i;d[i*4+3]=255;}const a=elevationGrid(d,4,4,0,0,.5,2),b=elevationGrid(d,4,4,.5,0,.5,2);for(let j=0;j<3;j++)assert.equal(a[j*3+2],b[j*3]);});
test('bilinear player elevation',()=>assert.equal(sampleHeight(new Float32Array([0,10,20,30]),.5,.5,1),15));
test('pixel budget',()=>assert.ok(pixelRatio(4000,3000,3)**2*4000*3000<=2500001));
test('HD priority',()=>{assert.equal(preferSource('EOX','IGN'),true);assert.equal(preferSource('IGN','EOX'),false);});
