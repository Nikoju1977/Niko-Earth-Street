import test from 'node:test';import assert from 'node:assert/strict';import {decodeTile,vectorTiles,fetchVectorStreet} from '../native/vector.mjs';import {coords} from '../geo.mjs';
function v(n){const a=[];while(n>=128){a.push(n%128+128);n=Math.floor(n/128);}a.push(n);return a;}
const f=(k,x)=>[...v(k*8),...v(x)],b=(k,x)=>[...v(k*8+2),...v(x.length),...x],s=x=>[...new TextEncoder().encode(x)],zig=x=>x<0?-2*x-1:2*x;
const packed=(k,x)=>b(k,x.flatMap(v));
function tile(){const g=[9,zig(2000),zig(2000),26,zig(80),0,0,zig(80),zig(-80),0,15];const feat=[...packed(2,[0,0]),...f(3,3),...packed(4,g)];const layer=[...b(1,s('building')),...b(2,feat),...b(3,s('render_height')),...b(4,f(5,12)),...f(5,4096),...f(15,2)];return new Uint8Array(b(3,layer));}
test('real MVT protobuf building geometry and height',()=>{const t=tile(),[lat,lon]=coords((8192+2040/4096)*16,(8192+2040/4096)*16),r=decodeTile(t,8192,8192,lat,lon);assert.equal(r.length,1);assert.equal(r[0].tags.height,'12');assert.equal(r[0].geometry.length,5);assert.deepEqual(r[0].geometry[0],r[0].geometry[4]);});
test('MVT rejects malformed data',()=>assert.throws(()=>decodeTile(new Uint8Array([26,200]),0,0,0,0),/MVT/));
test('vector tiles bounded and wrapped',()=>{for(const p of [[0,179.999],[47.55,-1.4],[85,0]]){const t=vectorTiles(...p);assert.ok(t.length>0&&t.length<=4);assert.ok(t.every(x=>x.x>=0&&x.x<16384&&x.y>=0&&x.y<16384));}});
test('vector fetch decodes fixture, labels provider',async()=>{const [lat,lon]=coords((8192+2040/4096)*16,(8192+2040/4096)*16),r=await fetchVectorStreet(lat,lon,null,async url=>({ok:true,headers:new Headers(),arrayBuffer:async()=>tile().buffer}));assert.equal(r.provider,'OpenFreeMap');assert.ok(r.elements.length>=1);});

import {lineDistance} from '../native/vector.mjs';
test('nearby long road selected by segment, not endpoint',()=>assert.equal(lineDistance([[-100,2],[100,2]]),2));
