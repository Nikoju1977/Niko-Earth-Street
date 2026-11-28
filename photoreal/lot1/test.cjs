const assert = require('node:assert/strict');
const {compactMesh}=require('./test-build/compactMesh.js');
const {nextQuality}=require('./test-build/adaptiveQuality.js');
function mesh(n,make){const m={pos:new Float32Array(n*3),nor:new Float32Array(n*3),uv:new Float32Array(n*2),col:new Float32Array(n*3)};for(let i=0;i<n;i++) make(m,i);return m;}
function verify(m,c){if(!c.index)return;for(const [a,s] of [['pos',3],['nor',3],['uv',2],['col',3]]){let x=new Uint32Array(m[a].buffer),y=new Uint32Array(c[a].buffer);for(let i=0;i<c.index.length;i++)for(let k=0;k<s;k++)assert.equal(x[i*s+k],y[c.index[i]*s+k]);}}
const n=60000;
const m=mesh(n,(m,i)=>{const j=i%6;m.pos[i*3]=j%3;m.pos[i*3+2]=Math.floor(j/3);m.nor[i*3+1]=1;m.uv[i*2]=j%3;m.col[i*3]=0.5;});
const c=compactMesh(m);assert(c.index instanceof Uint16Array);verify(m,c);assert.equal(c.pos.length/3,6);
const bytes=m=>['pos','nor','uv','col','index'].reduce((s,k)=>s+(m[k]?.byteLength||0),0);
console.log(`Repeated triangles: ${bytes(m)} -> ${bytes(c)} bytes; ${(100*(1-bytes(c)/bytes(m))).toFixed(2)}% less (synthetic only)`);
const seam=mesh(120,(m,i)=>{m.uv[i*2]=i%2;m.nor[i*3+1]=i%3;m.col[i*3]=i%5;});const s=compactMesh(seam);verify(seam,s);assert.equal(s.pos.length/3,30);
const unique=mesh(120,(m,i)=>{m.pos[i*3]=i});assert.equal(compactMesh(unique),unique);
const wide=mesh(210000,(m,i)=>{m.pos[i*3]=i%70000});const w=compactMesh(wide);assert(w.index instanceof Uint32Array);verify(wide,w);
assert.equal(compactMesh(mesh(3,()=>{})).index,undefined);
assert.equal(compactMesh(c),c);
let q={level:0,slow:0,fast:0};q=nextQuality(q,30);assert.equal(q.level,0);q=nextQuality(q,30);assert.equal(q.level,1);
for(let i=0;i<5;i++)q=nextQuality(q,60);assert.equal(q.level,1);q=nextQuality(q,45);assert.equal(q.fast,0);
for(let i=0;i<6;i++)q=nextQuality(q,60);assert.equal(q.level,0);
q=nextQuality({level:2,slow:1,fast:0},10,false);assert.deepEqual(q,{level:2,slow:0,fast:0});
for(let i=0;i<20;i++)q=nextQuality(q,10);assert.equal(q.level,4);
console.log('PASS: exact reconstructed attributes, seams, index widths, no-gain fallback, small mesh, idempotency, hysteresis, pause and limits');
const quad=mesh(60000,(m,i)=>{const j=[0,1,2,0,2,3][i%6];m.pos[i*3]=Math.floor(i/6)*2+(j%2);m.pos[i*3+2]=Math.floor(j/2);m.nor[i*3+1]=1;m.uv[i*2]=j%2;m.uv[i*2+1]=Math.floor(j/2);});
const qc=compactMesh(quad);verify(quad,qc);assert.equal(qc.pos.length/3,40000);console.log(`Independent quads: ${bytes(quad)} -> ${bytes(qc)} bytes; ${(100*(1-bytes(qc)/bytes(quad))).toFixed(2)}% less (synthetic only)`);
