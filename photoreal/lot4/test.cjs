const assert=require('node:assert/strict');
const {orthoPlan,orthoUrl,inPilot,loadOrtho}=require(process.argv[2]||'/tmp/raus4test/ignOrtho.js');
(async()=>{
const p=orthoPlan(8128,5730);assert.equal(p.length,16);assert.deepEqual(p[0],{z:16,x:32512,y:22920,left:0,top:0});assert.deepEqual(p[15],{z:16,x:32515,y:22923,left:768,top:768});assert.match(orthoUrl(p[0]),/TILEROW=22920&TILECOL=32512$/);assert.throws(()=>orthoPlan(-1,0));assert.equal(inPilot(47.559508,-1.401836),true);assert.equal(inPilot(48.85,2.35),false);
let active=0,peak=0,closed=0,draw=[];global.document={createElement:()=>({getContext:()=>({drawImage:(b,x,y)=>draw.push([x,y])})})};global.createImageBitmap=async()=>({width:256,height:256,close:()=>closed++});global.fetch=async()=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,1));active--;return {ok:true,headers:new Headers({'content-type':'image/jpeg'}),blob:async()=>new Blob()}};
const cv=await loadOrtho(8128,5730,new AbortController().signal);assert.equal(cv.width,1024);assert.equal(draw.length,16);assert.equal(closed,16);assert.equal(peak,2);assert.equal(new Set(draw.map(String)).size,16);
global.fetch=async()=>({ok:false,headers:new Headers()});await assert.rejects(loadOrtho(8128,5730,new AbortController().signal));const c=new AbortController();c.abort();await assert.rejects(loadOrtho(8128,5730,c.signal));console.log('PASS : subdivision, orientation, bornes, URL, 16 images, concurrence <= 2, fermeture bitmaps, erreurs et annulation. Réseau simulé.');
})().catch(e=>{console.error(e);process.exit(1)});
