import {useEffect,useRef,useState} from "react";
import type {Engine} from "@/viewer/Engine";
import type {Fix} from "@/viewer/realityFix";
import {initialCalibration,verticalAnchor,type Calibration} from "@/viewer/realityGeoref";
import {solveRtt} from "@/viewer/wifiRtt";
import {readRadioMap,readSignals,estimateWifi,fusePosition,type RadioAnchor,type RadioMap} from "@/viewer/gpsWifi";
type Result=ReturnType<typeof fusePosition>;
export default function GpsWifiPanel({engine,gps,allowed,onPreview}:{engine:{current:Engine|null};gps:Fix|null;allowed:boolean;onPreview:()=>void}){
 const [consent,setConsent]=useState(false),[anchors,setAnchors]=useState<RadioAnchor[]>([]),[signals,setSignals]=useState(""),[result,setResult]=useState<Result|null>(null),[status,setStatus]=useState("GPS seul tant que le Wi-Fi n’est pas calibré."),[cal,setCal]=useState<Calibration>({...initialCalibration}),[confirmed,setConfirmed]=useState(false);
 const [absolute,setAbsolute]=useState(false),[datum,setDatum]=useState("");
 const [rtt,setRtt]=useState<unknown>(null);
 const [reference,setReference]=useState({lat:"",lon:"",accuracy:""});
 const generation=useRef(0);
 useEffect(()=>{if(!allowed){generation.current++;setConsent(false);setRtt(null);setAbsolute(false);setDatum("");setAnchors([]);setSignals("");setReference({lat:"",lon:"",accuracy:""});setResult(null);setConfirmed(false);engine.current?.clearGeoreferencedScan();}},[allowed,engine]);
 function invalidate(){setResult(null);engine.current?.clearGeoreferencedScan();}
 function currentSignals(){return readSignals(JSON.parse(signals));}
 function addReference(){try{
  if(!allowed||!consent||anchors.length>=200)return;
  if(Object.values(reference).some(v=>!v.trim()))throw Error("Saisissez des coordonnées et une précision de référence connues.");
  const a={lat:Number(reference.lat),lon:Number(reference.lon),accuracy:Number(reference.accuracy),signals:currentSignals()};
  if(![a.lat,a.lon,a.accuracy].every(Number.isFinite)||Math.abs(a.lat)>85||Math.abs(a.lon)>180||a.accuracy<1||a.accuracy>20)throw Error("Référence invalide");
  const next=[...anchors,a];if(next.length>=4)readRadioMap({version:"niko-wifi-fingerprint-v1",anchors:next});
  setAnchors(next);invalidate();setSignals("");setStatus("Référence ajoutée · "+next.length+" points.");
 }catch(e){setStatus(e instanceof Error?e.message:"Référence invalide");}}
 async function importMap(f:File){const id=++generation.current;try{
  if(!allowed||!consent)return;if(f.size>512*1024)throw Error("Carte Wi-Fi limitée à 512 Kio");
  const map=readRadioMap(JSON.parse(await f.text()));
  if(id!==generation.current)return;setAnchors(map.anchors);invalidate();setStatus(map.anchors.length+" références importées.");
 }catch(e){if(id===generation.current)setStatus(e instanceof Error?e.message:"Import invalide");}}
 function exportMap(){try{const map=readRadioMap({version:"niko-wifi-fingerprint-v1",anchors});const url=URL.createObjectURL(new Blob([JSON.stringify(map)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="niko-wifi-local.json";a.click();window.setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){setStatus(e instanceof Error?e.message:"Export impossible");}}
 function calculate():Result|null{try{
  if(!allowed||!gps)throw Error("Mesurez d’abord la position GPS à l’emplacement exact du téléphone.");
  let wifi=null;
  if(consent&&signals.trim()&&anchors.length>=4){const map:RadioMap=readRadioMap({version:"niko-wifi-fingerprint-v1",anchors});wifi=estimateWifi(map,currentSignals());}
  if(consent&&rtt){const candidate=solveRtt(rtt);if(!wifi||candidate.accuracy<wifi.accuracy)wifi={...candidate,accuracy:Math.max(4,candidate.accuracy)};}
  const out=fusePosition(gps,wifi);setResult(out);setStatus(out.reason);return out;
 }catch(e){setResult(null);setStatus(e instanceof Error?e.message:"Recalage impossible");return null;}}
 function apply(){const out=calculate();if(!out||!confirmed)return;
  if(out.fix.accuracy>5){setStatus("Précision insuffisante : recalage du décor refusé.");return;}
  try{const correction=absolute?(datum.trim()?Number(datum):NaN):undefined;const v=verticalAnchor(out.fix,cal,correction);if(absolute&&v.mapGroundAltitude===undefined)throw Error("Altitude GPS exploitable requise");
  if(engine.current?.placeMeasuredGeoreferenced(out.fix,cal,correction)){setStatus("Maillage privé géoréférencé. "+(v.mapGroundAltitude!==undefined?"Altitude cartographique du sol : "+v.mapGroundAltitude.toFixed(2)+" m.":v.groundEllipsoid!==undefined?"Altitude ellipsoïdale du sol conservée ; rendu sur relief.":"Altitude non disponible ; rendu sur relief."));onPreview();}
  else setStatus("Ouvrez d’abord un maillage mesuré, passez à pied et vérifiez les paramètres de calibration.");}catch(e){setStatus(e instanceof Error?e.message:"Recalage vertical impossible");}
 }
 return <section className="reality-section" data-testid="gps-wifi-align"><h3>Recalage GPS + Wi-Fi</h3>
 <small>Position du système (GPS ou localisation fusionnée par le téléphone). Le navigateur ne lit pas les signaux Wi-Fi voisins ; importez ou saisissez des empreintes de réseaux autorisés uniquement. Aucune mesure radio n’est inventée.</small>
 <label><input type="checkbox" checked={consent&&allowed} disabled={!allowed} onChange={e=>{generation.current++;setConsent(e.target.checked);if(!e.target.checked){setAnchors([]);setSignals("");setReference({lat:"",lon:"",accuracy:""});invalidate();}}}/> Autoriser la calibration Wi-Fi locale de mes réseaux.</label>
 {consent&&allowed&&<><label>Empreinte actuelle · alias privés / RSSI dBm<textarea aria-label="Empreinte Wi-Fi actuelle" rows={3} value={signals} placeholder={'{"borneA":-52,"borneB":-67,"borneC":-74}'} onChange={e=>{setSignals(e.target.value);invalidate();}}/></label><small>Exemple de format uniquement. Relevez les mêmes 3 réseaux ou plus aux points de référence et au point actuel.</small>
 <details><summary>Créer ou importer les références Wi-Fi ({anchors.length})</summary><div className="reality-dims">{(["lat","lon","accuracy"] as const).map(k=><label key={k}>{k==="lat"?"Latitude":k==="lon"?"Longitude":"Incertitude (m)"}<input type="number" step="any" value={reference[k]} onChange={e=>setReference(v=>({...v,[k]:e.target.value}))}/></label>)}</div>
 <button type="button" disabled={!gps||gps.accuracy>20} onClick={()=>{if(gps)setReference({lat:String(gps.lat),lon:String(gps.lon),accuracy:String(Math.max(1,gps.accuracy))});}}>Utiliser la mesure GPS comme référence</button><button type="button" onClick={addReference}>Ajouter le point Wi-Fi connu</button>
 <label>Importer une carte radio JSON<input type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];if(f)void importMap(f);e.target.value="";}}/></label>
 <label>Importer les distances RTT du collecteur Android<input type="file" accept=".json,application/json" onChange={async e=>{const f=e.target.files?.[0];e.target.value="";if(!f)return;const id=++generation.current;try{if(f.size>64*1024)throw Error("Fichier RTT trop grand");const raw=JSON.parse(await f.text());if(id!==generation.current)return;const pos=solveRtt(raw);setRtt(raw);invalidate();setStatus("RTT : "+pos.matches+" bornes · incertitude indicative "+pos.accuracy.toFixed(1)+" m");}catch(err){if(id===generation.current)setStatus(err instanceof Error?err.message:"RTT invalide");}}}/></label><button type="button" onClick={()=>{generation.current++;setRtt(null);invalidate();}}>Effacer les distances RTT</button><button type="button" disabled={anchors.length<4} onClick={exportMap}>Exporter les références locales</button><button type="button" onClick={()=>{generation.current++;setAnchors([]);setSignals("");invalidate();}}>Effacer les références</button></details></>}
 <button type="button" disabled={!allowed||!gps} onClick={()=>calculate()}>Calculer le recalage</button>
 {result&&<div data-testid="gps-wifi-result"><strong>{result.source}</strong><p>{result.fix.lat.toFixed(7)}°, {result.fix.lon.toFixed(7)}° · incertitude indicative {result.fix.accuracy.toFixed(1)} m</p><small>Le Wi-Fi ne fournit ni cap ni altitude. L’altitude GPS n’est pas améliorée par le Wi-Fi.</small></div>}
 <h4>Orientation du maillage mesuré</h4><small>Utilisez les axes du maillage importé : X à droite, Z vers l’arrière, Y vers le haut. Saisissez les coordonnées locales du téléphone au moment du relevé GPS et le cap vrai de la face avant.</small>
 <div className="reality-dims">{(["heading","phoneX","phoneZ","phoneHeight","floorOffset"] as const).map(k=><label key={k}>{({heading:"Cap vrai (°)",phoneX:"Téléphone X (m)",phoneZ:"Téléphone Z (m)",phoneHeight:"Téléphone Y (m)",floorOffset:"Sol / terrain (m)"})[k]}<input type="number" step={k==="heading"?1:.01} value={cal[k]} onChange={e=>{setCal(c=>({...c,[k]:Number(e.target.value)}));setConfirmed(false);invalidate();}}/></label>)}</div>
 <p>Altitude GPS du téléphone : {gps?.altitude!=null?gps.altitude.toFixed(2)+" m (WGS84)":"indisponible"} · incertitude verticale {gps?.vertical!=null?"±"+gps.vertical.toFixed(1)+" m":"inconnue"}</p>
 <label><input type="checkbox" checked={absolute} disabled={!allowed||gps?.altitude==null||gps.vertical==null||gps.vertical>5} onChange={e=>{setAbsolute(e.target.checked);setConfirmed(false);invalidate();}}/> Utiliser une altitude absolue dans le référentiel du relief (correction vérifiée requise).</label>
 {absolute&&<label>Correction connue h WGS84 − H du relief (m)<input type="number" step=".01" value={datum} onChange={e=>{setDatum(e.target.value);setConfirmed(false);invalidate();}}/></label>}
 <small>Sans correction de référentiel vérifiée, le sol reste calé sur le relief et l’altitude WGS84 mesurée est conservée dans l’archive. En mode absolu, la hauteur du téléphone est retranchée et le décalage manuel de sol n’est pas appliqué.</small>
 <label><input type="checkbox" checked={confirmed} disabled={!allowed} onChange={e=>{setConfirmed(e.target.checked);if(!e.target.checked)engine.current?.clearGeoreferencedScan();}}/> J’ai mesuré les paramètres dans le référentiel du dernier maillage.</label>
 <button type="button" disabled={!allowed||!gps||!confirmed} onClick={apply}>Recaler mon maillage sur la carte 3D</button>
 <button type="button" onClick={()=>{engine.current?.clearGeoreferencedScan();setResult(null);setConfirmed(false);}}>Retirer le recalage</button><p role="status">{status}</p>
 <small>Références et position conservées en mémoire uniquement, sauf export volontaire. Aucun envoi au serveur, aucun remplacement des bâtiments publics, aucun déplacement automatique du joueur.</small></section>;
}
