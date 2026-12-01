import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roadClearance} from '../frontend/src/viewer/roadClearance.ts';
test('trees excluded from lanes, verges, endpoints and junctions',()=>{
 const r=roadClearance();
 r.add([0,0],[100,0],8,3);
 r.add([50,-50],[50,50],4,3);
 for(const p of [[0,0],[40,6.99],[105,0],[50,30],[-7,0]])assert.equal(r.blocks(p[0],p[1]),true);
 for(const p of [[10,7.01],[106,6],[56,30],[-8,0]])assert.equal(r.blocks(p[0],p[1]),false);
});
test('diagonal negative coordinates and degenerate segments',()=>{
 const r=roadClearance();
 r.add([-100,-100],[100,100],6,3);
 r.add([200,200],[200,200],4,3);
 assert.equal(r.blocks(-32,-32),true);
 assert.equal(r.blocks(-40,-20),false);
 assert.equal(r.blocks(204,200),true);
 assert.equal(r.blocks(206,200),false);
});
