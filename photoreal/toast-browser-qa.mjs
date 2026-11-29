import {chromium} from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({args:["--no-sandbox"]});
try{
 for(const [name,viewport] of [["desktop",{width:1000,height:720}],["mobile",{width:390,height:844}]]){
  const page=await browser.newPage({viewport,hasTouch:name==="mobile"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:4176/toast-qa.html");
  await page.getByRole("button",{name:"Show passive"}).click();
  const notice=page.locator("[data-sonner-toast]").filter({hasText:"Passive QA"});await notice.waitFor();
  assert.equal(await notice.evaluate(el=>getComputedStyle(el).pointerEvents),"none");
  const rect=await notice.boundingBox();assert(rect);
  const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.getAttribute("data-testid"),{x,y}),"underlay");
  if(name==="mobile")await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
  await page.getByRole("button",{name:"Control 1"}).waitFor();
  await page.getByRole("button",{name:"Show action"}).click();
  await page.getByRole("button",{name:"Confirm",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="actions"]')?.textContent==="1");
  assert.deepEqual(errors,[]);console.log(name,"passive click-through and active action verified");
  await page.close();
 }
}finally{await browser.close();}
