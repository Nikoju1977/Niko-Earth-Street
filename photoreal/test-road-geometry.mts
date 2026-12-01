import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanRoadPoints, interiorPortal, roadNormal} from '../frontend/src/viewer/roadGeometry.ts';
import type {RoadPoint} from '../frontend/src/viewer/roadGeometry.ts';
test('rejects malformed and nonfinite coordinates',()=>{
 assert.deepEqual(cleanRoadPoints([[1] as unknown as RoadPoint]),[]);
 assert.deepEqual(cleanRoadPoints([[1,2,3] as unknown as RoadPoint]),[]);
 assert.deepEqual(cleanRoadPoints([[NaN,0]]),[]);
 assert.deepEqual(cleanRoadPoints([[0,Infinity]]),[]);
});
test('deduplicates and isolates input and output',()=>{
 const points:RoadPoint[]=[[0,0],[0.0001,0],[2,3]];
 const result=cleanRoadPoints(points);
 assert.deepEqual(result,[[0,0],[2,3]]);
 points[0][0]=42;
 assert.equal(result[0][0],0);
 result[1][1]=99;
 assert.equal(points[2][1],3);
});
test('portal margins and degenerate normals',()=>{
 assert.equal(interiorPortal([1,1],0,0,10,1),true);
 assert.equal(interiorPortal([0,1],0,0,10,1),false);
 assert.equal(roadNormal([0,0,0],[1,0,0],[2,0,0]),null);
 assert.deepEqual(roadNormal([0,0,0],[0,0,1],[1,0,0]),[0,1,0]);
});
