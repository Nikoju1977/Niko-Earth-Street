import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-unsafe-webgpu']});
const base=(process.env.TEST_BASE_URL||'http://127.0.0.1:8080').replace(/\/$/,'');
try{
 const page=await browser.newPage({viewport:{width:393,height:780},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('https://**/*',r=>r.abort());
 await page.goto(base+'/native.html?lat=&lon=');await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.startsWith('48.85660, 2.35220'),null,{timeout:15000});await page.goto(base+'/native.html?lat=48.85&lon=2.35');
 await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('FPS'),null,{timeout:15000});
 await page.locator('#hybrid').click();
 assert.equal(await page.locator('#hybrid').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('[data-mode=fly]').evaluate(e=>e.classList.contains('active')),true);
 await page.locator('[data-mode=walk]').click();
 assert.equal(await page.locator('#hybrid').getAttribute('aria-pressed'),'true');
 await page.locator('#satellite').click();
 assert.equal(await page.locator('#hybrid').getAttribute('aria-pressed'),'false');
 assert.equal(await page.locator('#satellite').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('[data-mode=fly]').evaluate(e=>e.classList.contains('active')),true);
 assert.equal(await page.locator('#light-mode').inputValue(),'original');
 await page.locator('[data-mode=walk]').click();
 assert.equal(await page.locator('#satellite').getAttribute('aria-pressed'),'false');
 await page.locator('#ui-toggle').click();
 assert.equal(await page.locator('body').evaluate(e=>e.classList.contains('immersive')),true);
 assert.equal(await page.locator('.search').isVisible(),false);
 await page.locator('#ui-toggle').click();
 assert.equal(await page.locator('.search').isVisible(),true);
 const gpu=await page.evaluate(async()=>{
  const {GeoRenderer}=await import(new URL('native/renderer.mjs',location.href).href);
  const {tileMesh}=await import(new URL('native/core.mjs',location.href).href);
  const c=document.createElement('canvas');c.style.cssText='position:fixed;left:0;top:0;width:100px;height:100px';document.body.append(c);
  const r=new GeoRenderer(c);
  const m=r.add(tileMesh(-5,-10,10,1),[1,0,0]);
  r.draw([0,5,0],0,-Math.PI/4,10000);
  const p=new Uint8Array(4);r.gl.readPixels(50,50,1,1,r.gl.RGBA,r.gl.UNSIGNED_BYTE,p);
  const result={pixel:[...p],drawn:r.stats.drawn,error:r.gl.getError()};
  r.add(tileMesh(-5,-10,10,1),[0,1,0],1);
  r.satelliteOnly=true;
  r.draw([0,5,0],0,-Math.PI/4,10000);
  result.satelliteDrawn=r.stats.drawn;
  result.satelliteError=r.gl.getError();
  r.dispose();c.remove();return result;
 });
 assert.equal(gpu.error,0);assert.equal(gpu.satelliteDrawn,1);assert.equal(gpu.satelliteError,0);assert.equal(gpu.drawn,1);assert.ok(gpu.pixel[0]>gpu.pixel[1]+50,JSON.stringify(gpu));
 assert.equal(await page.locator('#joystick').isVisible(),true);const before=await page.locator('#telemetry').textContent();const box=await page.locator('#joystick').boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2-34);await page.mouse.down();await page.waitForTimeout(1400);await page.mouse.up();assert.ok((await page.locator('#telemetry').textContent()).includes('FPS'));await page.locator('#retry-data').click();await page.locator('#quality').click();await page.locator('#quality').click();assert.match(await page.locator('#quality').textContent(),/HD forcée/);await page.locator('[data-mode=fly]').click();await page.waitForFunction(()=>/\+ [1-9]\d* LOD/.test(document.querySelector('#status').textContent),null,{timeout:15000});await page.locator('[data-mode=walk]').click();await page.locator('#quality').click();await page.locator('#light-mode').selectOption('0');await page.waitForFunction(()=>document.querySelector('#sun-info').textContent.includes('Simulation'));await page.locator('#light-mode').selectOption('original');await page.locator('#water').click();assert.equal(await page.locator('#water').getAttribute('aria-pressed'),'true');await page.locator('#water').click();await page.locator('#trees').click();assert.equal(await page.locator('#trees').getAttribute('aria-pressed'),'true');await page.locator('#trees').click();await page.locator('#facades').click();assert.equal(await page.locator('#facades').getAttribute('aria-pressed'),'true');await page.locator('#facades').click();assert.equal(await page.locator('#facades').getAttribute('aria-pressed'),'false');
 await page.locator('#google').click();
 await page.waitForURL('**/reality.html?mode=google**');
 const link=new URL(await page.locator('#google-open').getAttribute('href'));
 assert.equal(link.searchParams.get('map_action'),'pano');assert.ok(link.searchParams.has('viewpoint'));
 await page.goto(base+'/reality.html?mode=auto&lat=48.85&lon=2.35');
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('repli 3D natif'),{timeout:20000});
 assert.ok((await page.locator('#stage iframe').getAttribute('src')).startsWith('native.html?'));
 await page.waitForFunction(()=>document.querySelector('#back').getAttribute('href').includes('heading='),null,{timeout:15000});
 const handoff=new URL(await page.locator('#back').getAttribute('href'),base);assert.equal(Number(handoff.searchParams.get('lat')).toFixed(2),'48.85');assert.ok(handoff.searchParams.has('pitch'));
 const webgpu=await page.evaluate(async()=>{
  if(!navigator.gpu)return {skipped:'API absent'};
  const a=await navigator.gpu.requestAdapter();if(!a)return {skipped:'No adapter'};
  const {WebGPUGeoRenderer}=await import(new URL('native/webgpu.mjs',location.href).href);
  const {tileMesh}=await import(new URL('native/core.mjs',location.href).href);
  const c=document.createElement('canvas');c.style.cssText='position:fixed;left:0;top:0;width:100px;height:100px';document.body.append(c);
  let r;try{r=await WebGPUGeoRenderer.create(c);const d=r.device;d.pushErrorScope('validation');const target=d.createTexture({size:[100,100],format:r.format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});r.add(tileMesh(-5,-10,10,1),[1,0,0]);r.draw([0,5,0],0,-Math.PI/4,10000,target);
  const buffer=d.createBuffer({size:256,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});const enc=d.createCommandEncoder();enc.copyTextureToBuffer({texture:target,origin:[50,50,0]},{buffer,bytesPerRow:256},[1,1,1]);d.queue.submit([enc.finish()]);await buffer.mapAsync(GPUMapMode.READ);const raw=[...new Uint8Array(buffer.getMappedRange()).slice(0,4)];buffer.unmap();buffer.destroy();target.destroy();const error=await d.popErrorScope();const pixel=r.format.startsWith('bgra')?[raw[2],raw[1],raw[0],raw[3]]:raw;return {pixel,drawn:r.stats.drawn,error:error?.message??null};}finally{r?.dispose();c.remove();}
 });
 if(webgpu.skipped)console.log('SKIP WebGPU pixel: '+webgpu.skipped);else{assert.equal(webgpu.error,null);assert.equal(webgpu.drawn,1);assert.ok(webgpu.pixel[0]>webgpu.pixel[1]+50,JSON.stringify(webgpu));console.log('PASS WebGPU pixel '+JSON.stringify(webgpu));}
 await page.goto(base+'/native.html?lat=48.85&lon=2.35&gpu=webgpu');await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('FPS'),null,{timeout:25000});assert.match(await page.locator('#backend').textContent(),/WebGPU|WebGL 2/);assert.deepEqual(errors,[]);
 console.log('PASS mobile controls, WebGL pixel, Google link, automatic fallback');
}finally{await browser.close();}
