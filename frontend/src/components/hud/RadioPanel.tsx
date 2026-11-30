import {useEffect,useRef,useState} from "react";
import type {HudState} from "@/viewer/Engine";
import {DriveSound} from "@/viewer/DriveSound";
import {TRACKS} from "@/viewer/radioMusic";
import {MOTOR_PROFILES,directRadioUrl,type MotorId} from "@/viewer/driveAcoustics";
export default function RadioPanel({hud,immersive,chassis="classic"}:{hud:HudState|null;immersive:boolean;chassis?:MotorId}){
 const motorLabel=MOTOR_PROFILES[chassis].label;
 const [live,setLive]=useState(false),[custom,setCustom]=useState("");
 const [official,setOfficial]=useState(false),[recording,setRecording]=useState(""),[referenceRpm,setReferenceRpm]=useState(2000),[loadingRecording,setLoadingRecording]=useState(false);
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
   void s.resume().then(()=>{if(sound.current!==s)return;setAudioState(s.context.state);if(s.context.state!=="running")setError("Le navigateur bloque le son : activez le moteur.");}).catch(()=>{setAudioState(s.context.state);setError("Son bloqué : activez de nouveau le moteur.");});
   return s;
  }catch{setAudioState("indisponible");setError("Web Audio indisponible sur cet appareil. La radio reste utilisable.");return null;}
 };
 const testEngine=()=>{const s=unlock();if(!s)return;setPreview(true);s.update(hud,true,engineVolume,true,chassis);if(previewTimer.current!==null)clearTimeout(previewTimer.current);previewTimer.current=setTimeout(()=>{setPreview(false);previewTimer.current=null;},3000);};
 const toggleEngine=()=>{if(engineOn&&sound.current?.context.state==="running"){setEngineOn(false);return;}const s=unlock();if(s){setEngineOn(true);s.update(hud,true,engineVolume,false,chassis);}};

 const replaceUrl=(blob:Blob,label:string,file:string)=>{setOfficial(false);setLive(false);audio.current?.pause();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);const u=URL.createObjectURL(blob);objectUrl.current=u;setUrl(u);setName(label);setFilename(file);setPlaying(false);setError("");};
 const choose=(id:string)=>{setTrack(id);worker.current?.terminate();worker.current=null;setBusy(false);if(!id)return;const info=TRACKS.find(t=>t.id===id);if(!info)return;setBusy(true);setError("");try{const w=new Worker(new URL("../../viewer/radio.worker.ts",import.meta.url),{type:"module"});worker.current=w;w.onmessage=(ev:MessageEvent<{buffer?:ArrayBuffer;error?:string}>)=>{if(worker.current!==w)return;w.terminate();worker.current=null;setBusy(false);if(ev.data.buffer)replaceUrl(new Blob([ev.data.buffer],{type:"audio/wav"}),info.title,info.id+".wav");else setError(ev.data.error??"Génération impossible.");};w.onerror=()=>{if(worker.current!==w)return;w.terminate();worker.current=null;setBusy(false);setError("Génération audio impossible.");};w.postMessage(id);}catch{setBusy(false);setError("Worker audio indisponible.");}};
 const selectLive=()=>{const u=directRadioUrl(custom);if(!u){setError("Lien audio HTTPS direct requis.");return;}worker.current?.terminate();worker.current=null;setBusy(false);audio.current?.pause();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current="";setTrack("");setOfficial(false);setLive(true);setUrl(u);setName("Radio en direct");setFilename("");setPlaying(false);setError("");};
 useEffect(()=>{sound.current?.update(hud,engineOn||preview,engineVolume,preview,chassis);},[hud,engineOn,engineVolume,preview,chassis]);
 useEffect(()=>{if(audio.current)audio.current.volume=musicVolume;},[musicVolume]);
 useEffect(()=>{const pause=()=>{audio.current?.pause();setOfficial(false);};window.addEventListener("niko-rave-play",pause);return()=>window.removeEventListener("niko-rave-play",pause);},[]);
 useEffect(()=>{const hidden=()=>{if(document.hidden){audio.current?.pause();sound.current?.update(null,false,0);}};document.addEventListener("visibilitychange",hidden);return()=>{document.removeEventListener("visibilitychange",hidden);if(previewTimer.current!==null)clearTimeout(previewTimer.current);worker.current?.terminate();worker.current=null;sound.current?.dispose();sound.current=null;if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);};},[]);
 return <details className="world-radio" data-immersive={immersive} data-testid="raus-radio">
  <summary>🔊 Son / Radio {playing?"· Lecture":""}{engineOn?" · "+motorLabel:""}</summary>
  <div className="world-radio-panel">
   <button type="button" data-testid="audio-engine-toggle" aria-pressed={engineOn} onClick={toggleEngine}>{engineOn&&audioState==="running"?"Couper le moteur":"Activer le moteur"}</button>
   <button type="button" data-testid="audio-engine-test" onClick={testEngine}>{preview?"Test moteur en cours…":"Tester "+motorLabel+" (3 s)"}</button>
   <span role="status">Audio moteur : {audioState} · {hud?.mode==="car"?"voiture":"hors voiture"}</span>
   <label>Enregistrement moteur réel (boucle personnelle ou sous licence)<input type="file" accept="audio/*,.wav,.mp3,.ogg" disabled={loadingRecording} onChange={async ev=>{const file=ev.target.files?.[0];ev.target.value="";if(!file)return;const s=unlock();if(!s)return;setLoadingRecording(true);try{if(await s.loadRecording(file,referenceRpm)){setRecording(file.name);setEngineOn(true);}}catch(e){setError(e instanceof Error?e.message:"Enregistrement incompatible");}finally{setLoadingRecording(false);}}}/></label><label>Régime de référence du fichier <input type="number" min="850" max="6500" step="50" value={referenceRpm} onChange={ev=>setReferenceRpm(Math.max(850,Math.min(6500,Number(ev.target.value)||2000)))}/></label>{recording&&<><span>Enregistrement local : {recording} · {chassis==="electric"?"synthèse électrique":"boucle adaptée au régime"}</span><button type="button" onClick={()=>{sound.current?.clearRecording();setRecording("");}}>Revenir au moteur synthétisé</button></>}
   <label>Volume moteur <input type="range" min="0" max="1" step=".05" value={engineVolume} onChange={ev=>setEngineVolume(Number(ev.target.value))}/></label>
   <label>Radio originale <select value={track} onChange={ev=>choose(ev.target.value)}><option value="">Choisir un titre</option>{TRACKS.map(t=><option key={t.id} value={t.id}>{t.title} · {t.style} · {t.bpm} BPM</option>)}</select></label>
   <label className="world-radio-file">Importer MP3 / WAV / M4A / OGG<input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" onChange={ev=>{const f=ev.target.files?.[0];ev.target.value="";if(!f)return;if(f.size>100*1024*1024){setError("Limite : 100 Mio.");return;}worker.current?.terminate();worker.current=null;setBusy(false);setTrack("");replaceUrl(f,f.name,f.name);}}/></label>
   <button type="button" data-testid="official-fip-radio" aria-pressed={official} onClick={()=>{audio.current?.pause();setOfficial(v=>!v);setError("");}}>{official?"Fermer le lecteur officiel":"FIP · radio en direct"}</button>{official&&<iframe title="FIP — lecteur officiel Radio France" src="https://embed.radiofrance.fr/fip/player?id_station=7" allow="autoplay" referrerPolicy="strict-origin-when-cross-origin" style={{width:"100%",height:160,border:0}}/>}
   <label>Radio en direct · URL audio HTTPS<input data-testid="live-radio-url" type="url" value={custom} onChange={ev=>setCustom(ev.target.value)} placeholder="https://…/stream.mp3"/></label><button type="button" data-testid="live-radio-select" onClick={selectLive}>Sélectionner le flux autorisé</button>
   {busy&&<span role="status">Génération du morceau original…</span>}
   {name&&<span className="world-radio-title">{name}</span>}
   <audio ref={audio} src={url||undefined} loop={!live} preload={live?"none":"metadata"} onPlay={()=>{window.dispatchEvent(new Event("niko-radio-play"));setPlaying(true);setError("");}} onPause={()=>setPlaying(false)} onError={()=>{if(url)setError(live?"Flux indisponible ou format incompatible.":"Format audio non pris en charge.");}}/>
   <div className="world-radio-actions"><button type="button" disabled={!url||busy} onClick={()=>{if(playing){audio.current?.pause();return;}const player=audio.current;if(!player)return;setOfficial(false);setError("");void player.play().catch(()=>setError("Lecture impossible : vérifiez le format ou réessayez."));}}>{playing?"Pause":"Lecture"}</button>
   <button type="button" disabled={!url||live} onClick={()=>{if(audio.current)audio.current.currentTime=0;}}>Recommencer</button>{url&&!live&&<a href={url} download={filename}>Télécharger</a>}</div>
   <label>Volume musique <input type="range" min="0" max="1" step=".05" value={musicVolume} onChange={ev=>setMusicVolume(Number(ev.target.value))}/></label>
   {error&&<span role="alert">{error}</span>}
   <small>Le son moteur nécessite un appui sur Activer. Le test fonctionne même à pied. Les huit signatures de secours sont synthétisées ; un enregistrement moteur local peut être importé. Le lecteur FIP est fourni par Radio France, sans relais ni enregistrement. Flux direct HTTPS autorisé uniquement, sans relais ni enregistrement ; lecture indépendante du moteur. Morceaux locaux et import privé.</small>
  </div>
 </details>;
}
