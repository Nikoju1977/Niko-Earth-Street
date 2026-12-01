// IGN BD ORTHO, Web Mercator (PM). No credentials or proxy needed.
export type OrthoTile = {z:number; x:number; y:number; left:number; top:number};
export const PILOT = {lat:47.559508, lon:-1.401836, label:'La Meilleraye-de-Bretagne'};
export function inPilot(lat:number,lon:number) { return Math.abs(lat-PILOT.lat)<=0.085 && Math.abs(lon-PILOT.lon)<=0.125; }
// Candidate area only; actual provider response determines availability.
export function inOrthoRegion(lat:number,lon:number){return lat>=41&&lat<=52&&lon>=-6&&lon<=10;}
export function orthoPlan(x:number,y:number,delta=2):OrthoTile[] {
  if (!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=16384||y>=16384||!Number.isInteger(delta)||delta<1||delta>2) throw new RangeError('Tuile invalide');
  const n=2**delta, out:OrthoTile[]=[];
  for(let row=0;row<n;row++) for(let col=0;col<n;col++) out.push({z:14+delta,x:x*n+col,y:y*n+row,left:col*256,top:row*256});
  return out;
}
export function orthoUrl(t:OrthoTile) {
  return 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image%2Fjpeg&TILEMATRIXSET=PM&TILEMATRIX='+t.z+'&TILEROW='+t.y+'&TILECOL='+t.x;
}
// All-or-nothing mosaic. Do not display partial or misaligned photos.
// A single loader is used by RAUS; two simultaneous requests at most.
export async function loadOrtho(x:number,y:number,signal:AbortSignal,delta=2):Promise<HTMLCanvasElement> {
  const plan=orthoPlan(x,y,delta), canvas=document.createElement('canvas');
  canvas.width=canvas.height=256*2**delta;
  const ctx=canvas.getContext('2d'); if(!ctx) throw new Error('Canvas indisponible');
  const ctrl=new AbortController(); const abort=()=>ctrl.abort();
  signal.addEventListener('abort',abort,{once:true}); if(signal.aborted) abort();
  const timeout=setTimeout(abort,25000); let next=0;
  async function lane(){
    try {
      while(next<plan.length){
        if(ctrl.signal.aborted) throw new Error('Annulé');
        const t=plan[next++];
        const res=await fetch(orthoUrl(t),{signal:ctrl.signal,credentials:'omit',mode:'cors'});
        if(!res.ok||!res.headers.get('content-type')?.startsWith('image/')) throw new Error('IGN indisponible');
        const bmp=await createImageBitmap(await res.blob());
        try { if(ctrl.signal.aborted) throw new Error('Annulé'); if(bmp.width!==256||bmp.height!==256) throw new Error('Dimension inattendue'); ctx!.drawImage(bmp,t.left,t.top); }
        finally {bmp.close();}
      }
    } catch(e){ctrl.abort();throw e;}
  }
  try {const results=await Promise.allSettled([lane(),lane()]); if(ctrl.signal.aborted||results.some(r=>r.status==='rejected')) throw new Error('Orthophoto indisponible'); return canvas;}
  finally {clearTimeout(timeout);signal.removeEventListener('abort',abort);}
}

// WMS retrieves the exact same Web Mercator footprint in one request, with a
// bounded WMTS fallback. No change to world coordinates or terrain heights.
export function mercatorBounds(x:number,y:number):[number,number,number,number]{
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=16384||y>=16384)throw new RangeError("Tuile invalide");
 const r=20037508.343,step=2*r/16384;
 return [-r+x*step,r-(y+1)*step,-r+(x+1)*step,r-y*step];
}
export function orthoWmsUrl(x:number,y:number,size:number){
 if(![512,1024,2048].includes(size))throw new RangeError("Résolution invalide");
 const q=new URLSearchParams({SERVICE:"WMS",VERSION:"1.3.0",REQUEST:"GetMap",LAYERS:"ORTHOIMAGERY.ORTHOPHOTOS",STYLES:"",CRS:"EPSG:3857",BBOX:mercatorBounds(x,y).join(","),WIDTH:String(size),HEIGHT:String(size),FORMAT:"image/jpeg"});
 return "https://data.geopf.fr/wms-r?"+q.toString();
}
export async function loadPhotoTile(x:number,y:number,size:number,signal:AbortSignal){
 const ctrl=new AbortController(),cancel=()=>ctrl.abort();
 signal.addEventListener("abort",cancel,{once:true});if(signal.aborted)cancel();
 const timer=setTimeout(cancel,16000);
 try{
  const res=await fetch(orthoWmsUrl(x,y,size),{signal:ctrl.signal,credentials:"omit",mode:"cors"});
  if(!res.ok||!res.headers.get("content-type")?.startsWith("image/"))throw Error("WMS indisponible");
  const blob=await res.blob();if(blob.size>18*1024*1024)throw Error("Image trop lourde");
  const bmp=await createImageBitmap(blob);
  try{
   if(ctrl.signal.aborted||bmp.width!==size||bmp.height!==size)throw Error("Image invalide");
   const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
   const g=canvas.getContext("2d");if(!g)throw Error("Canvas indisponible");
   g.drawImage(bmp,0,0);
   // Reject uniformly coloured no-data or error responses.
   const pixels=g.getImageData(0,0,size,size).data;
   let lo=255,hi=0;for(let i=0;i<pixels.length;i+=Math.max(4,Math.floor(size/16)*4)){const l=(pixels[i]+pixels[i+1]+pixels[i+2])/3;lo=Math.min(lo,l);hi=Math.max(hi,l);}
   if(hi-lo<5)throw Error("Image sans données");
   return {canvas,source:"WMS",size};
  }finally{bmp.close();}
 }catch(err){
  if(signal.aborted)throw err;
 }finally{clearTimeout(timer);signal.removeEventListener("abort",cancel);}
 const delta=size===512?1:2;
 const canvas=await loadOrtho(x,y,signal,delta);
 return {canvas,source:"WMTS",size:canvas.width};
}
