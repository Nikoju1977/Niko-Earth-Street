import {useEffect,useRef,useState} from "react";
import type {Engine} from "@/viewer/Engine";
import SectorMergePanel from "./SectorMergePanel";
import {listSectors,saveSector,loadSector,deleteSector,loadScene,deleteScene,type SectorInfo} from "@/viewer/sceneArchive";
export default function SceneArchivePanel({engine,onPreview}:{engine:{current:Engine|null};onPreview:()=>void}){
 const [allowed,setAllowed]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("Bibliothèque privée, stockage local."),[sectors,setSectors]=useState<SectorInfo[]>([]),[selected,setSelected]=useState(""),[stream,setStream]=useState(()=>engine.current?.sectorStreamingEnabled()??false);
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 async function refresh(){const items=await listSectors();if(mounted.current){setSectors(items.sort((a,b)=>b.saved-a.saved));setSelected(old=>items.some(s=>s.id===old)?old:items[0]?.id??"");}}
 async function perform(action:"list"|"save"|"replace"|"restore"|"delete"|"migrate"|"deleteLegacy"|"stream"){
  if(busy||!allowed)return;setBusy(true);
  try{
   const e=engine.current;if(!e)throw Error("Moteur non disponible");
   if(action==="list"){await refresh();if(mounted.current)setStatus("Bibliothèque actualisée.");return;}
   if(action==="stream"){if(e.sectorStreamingEnabled()){e.disableSectorStreaming();if(mounted.current){setStream(false);setStatus("Chargement de proximité désactivé.");}}else{await e.enableSectorStreaming();if(mounted.current){setStream(e.sectorStreamingEnabled());setStatus("Chargement des secteurs géoréférencés proches activé. Les emprises incompatibles sont exclues.");}}return;}
   if(action==="deleteLegacy"){await deleteScene();if(mounted.current)setStatus("Ancienne archive supprimée.");return;}
   if(action==="delete"){if(!selected)throw Error("Sélectionnez un secteur.");e.disableSectorStreaming();setStream(false);await deleteSector(selected);await refresh();if(mounted.current)setStatus("Secteur supprimé du stockage. Le décor en cours d’édition reste en mémoire.");return;}
   if(action==="migrate"){const old=await loadScene();if(!old)throw Error("Aucune ancienne sauvegarde");const meta=await saveSector(old,"archive-v1");await refresh();if(mounted.current){setSelected(meta.id);setStatus("Ancienne archive copiée dans la bibliothèque. Original conservé.");}return;}
   if(action==="save"||action==="replace"){
    if(action==="replace"&&!selected)throw Error("Sélectionnez un secteur à remplacer.");
    const archive=await e.snapshotMeasuredWorld();const meta=await saveSector(archive,action==="replace"?selected:undefined);await refresh();
    if(e.sectorStreamingEnabled())await e.enableSectorStreaming();
    if(mounted.current){setSelected(meta.id);setStatus("Secteur sauvegardé · "+meta.triangles.toLocaleString()+" triangles.");}
   }else{
    if(!selected)throw Error("Sélectionnez un secteur.");const archive=await loadSector(selected);if(!archive)throw Error("Secteur absent");
    if(!mounted.current||engine.current!==e)throw Error("Restauration annulée");
    const a=await e.restoreMeasuredWorld(archive);
    if(mounted.current){setStatus("Secteur restauré · "+a.lat.toFixed(5)+", "+a.lon.toFixed(5)+". Approchez-vous de ce lieu dans le jeu.");onPreview();}
   }
  }catch(e){if(mounted.current)setStatus(e instanceof Error?e.message:"Stockage indisponible");}finally{if(mounted.current)setBusy(false);}
 }
 return <section className="reality-section" data-testid="scene-archive"><h3>Bibliothèque des décors</h3><small>Relevés privés, photographies et coordonnées stockés uniquement sur cet appareil. Le navigateur peut effacer ces données.</small>
 <label><input type="checkbox" checked={allowed} disabled={busy} onChange={e=>{setAllowed(e.target.checked);if(!e.target.checked){engine.current?.disableSectorStreaming();setStream(false);setSectors([]);setSelected("");}}}/> Autoriser la lecture et le stockage local des relevés privés.</label>
 <button type="button" disabled={!allowed||busy} onClick={()=>void perform("list")}>Actualiser la bibliothèque</button>
 <label>Secteurs ({sectors.length}/64)<select value={selected} disabled={!allowed||busy||!sectors.length} onChange={e=>setSelected(e.target.value)}>{!sectors.length&&<option value="">Aucun secteur chargé</option>}{sectors.map(s=><option key={s.id} value={s.id}>{s.anchor.lat.toFixed(5)}, {s.anchor.lon.toFixed(5)} · {s.triangles} triangles · {s.anchor.accuracy!==undefined?"GPS":"virtuel"} · {new Date(s.saved).toLocaleString()}</option>)}</select></label>
 <small>{(sectors.reduce((n,s)=>n+(s.storedBytes??s.bytes),0)/1048576).toFixed(1)} / 512 Mio stockés (géométrie compressée sans perte)</small>
 <button type="button" disabled={!allowed||busy} onClick={()=>void perform("save")}>Sauvegarder comme nouveau secteur</button>
 <button type="button" disabled={!allowed||busy||!selected} onClick={()=>{if(window.confirm("Remplacer définitivement ce secteur par le décor actuel ?"))void perform("replace");}}>Mettre à jour le secteur sélectionné</button>
 <button type="button" disabled={!allowed||busy||!selected} onClick={()=>{if(window.confirm("Restaurer ce secteur et remplacer le décor en mémoire ?"))void perform("restore");}}>Restaurer mon secteur pour le compléter</button>
 <button type="button" disabled={!allowed||busy||!selected} onClick={()=>{if(window.confirm("Supprimer définitivement ce secteur ?"))void perform("delete");}}>Supprimer le secteur</button>
 <button type="button" disabled={!allowed||busy} onClick={()=>void perform("stream")}>{stream?"Désactiver":"Activer"} le chargement automatique de proximité</button>
 <SectorMergePanel sectors={sectors} allowed={allowed&&!busy} onSaved={id=>{void refresh().then(()=>{if(mounted.current)setSelected(id);}).catch(e=>{if(mounted.current)setStatus(e instanceof Error?e.message:"Actualisation impossible");});engine.current?.disableSectorStreaming();setStream(false);}}/><details><summary>Ancienne sauvegarde</summary><button type="button" disabled={!allowed||busy} onClick={()=>void perform("migrate")}>Copier l’ancienne archive dans la bibliothèque</button><button type="button" disabled={!allowed||busy} onClick={()=>{if(window.confirm("Supprimer l’ancienne archive ?"))void perform("deleteLegacy");}}>Supprimer l’ancienne archive</button></details>
 <p role="status">{busy?"Traitement local…":status}</p>
 <small>Jusqu’à deux secteurs géoréférencés proches dans un rayon de 120 m, si leurs emprises avec incertitude GPS sont disjointes. Budget total : 120 000 triangles, 24 textures, 96 Mio. Textures adaptatives 512 à 2048 px selon distance et fluidité ; originaux et triangles conservés. Suspendu pendant l’édition. Les secteurs qui se recouvrent nécessitent un raccord mesuré avant affichage conjoint.</small></section>;
}
