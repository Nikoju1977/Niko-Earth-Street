import {chromium} from "playwright";
import assert from "node:assert/strict";
const mode=process.env.QA_MODE;
const browser=await chromium.launch({channel:"chrome",args:["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 for(const [name,viewport] of [["desktop",{width:1000,height:720}],["mobile",{width:390,height:844}]]){
  const page=await browser.newPage({viewport,hasTouch:name==="mobile"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
   if(mode==="provider"){
    await page.route("https://www.tiktok.com/player/v1/**",r=>r.fulfill({contentType:"text/html",body:`<!doctype html><html><body><button id="touch">Touch</button><p role="status">Waiting</p><script>document.getElementById('touch').addEventListener('click',e=>{if(e.isTrusted)document.querySelector('[role=status]').textContent='Touch OK';});</script></body></html>`}));
   }
   await page.goto("http://127.0.0.1:4177/rave-media-qa.html");
   await page.waitForFunction(()=>typeof window.raveMediaQA==="function");
   const panel=page.getByTestId("stadium-panel");
   if(mode==="mp4"){
    await panel.getByTestId("stadium-video-file").setInputFiles(process.env.RUNNER_TEMP+"/qa-h264.mp4");
    const video=page.getByTestId("stadium-media");
    await page.waitForFunction(()=>{const v=document.querySelector('[data-testid="stadium-media"]');return v?.videoWidth===320&&v.currentTime>0&&!v.paused&&window.raveMediaQA().hasTexture;});
    const result=await page.evaluate(()=>window.raveMediaQA());assert.equal(result.glError,0);assert(result.draws>0);
    await page.getByTestId("stadium-local-controls").getByRole("button",{name:"Agrandir vidéo"}).click();
    assert.equal(await video.evaluate(v=>v.controls),true);
    await page.getByTestId("stadium-native-screen").getByRole("button",{name:"Retour à la LED"}).click();
    await page.getByTestId("stadium-local-controls").getByRole("button",{name:"Arrêter vidéo"}).click();
    await page.waitForFunction(()=>!window.raveMediaQA().hasTexture);
    console.log(name,"actual MP4 decoding, WebGL texture and stop verified");
   }else if(mode==="provider"){
    await panel.getByPlaceholder("https://…/clip.mp4").fill("https://www.tiktok.com/@dj/video/6718335390845095173");
    await panel.getByRole("button",{name:"Regarder dans le jeu"}).click();
    const official=page.getByTestId("stadium-touch-player");
    await page.waitForFunction(()=>document.querySelector('[data-testid="stadium-touch-player"]')?.dataset.projected==="true");
    await page.getByTestId("stadium-touch-controls").getByRole("button",{name:"Agrandir écran"}).click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="stadium-touch-player"]')?.matches(":modal"));
    const frame=official.frameLocator("iframe"),button=frame.getByRole("button",{name:"Touch",exact:true});
    await button.waitFor();
    await button.evaluate(el=>{const events=[];Object.assign(el.ownerDocument.defaultView,{qaEvents:events});for(const type of ["pointerdown","pointerup","click","touchstart","touchend"])el.addEventListener(type,e=>events.push({type:e.type,trusted:e.isTrusted}));});
    if(name==="mobile")await button.tap();else await button.click();
    await frame.getByRole("status").filter({hasText:"Touch OK"}).waitFor({timeout:10000});
    const events=await button.evaluate(el=>el.ownerDocument.defaultView.qaEvents);
    assert(events.some(e=>e.type==="click"&&e.trusted));console.log(name,"mocked official iframe trusted click",JSON.stringify(events));
    await official.getByRole("button",{name:"Retour à la LED"}).click();
    await page.waitForFunction(()=>{const e=document.querySelector('[data-testid="stadium-touch-player"]');return e?.open&&!e.matches(":modal");});
   }else throw Error("Unknown QA mode");
   assert.deepEqual(errors,[]);
  }catch(e){
   const details=await page.evaluate(()=>{const v=document.querySelector('[data-testid="stadium-media"]'),el=document.querySelector('[data-testid="stadium-touch-player"]');return {video:v&&{width:v.videoWidth,error:v.error?.message,paused:v.paused,time:v.currentTime,codec:v.canPlayType('video/mp4; codecs="avc1.42E01E"')},dialog:el&&{modal:el.matches(":modal"),open:el.open,rect:el.getBoundingClientRect().toJSON()},texture:window.raveMediaQA?.()};});
   console.error(name,mode,JSON.stringify(details),JSON.stringify(errors));await page.screenshot({path:process.env.RUNNER_TEMP+"/"+mode+"-"+name+"-failure.png"}).catch(()=>{});throw e;
  }finally{await page.close();}
 }
}finally{await browser.close();}
