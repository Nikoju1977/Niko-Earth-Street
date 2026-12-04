import test from "node:test";import assert from "node:assert/strict";import {mercatorBounds,orthoWmsUrl} from "../frontend/src/viewer/ignOrtho.ts";
test("shared tile edges and WMS exact extent",()=>{const a=mercatorBounds(8128,5730),b=mercatorBounds(8129,5730),c=mercatorBounds(8128,5731);assert(Math.abs(a[2]-b[0])<1e-8);assert(Math.abs(a[1]-c[3])<1e-8);const u=new URL(orthoWmsUrl(8128,5730,2048));assert.equal(u.searchParams.get("CRS"),"EPSG:3857");assert.deepEqual(u.searchParams.get("BBOX")!.split(",").map(Number),a);assert.equal(u.searchParams.get("WIDTH"),"2048");assert.throws(()=>mercatorBounds(-1,0));assert.throws(()=>orthoWmsUrl(1,1,4096));});

import {residentPhotoSize,photoTextureBytes} from "../frontend/src/viewer/motion.ts";
test("resident photo textures shrink only under reduced graphics budget",()=>{
 assert.equal(residentPhotoSize(2048,1024,2048),2048);
 assert.equal(residentPhotoSize(2048,1024,1024),1024);
 assert.equal(residentPhotoSize(1024,512,1024),512);
 assert.equal(residentPhotoSize(512,1024,1024),512);
 assert.throws(()=>residentPhotoSize(4096,1024,1024));
});
test("RGBA8 mipmapped texture storage estimate decreases by about 75 percent per halving",()=>{
 assert.equal(photoTextureBytes(2048),22369620);
 assert.equal(photoTextureBytes(1024),5592404);
 assert.equal(photoTextureBytes(512),1398100);
 assert(photoTextureBytes(1024)/photoTextureBytes(2048)<.251);
});

import {CONIFER_PROFILE,CONIFER_PROFILE_COARSE,canopyRadius,seededNoise} from "../frontend/src/viewer/landscapeDetail.ts";
test("tree silhouettes remain bounded and deterministic",()=>{
 assert.equal(CONIFER_PROFILE[0][0],0);assert.equal(CONIFER_PROFILE.at(-1)?.[0],0);assert.equal(CONIFER_PROFILE.at(-1)?.[1],2.6);
 assert(CONIFER_PROFILE_COARSE.length<=12);assert(CONIFER_PROFILE.length<=20);assert(CONIFER_PROFILE.length>CONIFER_PROFILE_COARSE.length);for(const profile of [CONIFER_PROFILE,CONIFER_PROFILE_COARSE])for(let i=1;i<profile.length;i++)assert(profile[i][1]>=profile[i-1][1]);
 assert((CONIFER_PROFILE_COARSE.length-1)*8*2<=176);assert((CONIFER_PROFILE.length-1)*8*2<=304);
 for(let i=0;i<100;i++){const r=canopyRadius(Math.sin(i),Math.cos(i),Math.sin(i*2));assert(r>=.859&&r<=1.141);}
});
test("procedural texture noise is repeatable and stays in range",()=>{const a=seededNoise(123),b=seededNoise(123);for(let i=0;i<100;i++){const x=a();assert.equal(x,b());assert(x>=0&&x<1);}assert.notEqual(seededNoise(1)(),seededNoise(2)());});

import {cleanRoadPoints,interiorPortal,roadNormal} from "../frontend/src/viewer/roadGeometry.ts";
test("road geometry ignores duplicate or corrupt points before bridge and tunnel construction",()=>{assert.deepEqual(cleanRoadPoints([[0,0],[0,0],[.00001,0],[10,4]]),[[0,0],[10,4]]);assert.deepEqual(cleanRoadPoints([[0,0],[NaN,4]]),[]);assert.deepEqual(cleanRoadPoints([]),[]);});
test("tunnel portal margins are tile-relative across positive and negative origins",()=>{for(const [ox,oz] of [[0,0],[-4000,8000],[12000,-9000]]){assert(interiorPortal([ox+50,oz+70],ox,oz,1000,40));assert(!interiorPortal([ox+39,oz+70],ox,oz,1000,40));assert(!interiorPortal([ox+961,oz+70],ox,oz,1000,40));}});
test("road slopes produce physical unit normals and underside winding is reversed",()=>{const a=[0,0,0],b=[0,2,-10],c=[-4,2,-10];const n=roadNormal(a,b,c)!;assert(n[1]>0&&n[2]>0);assert(Math.abs(Math.hypot(...n)-1)<1e-12);assert.deepEqual(roadNormal(a,a,c),null);const reverse=roadNormal(c,b,a)!;assert(n.every((v,i)=>Math.abs(v+reverse[i])<1e-12));});

