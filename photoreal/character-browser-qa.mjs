import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
const out=process.env.QA_OUTPUT||"character-evidence";await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 for(const [name,viewport] of [["desktop",{width:1000,height:720}],["mobile",{width:390,height:844}]]){
  const page=await browser.newPage({viewport,hasTouch:name==="mobile"});const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(/WebGLProgram.*[Ee]rror|Shader Error/.test(m.text()))errors.push(m.text());});
  await page.goto("http://127.0.0.1:4175/character-qa.html");
  await page.waitForFunction(()=>!!window.characterQA);
  for(const style of ["noir","urbain","rave","outdoor"]){const r=await page.evaluate(s=>window.characterQA.style(s),style);assert(r.calls>10&&r.triangles>1000&&r.glError===0&&!r.rig);await page.screenshot({path:out+"/"+name+"-"+style+".png"});}
  const imported=await page.evaluate(()=>window.characterQA.rig());assert(imported.rig&&imported.triangles>0&&imported.glError===0);await page.screenshot({path:out+"/"+name+"-rigged.png"});
  const fallback=await page.evaluate(()=>window.characterQA.clear());assert(!fallback.rig);assert(await page.evaluate(()=>window.characterQA.invalidMotion()));for(const chassis of ["classic","sport","suv","roadster","rally","pickup","gt","electric"]){const v=await page.evaluate(id=>window.vehicleQA(id),chassis);assert(v.calls>10&&v.triangles>1000&&v.error===0);await page.screenshot({path:out+"/"+name+"-car-"+chassis+".png"});const front=await page.evaluate(id=>window.vehicleQA(id,Math.PI),chassis);assert(front.calls>10&&front.calls<350&&front.triangles<180000&&front.error===0);await page.screenshot({path:out+"/"+name+"-car-"+chassis+"-front.png"});}
  const night={};for(const mode of ["off","low","high"]){night[mode]=await page.evaluate(m=>window.nightQA(m),mode);assert.equal(night[mode].error,0);assert(night[mode].calls<350&&night[mode].triangles<180000);await page.screenshot({path:out+"/"+name+"-night-"+mode+".png"});}
  console.log(name,"night pixel luminance",JSON.stringify(night));
  assert(night.low.near>night.off.near+4,"Dipped beam must illuminate nearby asphalt");
  assert(night.high.far>night.off.far+4,"High beam must illuminate distant road sign");
  assert(night.high.far>night.low.far+4,"High beam must extend beyond dipped-beam range");
  assert.deepEqual(errors,[]);console.log(name,JSON.stringify({imported,fallback}));await page.close();
 }
}finally{await browser.close();}
