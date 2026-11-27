import test from 'node:test';import assert from 'node:assert/strict';import {planTiles,triangulate,buildingMesh,roadWidth,roadMesh} from '../native/urban.mjs';import {frame,wanted} from '../geo.mjs';
test('predictive prefetch is bounded and unique',()=>{const f=frame(0,0),base=wanted(f,0,0,0,2),p=planTiles(f,0,0,0,0,-45,2,wanted);assert.ok(p.length>base.length&&p.length<=base.length+8);assert.equal(new Set(p.map(x=>x.key)).size,p.length);assert.equal(p.filter(x=>!x.prefetch).length,base.length);});
test('idle avoids extra requests',()=>{assert.equal(planTiles(frame(48,2),0,0,0,0,0,2,wanted).length,25);});
const poly=[[0,0],[4,0],[4,4],[2,2],[0,4]];
test('concave roof preserves polygon area',()=>{for(const p of [poly,[...poly].reverse()]){const ix=triangulate(p);assert.equal(ix.length,9);let area=0;for(let i=0;i<ix.length;i+=3){const [a,b,c]=ix.slice(i,i+3).map(j=>p[j]);area+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;}assert.equal(area,12);}});
test('reject degenerate roof',()=>assert.equal(triangulate([[0,0],[1,1],[2,2]]),null));
test('walls and roof indices fit vertex count',()=>{const b=buildingMesh(poly,8,2);assert.equal(b.indices.length,39);assert.ok(Math.max(...b.indices)<b.vertices.length/5);assert.equal(b.vertices.at(-4),10);});
test('road strip follows endpoint elevation',()=>{const r=roadMesh([[0,0],[10,0]],4,[1,2]);assert.equal(r.indices.length,6);assert.ok(Math.abs(r.vertices[1]-1.12)<1e-5);assert.ok(Math.abs(r.vertices[11]-2.12)<1e-5);assert.equal(r.vertices[2],2);});
test('width tag and class fallback',()=>{assert.equal(roadWidth({width:'5 m',highway:'footway'}),5);assert.equal(roadWidth({width:'5 ft',highway:'footway'}),1.5);});