import {fetchWorldRoute,parseRoute} from "../frontend/src/viewer/worldRoute.ts";
test("agent navigation: cancellation wins after decoding and provider failure falls back",async()=>{const a={lat:47,lon:-1},b={lat:47.01,lon:-1},payload={code:"Ok",routes:[{geometry:{type:"LineString",coordinates:[[-1,47],[-1,47.01]]},distance:1112,duration:90}]};const original=globalThis.fetch;try{const ctrl=new AbortController();let calls=0;globalThis.fetch=async()=>{calls++;return {ok:true,json:async()=>{ctrl.abort();return payload;}} as Response;};await assert.rejects(fetchWorldRoute(a,b,ctrl.signal),{name:"AbortError"});assert.equal(calls,1);calls=0;globalThis.fetch=async()=>{calls++;if(calls===1)throw Error("offline");return {ok:true,json:async()=>payload} as Response;};assert.deepEqual(await fetchWorldRoute(a,b,new AbortController().signal),parseRoute(payload));assert.equal(calls,2);}finally{globalThis.fetch=original;}});

import {facadeProject} from "../frontend/src/viewer/facadePhoto.ts";
test("facade photograph rectification preserves all four control points and rejects crossings",()=>{const q:[[number,number],[number,number],[number,number],[number,number]]=[[.1,.2],[.8,.1],[.9,.8],[.2,.9]];const f=facadeProject(q);for(const [i,p] of ([[0,0],[1,0],[1,1],[0,1]] as const).entries())assert(f(...p).every((v,k)=>Math.abs(v-q[i][k])<1e-10));assert(f(.5,.5).every(v=>v>0&&v<1));assert.throws(()=>facadeProject([q[0],q[2],q[1],q[3]]));assert.throws(()=>facadeProject([[0,0],[0,0],[1,1],[0,1]]));});

import {HOUSE_STYLES,houseStyle,inferredRoofHeight,selectHouseStyle} from "../frontend/src/viewer/houseStyle.ts";
test("six residential styles vary windows, wall finishes and roof slopes within bounded geometry",()=>{assert.equal(HOUSE_STYLES.length,6);assert.equal(new Set(HOUSE_STYLES.map(s=>s.wall)).size,6);assert.equal(new Set(HOUSE_STYLES.map(s=>s.windowWidth)).size,6);assert.equal(new Set(Array.from({length:60},(_,i)=>houseStyle(i/60).name)).size,6);for(const seed of [NaN,-1,0,.2,.4,.6,.8,1,100]){const r=inferredRoofHeight(12,seed);assert(r>=.3&&r<=7);assert.equal(houseStyle(seed),houseStyle(seed));}assert.equal(inferredRoofHeight(NaN,.2),.3);});

test("agent architecture selects bounded archetypes compatible with area and height",()=>{for(let i=0;i<100;i++){const s=i/100;assert(["farm","stone"].includes(selectHouseStyle(s,25,4).name));assert(["white","cream","modern","granite"].includes(selectHouseStyle(s,250,6).name));assert(["white","cream","modern","granite"].includes(selectHouseStyle(s,80,11).name));assert.equal(selectHouseStyle(s,NaN,8),houseStyle(s));}assert.equal(new Set(Array.from({length:100},(_,i)=>selectHouseStyle(i/100,80,7).name)).size,6);});

import {showSurfaceRoad} from "../frontend/src/viewer/motion.ts";
test("ground-level roads stay sharp over IGN imagery while aerial views retain actual photo detail",()=>{
 for(const size of [512,1024,2048])for(const alt of [0,1.7,10,44.9])assert.equal(showSurfaceRoad(size,alt),true);
 assert.equal(showSurfaceRoad(2048,45),false);assert.equal(showSurfaceRoad(2048,200),false);
 assert.equal(showSurfaceRoad(1024,200),true);assert.equal(showSurfaceRoad(512,200),true);
 assert.equal(showSurfaceRoad(2048,NaN),true);
});

