// IGN BD ORTHO, Web Mercator (PM). No credentials or proxy needed.
export type OrthoTile = {z:number; x:number; y:number; left:number; top:number};
export const PILOT = {lat:47.559508, lon:-1.401836, label:'La Meilleraye-de-Bretagne'};
export function inPilot(lat:number,lon:number) { return Math.abs(lat-PILOT.lat)<=0.085 && Math.abs(lon-PILOT.lon)<=0.125; }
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
