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
    await page.evaluate(()=>{window.qaInitialVideo=document.querySelector('[data-testid="stadium-media"]');window.qaMediaEvents=[];for(const type of ["loadstart","loadedmetadata","loadeddata","canplay","playing","pause","emptied","error","abort"])window.qaInitialVideo.addEventListener(type,e=>window.qaMediaEvents.push(e.type));});
    await panel.getByTestId("stadium-video-file").setInputFiles(process.env.RUNNER_TEMP+"/qa-h264.mp4");
    await page.waitForFunction(()=>document.querySelector('[data-testid="stadium-panel"]')?.textContent.includes("qa-h264.mp4"));
    assert(await page.evaluate(()=>window.qaInitialVideo===document.querySelector('[data-testid="stadium-media"]')),"Video DOM must survive file selection");
    const video=page.getByTestId("stadium-media");
    await page.waitForFunction(()=>{const v=document.querySelector('[data-testid="stadium-media"]');return v?.videoWidth===320&&v.currentTime>0&&!v.paused&&window.raveMediaQA().hasTexture;});
    const result=await page.evaluate(()=>window.raveMediaQA());assert.equal(result.glError,0);assert(result.draws>0);
    await page.getByTestId("stadium-local-controls").getByRole("button",{name:"Agrandir vidéo"}).click();
    assert.equal(await video.evaluate(v=>v.controls),true);
    assert(await page.evaluate(()=>window.qaInitialVideo===document.querySelector('[data-testid="stadium-media"]')),"Video DOM must survive fullscreen controls");
    await page.getByTestId("stadium-native-screen").getByRole("button",{name:"Retour à la LED"}).click();
    await page.getByTestId("stadium-local-controls").getByRole("button",{name:"Arrêter vidéo"}).click();
    await page.waitForFunction(()=>!window.raveMediaQA().hasTexture);
    console.log(name,"actual MP4 decoding, WebGL texture and stop verified");
   }else if(mode==="provider"){
    await panel.getByPlaceholder("https://…/clip.mp4").fill("https://www.tiktok.com/@dj/video/6718335390845095173");
    await panel.getByRole("button",{name:"Regarder dans le jeu"}).click();
    const official=page.getByTestId("stadium-touch-player");
    await page.waitForFunction(()=>document.querySelector('[data-testid="stadium-touch-player"]')?.dataset.projected==="true");
    await official.locator("iframe").evaluate(el=>{window.qaProviderFrame=el;});
    await page.getByTestId("stadium-touch-controls").getByRole("button",{name:"Agrandir écran"}).click();
    await page.waitForFunction(()=>{const el=document.querySelector('[data-testid="stadium-touch-player"]');return el?.open&&el.dataset.interaction==="focused"&&document.getElementById("root")?.inert===true;});
    assert(await official.evaluate(el=>!el.matches(":modal")&&getComputedStyle(el).position==="fixed"));
    assert(await official.locator("iframe").evaluate(el=>window.qaProviderFrame===el),"Provider iframe identity survives zoom");
    const frame=official.frameLocator("iframe"),button=frame.getByRole("button",{name:"Touch",exact:true});
    await button.waitFor();
    await button.evaluate(el=>{const events=[];Object.assign(el.ownerDocument.defaultView,{qaEvents:events});for(const type of ["pointerdown","pointerup","click","touchstart","touchend"])el.addEventListener(type,e=>{events.push({type:e.type,trusted:e.isTrusted});if(e.type==="click"&&e.isTrusted)el.ownerDocument.querySelector('[role=status]').textContent="Touch OK";});});
    const rect=await button.boundingBox();assert(rect);
    const pos={x:rect.x+rect.width/2,y:rect.y+rect.height/2};
    const hit=await page.evaluate(({x,y})=>{const el=document.elementFromPoint(x,y);return {tag:el?.tagName,title:el?.getAttribute("title"),pointerEvents:el&&getComputedStyle(el).pointerEvents};},pos);
    console.log("provider hit target",name,JSON.stringify(hit));
    assert.equal(hit.tag,"IFRAME");
    assert(await official.locator("iframe").evaluate(el=>!el.closest('[inert]')&&getComputedStyle(el).pointerEvents==='auto'),"Provider must remain interactive outside inert game root");
    if(name==="mobile")await button.tap();else await button.click();
    console.log("provider events after interaction",JSON.stringify(await button.evaluate(el=>el.ownerDocument.defaultView.qaEvents)));
    await frame.getByRole("status").filter({hasText:"Touch OK"}).waitFor({timeout:10000});
    const events=await button.evaluate(el=>el.ownerDocument.defaultView.qaEvents);
    assert(events.some(e=>e.type==="click"&&e.trusted));console.log(name,"mocked official iframe trusted click",JSON.stringify(events));
    await official.getByRole("button",{name:"Retour à la LED"}).click();
    await page.waitForFunction(()=>{const e=document.querySelector('[data-testid="stadium-touch-player"]');return e?.open&&!e.matches(":modal")&&!e.dataset.interaction&&!document.getElementById("root")?.inert&&e.dataset.projected==="true";});
   }else throw Error("Unknown QA mode");
   assert.deepEqual(errors,[]);
  }catch(e){
   const details=await page.evaluate(()=>{const v=document.querySelector('[data-testid="stadium-media"]'),el=document.querySelector('[data-testid="stadium-touch-player"]');return {video:v&&{width:v.videoWidth,error:v.error?.message,paused:v.paused,time:v.currentTime,source:v.currentSrc?"present":"absent",ready:v.readyState,network:v.networkState,original:v===window.qaInitialVideo,events:window.qaMediaEvents,status:document.querySelector('[data-testid="stadium-panel"] > [role="status"]')?.textContent,codec:v.canPlayType('video/mp4; codecs="avc1.42E01E"')},dialog:el&&{modal:el.matches(":modal"),open:el.open,rect:el.getBoundingClientRect().toJSON()},texture:window.raveMediaQA?.()};});
   console.error(name,mode,JSON.stringify(details),JSON.stringify(errors));await page.screenshot({path:process.env.RUNNER_TEMP+"/"+mode+"-"+name+"-failure.png"}).catch(()=>{});throw e;
  }finally{await page.close();}
 }
}finally{await browser.close();}
