import {chromium} from "playwright";
import assert from "node:assert/strict";
const mode=process.env.QA_MODE;
const browser=await chromium.launch({channel:"chrome",args:["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
 for(const [name,viewport] of [["desktop",{width:1000,height:720}],["mobile",{width:390,height:844}]]){
  const page=await browser.newPage({viewport,hasTouch:name==="mobile"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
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
   }else if(mode==="provider-removed"){
    for(const url of ["https://www.youtube.com/watch?v=abcdefghijk","https://www.tiktok.com/@dj/video/6718335390845095173","https://vm.tiktok.com/ZN9PvoNuuk/","https://www.twitch.tv/example"]){
     await panel.getByPlaceholder("https://…/clip.mp4").fill(url);
     assert(await panel.getByRole("button",{name:"Projeter localement"}).isDisabled());
     assert.equal(await panel.getByRole("button",{name:"Regarder dans le jeu"}).count(),0);
     assert.equal(await page.getByTestId("stadium-touch-player").count(),0);
     assert.equal(await page.getByTestId("stadium-touch-controls").count(),0);
    }
    await panel.getByPlaceholder("https://…/clip.mp4").fill("https://example.com/live.m3u8");
    assert(await panel.getByRole("button",{name:"Projeter localement"}).isEnabled());
   }else throw Error("Unknown QA mode");
   assert.deepEqual(errors,[]);
  }catch(e){
   const details=await page.evaluate(()=>{const v=document.querySelector('[data-testid="stadium-media"]'),el=document.querySelector('[data-testid="stadium-touch-player"]');return {video:v&&{width:v.videoWidth,error:v.error?.message,paused:v.paused,time:v.currentTime,source:v.currentSrc?"present":"absent",ready:v.readyState,network:v.networkState,original:v===window.qaInitialVideo,events:window.qaMediaEvents,status:document.querySelector('[data-testid="stadium-panel"] > [role="status"]')?.textContent,codec:v.canPlayType('video/mp4; codecs="avc1.42E01E"')},dialog:el&&{modal:el.matches(":modal"),open:el.open,rect:el.getBoundingClientRect().toJSON()},texture:window.raveMediaQA?.()};});
   console.error(name,mode,JSON.stringify(details),JSON.stringify(errors));await page.screenshot({path:process.env.RUNNER_TEMP+"/"+mode+"-"+name+"-failure.png"}).catch(()=>{});throw e;
  }finally{await page.close();}
 }
}finally{await browser.close();}
