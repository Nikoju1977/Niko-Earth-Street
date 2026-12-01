import {useEffect,useRef,useState} from "react";
import VoicePanel from "./VoicePanel";
import RavePanel from "./RavePanel";
import {decodeRave} from "@/viewer/raveProtocol";
import {decodeVideo} from "@/viewer/stadiumVideoProtocol";
import type {Engine,HudState} from "@/viewer/Engine";
import {remotePlayers,remoteMessages} from "@/viewer/networkPose";
import {connectRequest,type RoomSession,type RemotePlayer,type RoomMessage} from "@/viewer/connect";
export default function ConnectPanel({engine,hud,onPlayers,onSession,onWorldMap,onEnterStadium,onOpenRave,onOpenSocial}:{engine:{current:Engine|null};hud:HudState|null;onPlayers?:(players:RemotePlayer[])=>void;onSession?:(token:string|null)=>void;onWorldMap?:()=>void;onEnterStadium?:()=>void;onOpenRave?:()=>void;onOpenSocial?:()=>void}){
 const [nick,setNick]=useState(""),[invite,setInvite]=useState(""),[consent,setConsent]=useState(false),[session,setSession]=useState<RoomSession|null>(null),[people,setPeople]=useState<RemotePlayer[]>([]),[messages,setMessages]=useState<RoomMessage[]>([]),[draft,setDraft]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 const latest=useRef(hud);latest.current=hud;const current=useRef<RoomSession|null>(null);const active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;const s=current.current;current.current=null;engine.current?.setRemotePlayers([]);if(s)void connectRequest("/leave",{},s.token).catch(()=>{});};},[engine]);
 useEffect(()=>{onPlayers?.(people);},[people,onPlayers]);
 useEffect(()=>{onSession?.(session?.token??null);return()=>onSession?.(null);},[session,onSession]);
 const blocked=useRef(new Set<string>());
 const stop=()=>{blocked.current.clear();current.current=null;setSession(null);setPeople([]);setMessages([]);engine.current?.setRemotePlayers([]);};
 async function join(create:boolean){
  if(!consent||busy||!nick.trim())return;setBusy(true);setStatus("Connexion…");
  try{const s=await connectRequest<RoomSession>("/join",{nick:nick.trim(),room:create?null:invite.trim().toLowerCase()});if(!active.current){void connectRequest("/leave",{},s.token).catch(()=>{});return;}current.current=s;setSession(s);setStatus("Salon privé connecté");}catch(e){setStatus(e instanceof Error?e.message:"Connexion impossible");}finally{setBusy(false);}
 }
 useEffect(()=>{if(!session)return;let live=true,timer:ReturnType<typeof setTimeout>,ctrl:AbortController|null=null;
  async function poll(){if(!live||!session)return;
   if(document.hidden||!latest.current){timer=setTimeout(poll,3000);return;}
   const h=latest.current;ctrl=new AbortController();const timeout=setTimeout(()=>ctrl?.abort(),10000);
   try{const data=await connectRequest<{players:RemotePlayer[];messages:RoomMessage[]}>("/sync",{lat:h.ravePosition?.lat??h.lat,lon:h.ravePosition?.lon??h.lon,heading:h.heading,mode:h.mode},session.token,ctrl.signal);if(!live||current.current!==session)return;const players=remotePlayers(data.players,session.id,blocked.current);setPeople(players);setMessages(remoteMessages(data.messages,blocked.current));engine.current?.setRemotePlayers(players);setStatus("Connecté · synchronisation serveur 2,5 s · interpolation locale");}
   catch(e){if(!live)return;if((e as {status?:number}).status===401){stop();setStatus("Salon ou session expiré");return;}setStatus("Réseau temporairement indisponible");setPeople([]);engine.current?.setRemotePlayers([]);}
   finally{clearTimeout(timeout);if(live)timer=setTimeout(poll,2500);}
  }
  timer=setTimeout(poll,1400);return()=>{live=false;clearTimeout(timer);ctrl?.abort();engine.current?.setRemotePlayers([]);};
 },[session,engine]);
 async function leave(close=false){const s=current.current;if(!s)return;stop();setStatus("Déconnecté");try{await connectRequest(close?"/close":"/leave",{},s.token);}catch{setStatus("Déconnecté localement · présence expire automatiquement");}}
 async function send(){const s=current.current;if(!s||!draft.trim()||busy)return;setBusy(true);try{await connectRequest("/chat",{body:draft.trim()},s.token);setDraft("");}catch(e){setStatus(e instanceof Error?e.message:"Message non envoyé");}finally{setBusy(false);}}
 async function block(id:string){const s=current.current;if(!s)return;blocked.current.add(id);const list=people.filter(p=>!blocked.current.has(p.id));setPeople(list);setMessages(m=>m.filter(x=>!blocked.current.has(x.sender)));engine.current?.setRemotePlayers(list);try{await connectRequest("/block",{member:id},s.token);if(current.current===s)setStatus("Joueur bloqué");}catch{if(current.current===s)setStatus("Joueur masqué localement · blocage serveur non confirmé");}}
 return <><details className="niko-connect" data-testid="niko-connect"><summary>Multijoueur {session?"· "+(people.length+1):""}</summary><div className="niko-connect-panel">
 {!session?<><p>Salon privé, 8 joueurs maximum. Positions du jeu uniquement, pas de GPS physique. Invitation secrète, salon 2 h.</p><label>Pseudo<input maxLength={24} value={nick} onChange={e=>setNick(e.target.value)}/></label><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> Je souhaite partager mon avatar et mes messages avec les invités du salon. Je joue à l’arrêt ou en tant que passager.</label><button disabled={!consent||!nick.trim()||busy} onClick={()=>void join(true)}>Créer un salon</button><label>Code d’invitation<input maxLength={32} value={invite} onChange={e=>setInvite(e.target.value)}/></label><button disabled={!consent||!nick.trim()||invite.trim().length!==32||busy} onClick={()=>void join(false)}>Rejoindre</button></>:<>
 <div className="niko-room-code"><span>Invitation privée</span><input readOnly value={session.room} aria-label="Code du salon" onFocus={e=>e.target.select()}/><button onClick={()=>{void navigator.clipboard.writeText(session.room).then(()=>setStatus("Invitation copiée")).catch(()=>setStatus("Sélectionne et copie le code."));}}>Copier</button></div>
 <div data-testid="room-player-count">{people.length+1}/8 joueurs visibles · salon temporaire</div><button type="button" onClick={onWorldMap}>Carte du monde · joueurs</button>
 <div className="niko-players">{people.map(p=><div key={p.id}><span>{p.nick} · {p.mode==="car"?"voiture":p.mode==="fly"?"survol":"à pied"}</span><button onClick={()=>{void engine.current?.goTo(p.lat,p.lon,{label:"Rejoindre "+p.nick});}}>Rejoindre</button><button onClick={()=>void block(p.id)}>Masquer</button></div>)}</div>
 {hud?.mode==="walk"&&<><VoicePanel key={session.id} session={session} people={people}/><button type="button" onClick={onOpenRave}>Ouvrir la régie Rave</button></>}<div className="niko-chat" role="log" aria-label="Messages du salon">{messages.filter(m=>!decodeRave(m.body)&&!decodeVideo(m.body)).map(m=><p key={m.id}><strong>{m.nick}</strong> : {m.body}</p>)}</div>
 <form onSubmit={e=>{e.preventDefault();void send();}}><input aria-label="Message" value={draft} maxLength={300} onChange={e=>setDraft(e.target.value)} placeholder="Écrire un message"/><button disabled={!draft.trim()||busy}>Envoyer</button></form>
 <button onClick={()=>void leave()}>Quitter</button>{session.owner&&<button onClick={()=>void leave(true)}>Fermer le salon</button>}</>}
 <small role="status">{status}</small><small>Messages non chiffrés de bout en bout ; ne partage pas d’informations sensibles. La présence expire après 90 s. Le serveur efface les salons expirés lors des nouvelles connexions.</small>
 </div></details><details className="niko-rave-console" data-testid="rave-console"><summary>Régie Rave · son, vidéo et lumières</summary><div className="niko-rave-console-body">{hud?.mode==="walk"?<><RavePanel engine={engine} session={session} people={people} messages={messages} stadium={!!hud?.raveStadium} onEnterStadium={onEnterStadium}/>{!session&&<button type="button" onClick={onOpenSocial}>Créer ou rejoindre un salon pour partager le live</button>}</>:<p>Passez en mode Rave ou à pied.</p>}</div></details></>;
}
