import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const base='http://127.0.0.1:8080';
try{
 const page=await browser.newPage({viewport:{width:393,height:780},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('https://**/*',r=>r.abort());
 await page.goto(base+'/native.html?lat=48.85&lon=2.35');
 await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('FPS'),{timeout:15000});
 await page.locator('#ui-toggle').click();
 assert.equal(await page.locator('body').evaluate(e=>e.classList.contains('immersive')),true);
 assert.equal(await page.locator('.search').isVisible(),false);
 await page.locator('#ui-toggle').click();
 assert.equal(await page.locator('.search').isVisible(),true);
 const gpu=await page.evaluate(async()=>{
  const {GeoRenderer}=await import('/native/renderer.mjs');
  const {tileMesh}=await import('/native/core.mjs');
  const c=document.createElement('canvas');c.style.cssText='position:fixed;left:0;top:0;width:100px;height:100px';document.body.append(c);
  const r=new GeoRenderer(c);
  const m=r.add(tileMesh(-5,-10,10,1),[1,0,0]);
  r.draw([0,5,0],0,-Math.PI/4,10000);
  const p=new Uint8Array(4);r.gl.readPixels(50,50,1,1,r.gl.RGBA,r.gl.UNSIGNED_BYTE,p);
  const result={pixel:[...p],drawn:r.stats.drawn,error:r.gl.getError()};
  r.dispose();c.remove();return result;
 });
 assert.equal(gpu.error,0);assert.equal(gpu.drawn,1);assert.ok(gpu.pixel[0]>gpu.pixel[1]+50,JSON.stringify(gpu));
 await page.locator('#facades').click();assert.equal(await page.locator('#facades').getAttribute('aria-pressed'),'true');await page.locator('#facades').click();assert.equal(await page.locator('#facades').getAttribute('aria-pressed'),'false');
 await page.locator('#google').click();
 await page.waitForURL('**/reality.html?mode=google**');
 const link=new URL(await page.locator('#google-open').getAttribute('href'));
 assert.equal(link.searchParams.get('map_action'),'pano');assert.ok(link.searchParams.has('viewpoint'));
 await page.goto(base+'/reality.html?mode=auto&lat=48.85&lon=2.35');
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('repli 3D natif'),{timeout:20000});
 assert.ok((await page.locator('#stage iframe').getAttribute('src')).startsWith('native.html?'));
 assert.deepEqual(errors,[]);
 console.log('PASS mobile controls, WebGL pixel, Google link, automatic fallback');
}finally{await browser.close();}
