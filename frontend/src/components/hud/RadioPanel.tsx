import {useEffect,useRef,useState} from "react";
import type {HudState} from "@/viewer/Engine";
import {DriveSound} from "@/viewer/DriveSound";
import {TRACKS} from "@/viewer/radioMusic";
export default function RadioPanel({hud,immersive}:{hud:HudState|null;immersive:boolean}){
 const audio=useRef<HTMLAudioElement>(null),sound=useRef<DriveSound|null>(null),worker=useRef<Worker|null>(null),objectUrl=useRef("");
 const [engineOn,setEngineOn]=useState(false),[engineVolume,setEngineVolume]=useState(.65),[musicVolume,setMusicVolume]=useState(.55);
 const [track,setTrack]=useState(""),[url,setUrl]=useState(""),[name,setName]=useState(""),[filename,setFilename]=useState(""),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(false),[error,setError]=useState("");
 const [audioState,setAudioState]=useState<string>("non activé"),[preview,setPreview]=useState(false);
 const previewTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const unlock=()=>{
  try{
   if(!sound.current)sound.current=new DriveSound();
   const s=sound.current;
   setError("");setAudioState(s.context.state);
   void s.resume().then(()=>{if(sound.current!==s)return;setAudioState(s.context.state);if(s.context.state!=="running")setError("Le navigateur bloque le son : touchez Activer le V8.");}).catch(()=>{setAudioState(s.context.state);setError("Son bloqué : touchez de nouveau Activer le V8.");});
   return s;
  }catch{setAudioState("indisponible");setError("Web Audio indisponible sur cet appareil. La radio reste utilisable.");return null;}
 };
 const testEngine=()=>{const s=unlock();if(!s)return;setPreview(true);s.update(hud,true,engineVolume,true);if(previewTimer.current!==null)clearTimeout(previewTimer.current);previewTimer.current=setTimeout(()=>{setPreview(false);previewTimer.current=null;},3000);};
 const toggleEngine=()=>{if(engineOn&&sound.current?.context.state==="running"){setEngineOn(false);return;}const s=unlock();if(s){setEngineOn(true);s.update(hud,true,engineVolume);}};

 const replaceUrl=(blob:Blob,label:string,file:string)=>{audio.current?.pause();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);const u=URL.createObjectURL(blob);objectUrl.current=u;setUrl(u);setName(label);setFilename(file);setPlaying(false);setError("");};
 const choose=(id:string)=>{setTrack(id);worker.current?.terminate();worker.current=null;setBusy(false);if(!id)return;const info=TRACKS.find(t=>t.id===id);if(!info)return;setBusy(true);setError("");try{const w=new Worker(new URL("../../viewer/radio.worker.ts",import.meta.url),{type:"module"});worker.current=w;w.onmessage=(ev:MessageEvent<{buffer?:ArrayBuffer;error?:string}>)=>{if(worker.current!==w)return;w.terminate();worker.current=null;setBusy(false);if(ev.data.buffer)replaceUrl(new Blob([ev.data.buffer],{type:"audio/wav"}),info.title,info.id+".wav");else setError(ev.data.error??"Génération impossible.");};w.onerror=()=>{if(worker.current!==w)return;w.terminate();worker.current=null;setBusy(false);setError("Génération audio impossible.");};w.postMessage(id);}catch{setBusy(false);setError("Worker audio indisponible.");}};
 useEffect(()=>{sound.current?.update(hud,engineOn||preview,engineVolume,preview);},[hud,engineOn,engineVolume,preview]);
 useEffect(()=>{if(audio.current)audio.current.volume=musicVolume;},[musicVolume]);
 useEffect(()=>{const pause=()=>audio.current?.pause();window.addEventListener("niko-rave-play",pause);return()=>window.removeEventListener("niko-rave-play",pause);},[]);
 useEffect(()=>{const hidden=()=>{if(document.hidden){audio.current?.pause();sound.current?.update(null,false,0);}};document.addEventListener("visibilitychange",hidden);return()=>{document.removeEventListener("visibilitychange",hidden);if(previewTimer.current!==null)clearTimeout(previewTimer.current);worker.current?.terminate();worker.current=null;sound.current?.dispose();sound.current=null;if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);};},[]);
 return <details className="world-radio" data-immersive={immersive} data-testid="raus-radio">
  <summary>🔊 Son / Radio {playing?"· Lecture":""}{engineOn?" · V8":""}</summary>
  <div className="world-radio-panel">
   <button type="button" data-testid="audio-engine-toggle" aria-pressed={engineOn} onClick={toggleEngine}>{engineOn&&audioState==="running"?"Couper le V8":"Activer le V8"}</button>
   <button type="button" data-testid="audio-engine-test" onClick={testEngine}>{preview?"Test V8 en cours…":"Tester le V8 (3 s)"}</button>
   <span role="status">Audio moteur : {audioState} · {hud?.mode==="car"?"voiture":"hors voiture"}</span>
   <label>Volume moteur <input type="range" min="0" max="1" step=".05" value={engineVolume} onChange={ev=>setEngineVolume(Number(ev.target.value))}/></label>
   <label>Radio originale <select value={track} onChange={ev=>choose(ev.target.value)}><option value="">Choisir un titre</option>{TRACKS.map(t=><option key={t.id} value={t.id}>{t.title} · {t.style} · {t.bpm} BPM</option>)}</select></label>
   <label className="world-radio-file">Importer MP3 / WAV / M4A / OGG<input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" onChange={ev=>{const f=ev.target.files?.[0];ev.target.value="";if(!f)return;if(f.size>100*1024*1024){setError("Limite : 100 Mio.");return;}worker.current?.terminate();worker.current=null;setBusy(false);setTrack("");replaceUrl(f,f.name,f.name);}}/></label>
   {busy&&<span role="status">Génération du morceau original…</span>}
   {name&&<span className="world-radio-title">{name}</span>}
   <audio ref={audio} src={url||undefined} loop preload="metadata" onPlay={()=>{window.dispatchEvent(new Event("niko-radio-play"));setPlaying(true);setError("");}} onPause={()=>setPlaying(false)} onError={()=>{if(objectUrl.current)setError("Format audio non pris en charge.");}}/>
   <div className="world-radio-actions"><button type="button" disabled={!url||busy} onClick={()=>{if(playing){audio.current?.pause();return;}const player=audio.current;if(!player)return;setError("");void player.play().catch(()=>setError("Lecture impossible : vérifiez le format ou réessayez."));}}>{playing?"Pause":"Lecture"}</button>
   <button type="button" disabled={!url} onClick={()=>{if(audio.current)audio.current.currentTime=0;}}>Recommencer</button>{url&&<a href={url} download={filename}>Télécharger</a>}</div>
   <label>Volume musique <input type="range" min="0" max="1" step=".05" value={musicVolume} onChange={ev=>setMusicVolume(Number(ev.target.value))}/></label>
   {error&&<span role="alert">{error}</span>}
   <small>Le V8 nécessite un appui sur Activer. Tester le V8 fonctionne même à pied. La radio utilise le lecteur audio natif, indépendamment du moteur. Morceaux originaux locaux ; import privé.</small>
  </div>
 </details>;
}