import {findCarRoadStart,hasCarExit} from "../frontend/src/viewer/roadSpawn.ts";
const road=(x1:number,z1:number,x2:number,z2:number,width=6,flags=3)=>[x1,z1,x2,z2,width,flags,12.5];
test("arriving in a car aligns with the nearest drivable road, not the nearby footpath",()=>{
 const roads=new Float32Array([...road(-50,0,50,0,3,2),...road(-50,7,50,7)]);
 const start=findCarRoadStart([roads],0,0,0,30,()=>false);
 assert(start);assert.equal(start.z,7);assert(Math.abs(Math.cos(start.yaw))<1e-10);
});
test("an unobstructed footprint alone is not enough: turn away from a wall in the exit path",()=>{
 const blocked=(x:number)=>x>=2;
 assert.equal(hasCarExit({x:0,z:0,yaw:-Math.PI/2},blocked),false);
 const start=findCarRoadStart([new Float32Array(road(-8,0,8,0))],0,0,-Math.PI/2,1,blocked);
 assert(start);assert(Math.sin(start.yaw)>0);assert(hasCarExit(start,blocked));
});
test("do not place the car on unloaded, out-of-range or fully blocked roads",()=>{
 const roads=new Float32Array([...road(-50,7,50,7),...road(-50,20,50,20,2)]);
 assert.equal(findCarRoadStart([roads],0,0,0,6,()=>false),null);
 assert.equal(findCarRoadStart([roads],0,0,0,40,()=>true),null);
 assert.equal(findCarRoadStart([roads],NaN,0,0,40,()=>false),null);
});

import {roadClearance} from "../frontend/src/viewer/roadClearance.ts";
import {STREET_PILOT,PILOT_SLAB_LIMIT,facadeBayCount,facadeFloorUV,inPilot,pilotStreetKind,pilotSlabs} from "../frontend/src/viewer/streetPilot.ts";
test("street pilot: bounded, two shallow pavement bands outside the roadway",()=>{
  const slabs=pilotSlabs([-30,0],[30,0],6,[0,0],()=>true,PILOT_SLAB_LIMIT);
  assert(slabs.length>10);
  assert(slabs.every(s=>Math.abs(s.innerA[1])>3&&Math.abs(s.outerA[1])-Math.abs(s.innerA[1])>1));
  assert.equal(pilotSlabs([-30,0],[30,0],6,[0,0],()=>true,3).length,3);
  assert.deepEqual(pilotSlabs([400,0],[430,0],6,[0,0],()=>true,3),[]);
  assert.deepEqual(pilotSlabs([1,1],[1,1],6,[0,0],()=>true,3),[]);
  assert(inPilot(STREET_PILOT.radius,0,[0,0]));
  assert(!inPilot(STREET_PILOT.radius+.01,0,[0,0]));
});
test("street pilot: no slab crosses a side street and no highway, bridge or tunnel is paved",()=>{
  const roads=roadClearance();
  roads.add([-60,0],[60,0],6,1.3,1);
  roads.add([0,-40],[0,40],5,1.3,2);
  assert(roads.blocks(20,3.2));assert(!roads.blocks(20,3.2,1));
  const slabs=pilotSlabs([-30,0],[30,0],6,[0,0],p=>!roads.blocks(...p,1),250);
  assert(slabs.length>0&&slabs.every(s=>Math.sign(s.innerA[0])===Math.sign(s.innerB[0])&&Math.abs(s.innerA[0])>3.8&&Math.abs(s.innerB[0])>3.8));
  assert(pilotStreetKind("tertiary",false,false));
  for (const kind of ["trunk","motorway","path","rail"]) assert(!pilotStreetKind(kind,false,false));
  assert(!pilotStreetKind("minor",true,false)&&!pilotStreetKind("minor",false,true));
});
test("pilot façade cells meet at integer UV boundaries across different widths",()=>{
  assert.equal(facadeBayCount(6,7.2),1);
  assert.equal(facadeBayCount(15,7.2),2);
  assert.equal(facadeBayCount(32,7.2),4);
  assert.deepEqual(facadeFloorUV(0,4.2,0,3.3,false),[0,1]);
  assert.deepEqual(facadeFloorUV(0,7.1,0,3.3,false),[0,2]);
  assert.deepEqual(facadeFloorUV(8,12,9,3.6,true),[-1/3,1]);
});

import {facadeEdge} from "../frontend/src/viewer/streetFacades.ts";
const relief={base:-.8,grade:0,top:7.25,windowWidth:1.28,windowHeight:1.34,shutters:true,seed:.39};
test("detailed facade: panes recessed 23 cm behind cut-out walls, no coplanar painted window",()=>{
 const qs=facadeEdge([0,0],[12,0],relief,true);
 const panes=qs.filter(q=>q.surface==="pane"||q.surface==="paneTop");
 assert(panes.length>12);
 for(const q of panes){
  assert(q.vertices.every(p=>Math.abs(p[2]-.23)<1e-10));
  const [x,y]=q.vertices.reduce(([x,y],p)=>[x+p[0]/4,y+p[1]/4],[0,0]);
  assert(!qs.filter(a=>a.surface==="wall"||a.surface==="base").some(a=>{
   const xs=a.vertices.map(p=>p[0]),ys=a.vertices.map(p=>p[1]);return x>Math.min(...xs)&&x<Math.max(...xs)&&y>Math.min(...ys)&&y<Math.max(...ys);
  }));
 }
 assert(qs.some(q=>q.surface==="door"));assert(!facadeEdge([0,0],[12,0],relief,false).some(q=>q.surface==="door"));
});
test("detailed facade: accurate outward normals, multiple surfaces, bounded floor count",()=>{
 const qs=facadeEdge([0,0],[7,4],relief,false);
 assert(qs.some(q=>q.surface==="stone"&&q.normal[1]>.99));
 assert(qs.some(q=>q.surface==="reveal"&&q.normal[1]<-.99));
 assert(qs.every(q=>Math.abs(Math.hypot(...q.normal)-1)<1e-9&&q.vertices.every(p=>p[1]<=relief.top)));
 assert(facadeEdge([0,0],[1,0],relief,true).every(q=>["base","wall","stone"].includes(q.surface)));
 assert.deepEqual(facadeEdge([0,0],[0,0],relief,true),[]);
});

