import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {RemotePlayer,RoomSession} from "@/viewer/connect";
import {voicePeerId,stopVoiceTracks,voiceEligible} from "@/viewer/voiceIdentity";
import {loadVoicePeer,type VoicePeer,type VoiceCall} from "@/viewer/voicePeer";
import "./VoicePanel.css";
type Phase="idle"|"connecting"|"ringing"|"dialing"|"active";
export default function VoicePanel({session,people}:{session:RoomSession;people:RemotePlayer[]}){
 const [enabled,setEnabled]=useState(false),[ready,setReady]=useState(false),[phase,setPhase]=useState<Phase>("idle"),[status,setStatus]=useState("Voix désactivée"),[name,setName]=useState(""),[muted,setMuted]=useState(false),[playBlocked,setPlayBlocked]=useState(false);
 const peer=useRef<VoicePeer|null>(null),call=useRef<VoiceCall|null>(null),mic=useRef<MediaStream|null>(null),audio=useRef<HTMLAudioElement>(null),epoch=useRef(0),life=useRef(0),timer=useRef<number|null>(null),remote=useRef<string|null>(null),busy=useRef(false),latest=useRef(people);latest.current=people;
 function stop(message="Appel terminé",update=true){
  epoch.current++;busy.current=false;if(timer.current!==null)window.clearTimeout(timer.current);timer.current=null;
  const c=call.current;call.current=null;remote.current=null;try{c?.close();}catch{}stopVoiceTracks(mic.current);mic.current=null;if(audio.current){audio.current.pause();audio.current.srcObject=null;}
  if(update){setPhase("idle");setMuted(false);setPlayBlocked(false);setStatus(message);}
 }
 async function identify(id:string){for(const p of latest.current){if(voiceEligible(p.mode,false)&&await voicePeerId(session.room,p.id)===id)return p;}return null;}
 function attach(c:VoiceCall){
  call.current=c;
  c.on("stream",(stream:MediaStream)=>{if(call.current!==c)return;if(timer.current!==null)window.clearTimeout(timer.current);timer.current=null;setPhase("active");setStatus("Appel vocal actif");const el=audio.current;if(el){el.srcObject=stream;void el.play().catch(()=>setPlayBlocked(true));}});
  c.on("close",()=>{if(call.current===c)stop();});
  c.on("error",()=>{if(call.current===c)stop("Erreur de connexion vocale");});
  timer.current=window.setTimeout(()=>{if(call.current===c)stop("Appel sans réponse ou connexion impossible");},30000);
 }
 useEffect(()=>{
  if(!enabled)return;
  const generation=++life.current;let disposed=false;setStatus("Connexion à la signalisation…");
  void (async()=>{try{
   if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia||!crypto.subtle)throw Error("HTTPS et microphone compatible requis");
   const Peer=await loadVoicePeer(),id=await voicePeerId(session.room,session.id);
   if(disposed||generation!==life.current)return;
   const p=new Peer(id);peer.current=p;
   p.on("open",()=>{if(peer.current===p){setReady(true);setStatus("Voix disponible · sélectionnez un piéton");}});
   p.on("error",()=>{if(peer.current===p){stop("Signalisation indisponible · réactivez la voix");setReady(false);peer.current=null;p.destroy();}});
   p.on("disconnected",()=>{if(peer.current===p){stop("Signalisation interrompue · réactivez la voix");setReady(false);peer.current=null;p.destroy();}});
   p.on("call",(incoming:VoiceCall)=>{void (async()=>{try{
    if(disposed||peer.current!==p||busy.current||call.current){incoming.close();return;}
    const member=await identify(incoming.peer);
    if(!member||disposed||peer.current!==p||busy.current||call.current||!latest.current.some(x=>x.id===member.id&&x.mode==="walk")){incoming.close();return;}
    busy.current=true;remote.current=member.id;attach(incoming);setName(member.nick);setPhase("ringing");setStatus("Appel entrant · microphone inactif");
   }catch{incoming.close();}})();});
  }catch(e){if(!disposed){setReady(false);setStatus(e instanceof Error?e.message:"Voix indisponible");}}})();
  return()=>{disposed=true;life.current++;stop("Voix désactivée",false);const p=peer.current;peer.current=null;try{p?.destroy();}catch{}};
 },[enabled,session.room,session.id]);
 useEffect(()=>{if(remote.current&&!people.some(p=>p.id===remote.current&&p.mode==="walk"))stop("Joueur absent, masqué ou hors mode piéton");},[people]);
 async function microphone(){return navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});}
 async function dial(p:RemotePlayer){
  const node=peer.current;if(!node||!ready||busy.current||!latest.current.some(x=>x.id===p.id&&x.mode==="walk"))return;
  busy.current=true;remote.current=p.id;const id=++epoch.current;setName(p.nick);setPhase("connecting");setStatus("Autorisation du microphone…");
  try{const address=await voicePeerId(session.room,p.id);if(id!==epoch.current||peer.current!==node)return;const stream=await microphone();if(id!==epoch.current||peer.current!==node){stopVoiceTracks(stream);return;}mic.current=stream;const c=node.call(address,stream);if(!c)throw Error("Appel non disponible");attach(c);setPhase("dialing");setStatus("Appel en cours · attente de réponse");}
  catch(e){if(id===epoch.current)stop(e instanceof Error?e.message:"Microphone indisponible");}
 }
 async function accept(){
  const c=call.current;if(!c||phase!=="ringing")return;const id=++epoch.current;setPhase("connecting");setStatus("Autorisation du microphone…");
  try{const stream=await microphone();if(id!==epoch.current||call.current!==c){stopVoiceTracks(stream);return;}mic.current=stream;c.answer(stream);setStatus("Connexion audio…");}
  catch(e){if(id===epoch.current)stop(e instanceof Error?e.message:"Microphone indisponible");}
 }
 function toggleMute(){const next=!muted;mic.current?.getAudioTracks().forEach(t=>t.enabled=!next);setMuted(next);}
 function toggleVoice(){if(enabled){stop("Voix désactivée");setReady(false);setEnabled(false);}else setEnabled(true);}
 return <section className="niko-voice" data-testid="niko-voice">
  <strong>Comm-Link · voix P2P</strong><button type="button" aria-pressed={enabled} onClick={toggleVoice}>{enabled?"Désactiver la voix":"Activer la voix"}</button>
  <small>Appels privés entre deux piétons du salon. Signalisation PeerJS externe ; connexion directe selon le réseau, sans garantie de relais. Aucune ouverture automatique du micro.</small>
  {ready&&phase==="idle"&&people.filter(p=>p.mode==="walk").map(p=><button type="button" key={p.id} onClick={()=>void dial(p)}>Appeler {p.nick}</button>)}
  <small role="status">{status}</small>
  {createPortal(<><audio ref={audio} autoPlay hidden/>{phase!=="idle"&&<aside className="niko-call-overlay" data-testid="voice-call" aria-label="Appel vocal"><strong>{name}</strong><span role="status">{status}</span>{phase==="ringing"?<><button type="button" onClick={()=>void accept()}>Accepter</button><button type="button" onClick={()=>stop("Appel refusé")}>Refuser</button></>:<><button type="button" onClick={toggleMute} disabled={phase!=="active"} aria-pressed={muted}>{muted?"Réactiver micro":"Couper micro"}</button><button type="button" onClick={()=>stop()}>Raccrocher</button></>}{playBlocked&&<button type="button" onClick={()=>{void audio.current?.play().then(()=>setPlayBlocked(false)).catch(()=>setStatus("Lecture audio bloquée"));}}>Activer le son</button>}</aside>}</>,document.getElementById("niko-media-tray")??document.body)}
 </section>;
}
