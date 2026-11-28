import {TRACKS} from './radio-music.mjs';
export function createRadio(){
 const $=id=>document.getElementById(id), player=$('niko-player'), selector=$('niko-track'), status=$('niko-audio-status');
 let ctx=null,engine=null,tone=null,sub=null,filter=null,worker=null,url='',enabled=false,previewUntil=0,volume=.72;
 for(const t of TRACKS){const opt=document.createElement('option');opt.value=t.id;opt.textContent=t.title+' · '+t.style+' · '+t.bpm+' BPM';selector.append(opt);}
 function unlock(){
  try{
   if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('Web Audio indisponible');ctx=new C();engine=ctx.createGain();engine.gain.value=0;const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=8;engine.connect(limiter);limiter.connect(ctx.destination);filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=750;filter.connect(engine);
    tone=ctx.createOscillator();const re=new Float32Array(17),im=new Float32Array(17);for(let i=1;i<17;i++){re[i]=Math.cos(i*.28)/i**.9;im[i]=Math.sin(i*.62)/i**.85;}tone.setPeriodicWave(ctx.createPeriodicWave(re,im));tone.connect(filter);tone.start();sub=ctx.createOscillator();sub.type='triangle';const g=ctx.createGain();g.gain.value=.45;sub.connect(g);g.connect(filter);sub.start();}
   void ctx.resume().then(()=>{status.textContent='V8 : '+ctx.state;}).catch(()=>{status.textContent='Son bloqué : touchez de nouveau Activer.';});return true;
  }catch(err){status.textContent=String(err.message||err);return false;}
 }
 $('niko-v8').onclick=()=>{if(enabled&&ctx?.state==='running'){enabled=false;}else if(unlock())enabled=true;$('niko-v8').textContent=enabled?'Couper V8':'Activer V8';$('niko-v8').setAttribute('aria-pressed',String(enabled));};
 $('niko-test').onclick=()=>{if(unlock())previewUntil=performance.now()+3000;};
 $('niko-engine-volume').oninput=e=>volume=Number(e.target.value);
 $('niko-music-volume').oninput=e=>player.volume=Number(e.target.value);player.volume=.65;
 function replace(blob,name){player.pause();if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);player.src=url;const dl=$('niko-download');dl.href=url;dl.download=name;dl.hidden=false;status.textContent='Piste prête : '+name;}
 selector.onchange=()=>{worker?.terminate();worker=null;const t=TRACKS.find(t=>t.id===selector.value);if(!t)return;status.textContent='Génération locale…';try{const w=new Worker(new URL('./radio-worker.mjs',import.meta.url),{type:'module'});worker=w;w.onmessage=e=>{if(worker!==w)return;w.terminate();worker=null;if(e.data.buffer)replace(new Blob([e.data.buffer],{type:'audio/wav'}),t.id+'.wav');else status.textContent=e.data.error||'Erreur audio';};w.onerror=()=>{if(worker===w){w.terminate();worker=null;status.textContent='Génération impossible.';}};w.postMessage(t.id);}catch(err){status.textContent=String(err.message||err);}};
 $('niko-import').onchange=e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>100*1024*1024){status.textContent='Limite : 100 Mio';return;}worker?.terminate();worker=null;selector.value='';replace(f,f.name);e.target.value='';};
 player.onerror=()=>{status.textContent='Format non lisible par ce navigateur.';};
 document.addEventListener('visibilitychange',()=>{if(document.hidden){player.pause();previewUntil=0;if(ctx&&engine)engine.gain.setTargetAtTime(0,ctx.currentTime,.04);}});
 addEventListener('pagehide',e=>{if(e.persisted)return;worker?.terminate();if(url)URL.revokeObjectURL(url);void ctx?.close().catch(()=>{});});
 return {update(mode,rpm,load){if(!ctx||ctx.state!=='running')return;const p=performance.now()<previewUntil,active=!document.hidden&&(p||enabled&&mode==='drive');const r=p?2200:Math.min(6500,Math.max(850,rpm||850)),l=p?.45:Math.max(0,Math.min(1,load||0)),now=ctx.currentTime;tone.frequency.setTargetAtTime(r/15,now,.08);sub.frequency.setTargetAtTime(r/30,now,.08);filter.frequency.setTargetAtTime(380+r*.34+l*1100,now,.1);engine.gain.setTargetAtTime(active?volume*(.19+l*.25):0,now,.06);}};
}
