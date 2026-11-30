import {useEffect,useRef,useState} from "react";
import type {HudState,Engine} from "@/viewer/Engine";
import CameraScan from "./CameraScan";
import type {RemotePlayer} from "@/viewer/connect";
import {acceptFix,emptyTrail,preciseVirtualRelative,reportedAccuracy,parseRtk,compareRtk,type RtkObservation,type Trail} from "@/viewer/radarLogic";
const STORAGE="niko-radar-local-v1";
function load():Trail{
 try{const x=JSON.parse(localStorage.getItem(STORAGE)??"null");if(x&&Array.isArray(x.cells)&&x.cells.length<=2048&&x.cells.every((v:unknown)=>typeof v==="string"&&/^\d+:\d+$/.test(v))&&Number.isFinite(x.distance)&&x.distance>=0&&Number.isFinite(x.fixes)&&x.fixes>=0)return {cells:x.cells,distance:x.distance,fixes:x.fixes,last:null};}catch{}
 return emptyTrail();
}
function save(t:Trail){try{localStorage.setItem(STORAGE,JSON.stringify({cells:t.cells,distance:t.distance,fixes:t.fixes}));return true;}catch{return false;}}
export default function RadarPanel({hud,players,engine}:{hud:HudState|null;players:RemotePlayer[];engine:{current:Engine|null}}){
 const [trail,setTrail]=useState(load),[running,setRunning]=useState(false),[status,setStatus]=useState("Inactif"),[accuracy,setAccuracy]=useState<number|null>(null),[online,setOnline]=useState(navigator.onLine),[sensor,setSensor]=useState<string>("Non activé");
 const [radius,setRadius]=useState(250),[consent,setConsent]=useState(false);
 const [rtkRef,setRtkRef]=useState<RtkObservation|null>(null),[rtkPoint,setRtkPoint]=useState<RtkObservation|null>(null),[rtkError,setRtkError]=useState("");
 const rtkGeneration=useRef(0);
 const clearRtk=()=>{rtkGeneration.current++;setRtkRef(null);setRtkPoint(null);setRtkError("");};
 async function importRtk(file:File,reference:boolean){const id=++rtkGeneration.current;try{if(file.size>16384)throw Error("Fichier RTK de 16 Kio maximum");const p=parseRtk(JSON.parse(await file.text()));if(id!==rtkGeneration.current)return;if(reference){setRtkRef(p);setRtkPoint(null);}else setRtkPoint(p);setRtkError("");}catch(e){if(id===rtkGeneration.current)setRtkError(e instanceof Error?e.message:"Import invalide");}}
 let rtkResult:ReturnType<typeof compareRtk>|null=null,rtkRangeError="";if(rtkRef&&rtkPoint){try{rtkResult=compareRtk(rtkRef,rtkPoint);}catch(e){rtkRangeError=e instanceof Error?e.message:"Comparaison impossible";}}
 const watch=useRef<number|null>(null),current=useRef(trail),generation=useRef(0);
 const stop=()=>{generation.current++;if(watch.current!==null){navigator.geolocation?.clearWatch(watch.current);watch.current=null;}setRunning(false);setAccuracy(null);};
 useEffect(()=>{const visibility=()=>{if(document.hidden){stop();setStatus("Arrêt automatique : application en arrière-plan");}};const network=()=>setOnline(navigator.onLine);document.addEventListener("visibilitychange",visibility);window.addEventListener("online",network);window.addEventListener("offline",network);return()=>{generation.current++;if(watch.current!==null)navigator.geolocation?.clearWatch(watch.current);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("online",network);window.removeEventListener("offline",network);};},[]);
 function start(){
  if(!consent||running)return;if(!window.isSecureContext||!navigator.geolocation){setStatus("GPS indisponible sur ce navigateur");return;}
  const token=++generation.current;current.current={...current.current,last:null,recent:undefined};setTrail(current.current);setRunning(true);setStatus("Autorisation GPS requise…");
  try{watch.current=navigator.geolocation.watchPosition(p=>{
   if(token!==generation.current)return;
   setAccuracy(p.coords.accuracy);
   const next=acceptFix(current.current,{lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,time:p.timestamp});
   if(next!==current.current){current.current=next;setTrail(next);const stored=save(next);setStatus(stored?"Mesure locale active":"Mesure en mémoire · stockage indisponible");}
   else setStatus(p.coords.accuracy>35?"Signal GPS trop imprécis":"Mesure active · filtre anti-bruit");
  },e=>{if(token!==generation.current)return;setStatus(e.code===1?"Permission GPS refusée":e.code===2?"Position indisponible":"Délai GPS dépassé");if(e.code===1)stop();},{enableHighAccuracy:true,maximumAge:0,timeout:20000});}catch{stop();setStatus("Impossible de démarrer le GPS");}
 }
 async function motion(){
  const ev=window.DeviceMotionEvent as typeof DeviceMotionEvent&{requestPermission?:()=>Promise<string>};
  if(!ev){setSensor("Capteur indisponible");return;}
  try{if(ev.requestPermission&&await ev.requestPermission()!=="granted"){setSensor("Permission refusée");return;}setSensor("Vérification…");let done=false;const finish=()=>{if(done)return;done=true;window.removeEventListener("devicemotion",read);};const read=(e:DeviceMotionEvent)=>{const a=e.accelerationIncludingGravity;if(a&&a.x!==null&&a.y!==null&&a.z!==null){setSensor("Accéléromètre accessible");finish();}};window.addEventListener("devicemotion",read);window.setTimeout(()=>{if(!done){finish();setSensor("Aucune mesure reçue");}},3000);}catch{setSensor("Accès capteur refusé");}
 }
 const points=hud?players.flatMap(p=>{try{return [{...p,...preciseVirtualRelative(hud,p)}];}catch{return [];}}).filter(p=>p.distance<=radius):[];
 return <details className="niko-radar" data-testid="niko-radar"><summary>Radar</summary><div className="niko-radar-panel">
 <strong>Radar du salon · positions virtuelles</strong>
 <svg viewBox="0 0 220 220" role="img" aria-label="Radar des joueurs du salon"><rect width="220" height="220" rx="12" fill="#071510"/>{[25,50,75,95].map(r=><circle key={r} cx="110" cy="110" r={r} fill="none" stroke="#286b4d"/>)}<path d="M15 110H205M110 15V205" stroke="#286b4d" strokeDasharray="4 4"/><circle cx="110" cy="110" r="5" fill="#dcfff0"/>{points.map(p=><g key={p.id}><circle cx={110+Math.sin(p.angle)*p.distance/radius*95} cy={110-Math.cos(p.angle)*p.distance/radius*95} r="5" fill="#4cf4a4"><title>{p.nick}</title></circle></g>)}</svg>
 <label>Portée virtuelle <select value={radius} onChange={e=>setRadius(Number(e.target.value))}><option value={1}>1 m</option><option value={5}>5 m</option><option value={25}>25 m</option><option value={100}>100 m</option><option value={250}>250 m</option><option value={500}>500 m</option><option value={1000}>1 km</option></select></label>
 <div data-testid="radar-players">{points.length} joueur(s) du salon dans la zone</div>
 <div>{points.map(p=><p key={p.id}>{p.nick} · {p.distance.toFixed(2)} m virtuels</p>)}</div>
 <hr/><strong>Mesure du téléphone · privée</strong><small>Mesure GPS facultative et locale, sans caméra ni scan des téléphones voisins. Les zones visitées sont approximatives et ne reconstruisent pas les bâtiments.</small>
 <label><input type="checkbox" checked={consent} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked){stop();setStatus("Arrêté");}}}/> Je consens à mesurer mes déplacements sur cet appareil, uniquement lorsque NIKO est visible.</label>
 <button type="button" disabled={!consent&&!running} onClick={()=>{if(running){stop();setStatus("Arrêté");}else start();}}>{running?"Arrêter la mesure":"Activer la mesure GPS"}</button>
 <div role="status">{status}{accuracy!==null?" · GPS déclaré : "+reportedAccuracy(accuracy):""}</div>
 <div className="niko-radar-stats"><span>Zones locales <b data-testid="radar-cells">{trail.cells.length}</b></span><span>Distance estimée <b>{(trail.distance/1000).toFixed(2)} km</b></span><span>Mesures <b>{trail.fixes}</b></span></div>
 <div>Réseau : {online?"en ligne":"hors ligne"}</div><button type="button" onClick={()=>void motion()}>Vérifier l’accéléromètre</button><small>{sensor}</small>
 <button type="button" onClick={()=>{stop();clearRtk();const t=emptyTrail();current.current=t;setTrail(t);try{localStorage.removeItem(STORAGE);}catch{}setStatus("Données locales effacées");}}>Effacer mes mesures</button>
 <hr/><details data-testid="rtk-local-radar"><summary>Radar métrique de précision · RTK</summary><p>Calcul horizontal WGS84 en double précision. Résolution d’affichage : 1 cm. Le GPS du téléphone ne garantit pas cette exactitude.</p><p>Importez deux relevés d’un récepteur GNSS RTK compatible avec le format NIKO. Les données restent en mémoire, sans envoi ni sauvegarde.</p><label>Point de référence RTK<input type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void importRtk(f,true);}}/></label>{rtkRef&&<small>Référence : {rtkRef.solution} · {reportedAccuracy(rtkRef.horizontal95M)} déclarés · {new Date(rtkRef.timestamp).toLocaleString()}</small>}<label>Second point RTK<input type="file" disabled={!rtkRef} accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void importRtk(f,false);}}/></label>{rtkPoint&&<small>Second point : {rtkPoint.solution} · {reportedAccuracy(rtkPoint.horizontal95M)} déclarés</small>}{rtkResult&&<div data-testid="rtk-result"><strong>{rtkResult.distance.toFixed(2)} m horizontaux calculés</strong><p>Est : {rtkResult.east.toFixed(2)} m · Nord : {rtkResult.north.toFixed(2)} m</p><p>Somme des incertitudes déclarées : {reportedAccuracy(rtkResult.uncertainty)}</p><p>{rtkResult.centimetricDeclared?"Seuil de 1 cm déclaré par les deux relevés FIXED, non vérifié sur le terrain.":"Précision de 1 cm non établie."}</p></div>}{(rtkError||rtkRangeError)&&<p role="alert">{rtkError||rtkRangeError}</p>}<button type="button" onClick={clearRtk}>Effacer les relevés RTK</button><small>Format JSON : schema niko-rtk-v1, datum WGS84, solution fixed/float/single, lat, lon, horizontal95M (m), timestamp (millisecondes UTC). Ni connexion RTK directe, ni garantie métrologique. Importez uniquement vos propres mesures.</small></details><hr/><strong>Relevé de la scène virtuelle</strong><button type="button" disabled={!hud?.indoors} onClick={()=>{const data=engine.current?.scanInterior();if(!data)return;const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="niko-interieur-simule.json";a.click();window.setTimeout(()=>URL.revokeObjectURL(url),2000);}}>Scanner l’intérieur (nuage de points JSON)</button><small>Mesure du décor 3D fictif, pas des murs réels. Entrez dans un bâtiment pour activer.</small><CameraScan/>
 <small>Pas de lecture Bluetooth/Wi-Fi/UWB native. Aucun envoi de ces données physiques au serveur. Arrêt automatique en arrière-plan. À utiliser à pied, à l’arrêt ou comme passager.</small>
 </div></details>;
}
