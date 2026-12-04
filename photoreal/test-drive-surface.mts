import test from "node:test";
import assert from "node:assert/strict";
import {blocksRoadWater,levelCoastalWater,makeWaterMask,uniqueRoadLines,waterAt,roadCarriesCar} from "../frontend/src/viewer/driveSurface.ts";
import {driveCar,initialDrive} from "../frontend/src/viewer/car.ts";
import {renderBudget} from "../frontend/src/viewer/motion.ts";
const rect=(a:number,b:number,c:number,d:number)=>[a,b,c,b,c,d,a,d,a,b];
const bank=makeWaterMask([{kind:"water",rings:[rect(0,20,100,45),rect(70,25,90,35)]}],[],1);
test("polygons stop cars at the bank, not on dry islands",()=>{
  assert.equal(waterAt(bank,25,19),false);
  assert.equal(waterAt(bank,25,20),true);
  assert.equal(waterAt(bank,25,30),true);
  assert.equal(waterAt(bank,80,30),false);
});
test("canal and stream widths match the painted widths; culvert does not block the road",()=>{
  const mask=makeWaterMask([],[{kind:"canal",pts:[0,20,100,20]},
    {kind:"stream",pts:[0,40,100,40],tunnel:true}],1);
  assert(waterAt(mask,30,22.9)); assert(!waterAt(mask,30,23.1)); assert(!waterAt(mask,30,40));
});
test("car deck exception stays inside its width and ends; rail and pedestrian bridges do not count",()=>{
  const deck={pts:[25,19,25,46],hw:2,drive:true};
  assert(!blocksRoadWater(bank,[deck],26,25,100,100));
  assert(blocksRoadWater(bank,[deck],27.1,25,100,100));
  assert(blocksRoadWater(bank,[{...deck,pts:[25,15,25,18]}],25,20,100,100));
  assert(blocksRoadWater(bank,[{...deck,drive:false}],25,25,100,100));
  assert(!roadCarriesCar("rail")&&!roadCarriesCar("pedestrian")&&roadCarriesCar("primary"));
});
test("boosted car stops before water but crosses the same water on a car bridge",()=>{
  const initial={...initialDrive,x:25,z:8,yaw:Math.PI,speed:45,steer:0};
  const go={throttle:1,steer:0,brake:false,boost:true};
  const step=(drive:boolean)=>{
    let state=initial;
    for(let i=0;i<180;i++){
      state=driveCar(state,go,1/60,(x,z,yaw)=>{
        for(const longitudinal of [-2.4,0,2.4])for(const lateral of [-.92,0,.92]){
          const a=x-Math.sin(yaw)*longitudinal+Math.cos(yaw)*lateral;
          const b=z-Math.cos(yaw)*longitudinal-Math.sin(yaw)*lateral;
          if(blocksRoadWater(bank,[{pts:[25,16,25,50],hw:2,drive}],a,b,100,100))return true;
        }
        return false;
      });
    }
    return state;
  };
  assert(step(false).z<17.6);assert(step(true).z>45);
});
test("exact duplicate carriageways collapse, not bridges, tunnels, rail or separate approaches",()=>{
  const a={kind:"minor",pts:[0,0,10,10]},b={kind:"primary",pts:[10,10,10,10,0,0]};
  const bridge={...a,bridge:true},tunnel={...a,tunnel:true},rail={...a,kind:"rail"},adjacent={...a,pts:[0,1,10,11]};
  assert.deepEqual(uniqueRoadLines([a,b,bridge,tunnel,rail,adjacent],r=>r.kind==="primary"?2:1),[b,bridge,tunnel,rail,adjacent]);
});
test("mobile automatic mode limits fill and disables dynamic sun shadows; desktop quality stays unchanged",()=>{
  const w=412,h=915,ratio=3;const mobile=renderBudget(w,h,ratio,"auto",0,true);
  assert.equal(mobile.ratio,1.15);assert(!mobile.shadow);
  assert(renderBudget(w,h,ratio,"detail",0,true).shadow);
  assert.deepEqual(renderBudget(w,h,ratio,"auto",0,false),{ratio:1.75,shadow:true});
});

test("coastal water loses spurious relief while dry islands and inland lakes retain elevations",()=>{
  const sea=makeWaterMask([{kind:"water",rings:[rect(0,0,20,32),rect(9,9,13,13)]}],[],1);
  const h=Float32Array.from({length:33*33},(_,i)=>i%33>=21||(i%33===11&&Math.floor(i/33)===11)?38:.8);
  h[16*33+5]=42;
  const level=levelCoastalWater(h,33,32,sea);
  assert.equal(level[16*33+5],0);assert.equal(h[16*33+5],42);
  assert.equal(level[11*33+11],38);assert.equal(level[16*33+21],38);
  const alpine=Float32Array.from(h,()=>400);
  assert.equal(levelCoastalWater(alpine,33,32,sea),alpine);
  const lake=makeWaterMask([{kind:"water",rings:[rect(8,8,24,24)]}],[],1);
  assert.equal(levelCoastalWater(h,33,32,lake),h);
});