test("street details add gutters, drainpipe, metal fittings and a raised plinth within the facade envelope",()=>{
 const main=facadeEdge([0,0],[12,0],relief,true);
 const side=facadeEdge([0,0],[12,0],relief,false);
 const zinc=main.filter(q=>q.surface==="zinc"),sideZinc=side.filter(q=>q.surface==="zinc");
 assert(zinc.length>sideZinc.length&&sideZinc.length===4);
 assert(zinc.flatMap(q=>q.vertices).every(p=>p[0]>=0&&p[0]<=12&&p[1]<=relief.top&&p[2]<0&&p[2]>-.21));
 assert(zinc.some(q=>q.vertices.some(p=>p[1]<.3)));
 assert(main.some(q=>q.surface==="hardware"&&q.vertices.some(p=>p[2]<0)));
 assert(main.some(q=>q.surface==="stone"&&q.vertices.some(p=>p[1]===.43&&p[2]<0)));
 assert(main.length<510);
});

import {containedRoof,clippedGable} from "../frontend/src/viewer/containedRoofs.ts";
import {useVillageBuildings} from "../frontend/src/viewer/villageBuildings.ts";
import {VILLAGE_BUILDINGS} from "../frontend/src/viewer/villageIgnData.ts";
test("village roof: all pitched triangles stay inside the true convex footprint",()=>{
 const pts=[[0,0],[12,0],[11,7],[1,6]] as const;
 for(const kind of ["gable","hip"] as const){
  const r=containedRoof(pts,4.2,2.3,kind)!;
  assert(r&&Math.abs(r.effectiveRise-2.3)<1e-8);
  for(const tri of [...r.roof,...r.sides])for(const [x,y,z] of tri){
   assert(y>=4.2&&y<=6.5);
   for(let i=0;i<pts.length;i++){
    const [a,b]=pts[i],[c,d]=pts[(i+1)%pts.length];
    assert((c-a)*(z-b)-(d-b)*(x-a)>-1e-8);
   }
  }
 }
 assert(containedRoof([[0,0],[4,0],[8,0],[8,5],[0,5]],4,2,"gable"));
 assert.equal(containedRoof([[0,0],[8,0],[8,3],[3,3],[3,8],[0,8]],4,2,"hip"),null);
 assert.equal(containedRoof([[0,0],[7,7],[0,7],[7,0]],4,2,"gable"),null);
});
test("IGN village pack supplies measured heights only in the public pilot tile",()=>{
 const b=useVillageBuildings([],VILLAGE_BUILDINGS,8128,5725,4096);
 assert.equal(b.length,370);
 assert(b.filter(i=>i.village!.eave!=null).length>330);
 assert(b.some(i=>i.village!.eave!=null&&i.h<4&&i.village!.use!==2));
 assert(b.some(i=>i.church));
 assert.equal(useVillageBuildings([],VILLAGE_BUILDINGS,8128,5725,4096,"coarse").length,0);
 assert.equal(useVillageBuildings([],VILLAGE_BUILDINGS,8129,5725,4096).length,0);
 assert.equal(useVillageBuildings([],VILLAGE_BUILDINGS.slice(0,20),8128,5725,4096).length,0);
});
test("village roof: concave L-shape keeps exact plan area with no triangles in the missing wing",()=>{
 const l=[[0,0],[8,0],[8,3],[3,3],[3,8],[0,8]] as const;
 const r=clippedGable(l,[[0,1,3],[1,2,3],[0,3,5],[3,4,5]],[4,2.1],[1,0],4,2)!;
 assert(r&&r.roof.length>4&&r.sides.length>0);
 let area=0;
 for(const [a,b,c] of r.roof){
  area+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))/2;
  for(const v of [a,b,c])assert(!(v[0]>3.00001&&v[2]>3.00001));
 }
 assert(Math.abs(area-39)<1e-9);
});
