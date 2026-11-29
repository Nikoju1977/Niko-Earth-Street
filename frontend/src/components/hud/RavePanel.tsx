import {useEffect,useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {Engine} from "@/viewer/Engine";
import {connectRequest,type RoomMessage,type RoomSession,type RemotePlayer} from "@/viewer/connect";
import {streamUrl,encodeRave,decodeRave,raveOffers,playbackOffset,type RaveOffer,type RaveEvent} from "@/viewer/raveProtocol";
import "./RavePanel.css";
import StadiumPanel from "./StadiumPanel";
import {spectrum,quietSpectrum} from "@/viewer/psyAudio";
export default function RavePanel({engine,session,people,messages,stadium,onEnterStadium}:{engine:{current:Engine|null};session:RoomSession;people:RemotePlayer[];messages:RoomMessage[];stadium:boolean;onEnterStadium?:()=>void}){
 const [url,setUrl]=useState(""),[live,setLive]=useState(true),[effects,setEffects]=useState(false),[volume,setVolume]=useState(.55),[status,setStatus]=useState("Aucune fête active"),[busy,setBusy]=useState(false),[playing,setPlaying]=useState(false),[selected,setSelected]=useState<RaveOffer|null>(null),[own,setOwn]=useState<RaveOffer|null>(null);
 const localUrl=useRef("");const native=useRef<HTMLAudioElement>(null),fx=useRef<HTMLAudioElement>(null),active=useRef<HTMLAudioElement|null>(null),graph=useRef<{ctx:AudioContext;source:MediaElementAudioSourceNode;analyser:AnalyserNode;gain:GainNode;limiter:DynamicsCompressorNode}|null>(null),epoch=useRef(0),raf=useRef(0),lastFrame=useRef(0),current=useRef<RaveOffer|null>(null),mounted=useRef(true);
 const offers=useMemo(()=>raveOffers(messages,new Set([session.id,...people.filter(p=>p.mode==="walk").map(p=>p.id)])),[messages,people,session.id]);
 function silence(){epoch.current++;cancelAnimationFrame(raf.current);raf.current=0;engine.current?.setRaveSpectrum(quietSpectrum());for(const el of [native.current,fx.current])if(el){el.onloadedmetadata=null;el.onerror=null;el.onended=null;el.pause();el.removeAttribute("src");el.load();}active.current=null;current.current=null;if(localUrl.current){URL.revokeObjectURL(localUrl.current);localUrl.current="";}}
 function stop(message="Musique arrêtée localement"){silence();setPlaying(false);setSelected(null);setStatus(message);}
 useEffect(()=>{mounted.current=true;const visibility=()=>{if(document.hidden)stop("Musique arrêtée en arrière-plan");};document.addEventListener("visibilitychange",visibility);const radio=()=>stop("Radio locale activée");window.addEventListener("niko-radio-play",radio);return()=>{mounted.current=false;document.removeEventListener("visibilitychange",visibility);window.removeEventListener("niko-radio-play",radio);silence();const g=graph.current;graph.current=null;if(g){g.source.disconnect();g.analyser.disconnect();g.gain.disconnect();g.limiter.disconnect();void g.ctx.close().catch(()=>{});}};},[]);
 useEffect(()=>{if(active.current===native.current&&native.current)native.current.volume=volume;if(graph.current)graph.current.gain.gain.value=volume;},[volume]);
 useEffect(()=>{const p=current.current;if(!p||p.sender===session.id)return;if(!people.some(x=>x.id===p.sender&&x.mode==="walk")){stop("DJ absent ou masqué");return;}for(const m of messages){if(m.sender!==p.sender||m.id<=p.messageId)continue;const e=decodeRave(m.body);if(e&&(e.type==="stop"?e.id===p.id:e.id!==p.id)){stop("Le DJ a arrêté ou changé le mix");break;}}},[messages,people,session.id]);
 function play(offer:RaveOffer,file?:File){
  silence();if(file){localUrl.current=URL.createObjectURL(file);offer={...offer,url:localUrl.current};}const id=epoch.current,visual=!!file||effects;const el=visual?fx.current:native.current;if(!el)return;current.current=offer;active.current=el;setSelected(offer);setPlaying(false);setStatus("Connexion au flux audio…");
  try{
   if(visual){if(!graph.current){const ctx=new AudioContext(),source=ctx.createMediaElementSource(el),analyser=ctx.createAnalyser(),gain=ctx.createGain(),limiter=ctx.createDynamicsCompressor();analyser.fftSize=2048;analyser.smoothingTimeConstant=.75;limiter.threshold.value=-6;limiter.knee.value=6;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.15;source.connect(analyser);analyser.connect(gain);gain.connect(limiter);limiter.connect(ctx.destination);graph.current={ctx,source,analyser,gain,limiter};}const g=graph.current;g.gain.gain.value=volume;void g.ctx.resume().catch(()=>{});el.volume=1;}
   else el.volume=volume;
   window.dispatchEvent(new Event("niko-rave-play"));
   el.onloadedmetadata=()=>{if(epoch.current!==id||offer.live)return;try{const t=playbackOffset(offer.at,Date.now(),el.duration);if(Number.isFinite(el.duration)&&el.seekable.length&&t>=el.seekable.start(0)&&t<=el.seekable.end(el.seekable.length-1))el.currentTime=t;}catch{}};
   el.onerror=()=>{if(epoch.current===id)stop(visual?"Flux CORS ou format incompatible : réessayez sans effets.":"Flux audio indisponible ou format incompatible.");};
   el.onended=()=>{if(epoch.current===id)stop("Mix terminé");};
   el.src=offer.url;void el.play().then(()=>{if(epoch.current!==id)return;setPlaying(true);setStatus(offer.live?"Flux en direct · latence variable":"Lecture synchronisée approximativement");if(visual&&graph.current){const g=graph.current,arr=new Uint8Array(g.analyser.frequencyBinCount);const frame=(now:number)=>{if(epoch.current!==id||el.paused)return;raf.current=requestAnimationFrame(frame);if(now-lastFrame.current<100)return;lastFrame.current=now;g.analyser.getByteFrequencyData(arr);engine.current?.setRaveSpectrum(spectrum(arr,g.ctx.sampleRate,g.analyser.fftSize));};raf.current=requestAnimationFrame(frame);}}).catch(()=>{if(epoch.current===id)stop("Lecture refusée : réessayez avec un appui ou sans effets.");});
  }catch{stop("Web Audio indisponible : désactivez les effets et relancez.");}
 }
 async function announce(){
  const link=streamUrl(url.trim());if(!link){setStatus("URL HTTPS publique directe requise (175 caractères maximum).");return;}if(busy)return;setBusy(true);
  try{const event:RaveEvent={v:1,type:"start",id:crypto.randomUUID(),url:link,at:Date.now(),live};const offer:RaveOffer={...event,sender:session.id,nick:"Moi",messageId:0};await connectRequest("/chat",{body:encodeRave(event)},session.token);if(!mounted.current)return;setOwn(offer);setStatus("Invitation envoyée · appuyez sur Écouter pour démarrer");}catch(e){if(mounted.current)setStatus(e instanceof Error?e.message:"Annonce impossible");}finally{if(mounted.current)setBusy(false);}
 }
 async function endParty(){if(!own||busy)return;setBusy(true);try{await connectRequest("/chat",{body:encodeRave({v:1,type:"stop",id:own.id})},session.token);if(mounted.current){if(current.current?.id===own.id)stop("Fête terminée");setOwn(null);setStatus("Fin du mix annoncée");}}catch{if(mounted.current)setStatus("Annonce d'arrêt non envoyée : réessayez");}finally{if(mounted.current)setBusy(false);}}
 return <section className="niko-rave" data-testid="niko-rave">
 <strong>RAVE PARTY · DJ LINK</strong><StadiumPanel engine={engine} session={session} people={people} messages={messages} stadium={stadium} onEnter={onEnterStadium}/><small>Partagez un flux autorisé avec les piétons du salon. Chacun accepte et charge le lien lui-même ; aucun fichier audio privé n’est envoyé.</small>
 <label>Flux audio HTTPS<input value={url} onChange={e=>setUrl(e.target.value)} maxLength={175} placeholder="https://…/mix.mp3"/></label>
 <label><input type="checkbox" checked={live} onChange={e=>setLive(e.target.checked)}/> Radio / mix en direct (latence variable)</label>
 <button type="button" disabled={busy||!url.trim()} onClick={()=>void announce()}>Inviter le salon à écouter</button>
 <label><input type="checkbox" checked={effects} disabled={!!selected} onChange={e=>setEffects(e.target.checked)}/> Éclairage musical doux (flux CORS compatible, sans stroboscope)</label>
 <label>Importer un mix local MP3 / WAV / OGG / M4A (100 Mio)<input type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(!f)return;if(f.size>100*1024*1024){setStatus("Limite : 100 Mio");return;}play({v:1,type:"start",id:crypto.randomUUID(),url:"",at:Date.now(),live:true,sender:session.id,nick:f.name.slice(0,80),messageId:0},f);}}/></label><small>Import privé : son analysé localement, jamais envoyé au salon. Compression de protection sur le chemin Web Audio.</small>
 <label>Volume musique <input type="range" min="0" max="1" step=".05" value={volume} onChange={e=>setVolume(Number(e.target.value))}/></label>
 {own&&<div className="niko-rave-offer"><span>Votre mix · {new URL(own.url).hostname}</span><button type="button" onClick={()=>play(own)}>Écouter mon mix</button><button type="button" disabled={busy} onClick={()=>void endParty()}>Terminer la fête</button></div>}
 {offers.filter(o=>o.sender!==session.id).map(o=><div key={o.id} className="niko-rave-offer"><span>{o.nick} · {new URL(o.url).hostname}</span><button type="button" onClick={()=>play(o)}>Écouter le mix de {o.nick}</button></div>)}
 <small role="status">{status}</small>
 {createPortal(<><audio ref={native} preload="none" hidden/><audio ref={fx} crossOrigin="anonymous" preload="none" hidden/>{selected&&<aside className="niko-rave-now"><strong>RAVE · {selected.nick}</strong><span>{playing?"Lecture":"Connexion…"}</span><button type="button" onClick={()=>stop()}>Couper musique</button></aside>}</>,document.body)}
 </section>;
}
