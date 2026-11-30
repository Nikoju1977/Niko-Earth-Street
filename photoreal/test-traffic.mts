import test from "node:test";import assert from "node:assert/strict";import {makeGraph,pose,nextEdge,stepAgent,trafficBudget,type Agent} from "../frontend/src/viewer/trafficLogic.ts";
const g=makeGraph([new Float32Array([0,0,0,-40,6,3,10,0,-40,30,-40,6,3,10,30,-40,30,-80,2,2,1.45])]);
const e=[...g.edges.values()][0];
test("right-hand lanes and pedestrian offsets",()=>{const p=pose(e,20,"car");assert.equal(p.x,1.5);assert.equal(p.z,-20);assert.equal(pose(e,20,"ped").x,3.65);assert.equal(g.edges.size,6);});
test("no U-turn or vehicle on pedestrian-only path",()=>{const next=nextEdge(g,e,"car",0);assert(next);assert.equal(next.to,"60:-80");assert.equal(nextEdge(g,next,"car",0),null);});
test("agents move, stop at obstruction and do not teleport",()=>{let a:Agent={edge:e.id,t:5,speed:0,kind:"car",...pose(e,5,"car"),seed:0};for(let i=0;i<100;i++){const n=stepAgent(g,a,.05,10,()=>true);assert(Math.hypot(n.x-a.x,n.z-a.z)<=.71);a=n;}assert(a.t>5);const stopped=stepAgent(g,a,.05,10,()=>false);assert.equal(stopped.speed,0);assert.equal(stopped.x,a.x);assert.equal(stopped.z,a.z);});
test("traffic budgets bounded on mobile",()=>{assert(trafficBudget(true,0).cars<trafficBudget(false,0).cars);assert(trafficBudget(true,4).cars<trafficBudget(true,0).cars);});

test("traffic rejects invalid clocks and honors zero-speed obstacle cap",()=>{
 const a:Agent={edge:e.id,t:5,speed:5,kind:"car",...pose(e,5,"car"),seed:0};
 for(const [dt,limit] of [[NaN,10],[.05,NaN],[.05,-1],[.05,0]]){
   const b=stepAgent(g,a,dt,limit,()=>true);assert.equal(b.speed,0);assert(Number.isFinite(b.x)&&Number.isFinite(b.z));
 }
});

test("agent traffic: stationary cap cannot cause lateral creep; malformed choice seeds remain safe",()=>{const graph=makeGraph([new Float32Array([0,0,0,-40,6,3,10,0,-40,30,-40,6,3,10,0,-40,-30,-40,6,3,10])]);const edge=[...graph.edges.values()][0],a:Agent={edge:edge.id,t:20,speed:5,kind:"car",...pose(edge,20,"car"),seed:0};const off={...a,x:a.x+.6};assert.deepEqual(stepAgent(graph,off,.05,0,()=>true),{...off,speed:0});assert.deepEqual(stepAgent(graph,a,0,10,()=>true),a);assert(nextEdge(graph,edge,"car",.5));assert(nextEdge(graph,edge,"car",NaN));assert(stepAgent(graph,a,.05,10,()=>true).t>a.t);});
