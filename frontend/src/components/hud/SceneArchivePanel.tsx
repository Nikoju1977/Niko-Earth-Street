import {useEffect,useRef,useState} from "react";
import type {Engine} from "@/viewer/Engine";
import {saveScene,loadScene,deleteScene} from "@/viewer/sceneArchive";
export default function SceneArchivePanel({engine,onPreview}:{engine:{current:Engine|null};onPreview:()=>void}){
 const [allowed,setAllowed]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("Sauvegarde locale volontaire."),[saved,setSaved]=useState<number|null>(null);
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 async function perform(action:"save"|"restore"|"delete"){
  if(busy||!allowed)return;setBusy(true);
  try{
   if(action==="delete"){await deleteScene();if(mounted.current){setSaved(null);setStatus("Archive supprimée du stockage. Le décor actuellement affiché reste en mémoire.");}return;}
   const e=engine.current;if(!e)throw Error("Moteur non disponible");
   if(action==="save"){
    const archive=await e.snapshotMeasuredWorld();await saveScene(archive);
    if(mounted.current){setSaved(archive.saved);setStatus("Décor et textures sauvegardés sur cet appareil.");}
   }else{
    const archive=await loadScene();if(!archive)throw Error("Aucun décor sauvegardé");
    if(!mounted.current||engine.current!==e)throw Error("Restauration annulée");
    const anchor=await e.restoreMeasuredWorld(archive);
    if(mounted.current){setSaved(archive.saved);setStatus("Décor restauré · ancrage "+anchor.lat.toFixed(5)+", "+anchor.lon.toFixed(5)+". Approchez-vous de ce lieu dans le jeu pour le voir.");onPreview();}
   }
  }catch(e){if(mounted.current)setStatus(e instanceof Error?e.message:"Stockage indisponible");}finally{if(mounted.current)setBusy(false);}
 }
 return <section className="reality-section" data-testid="scene-archive"><h3>Continuer ma reconstruction</h3><small>Une archive locale du décor triangulé, textures et position incluses. Elle peut contenir des informations privées. Aucun transfert au serveur ; le navigateur peut effacer son stockage.</small>
 <label><input type="checkbox" checked={allowed} disabled={busy} onChange={e=>setAllowed(e.target.checked)}/> Autoriser le stockage local de ce relevé privé.</label>
 <button type="button" disabled={!allowed||busy} onClick={()=>void perform("save")}>Sauvegarder le décor assemblé (remplace l’archive précédente)</button>
 <button type="button" disabled={!allowed||busy} onClick={()=>{if(window.confirm("Restaurer le décor sauvegardé et remplacer le relevé actuellement affiché ?"))void perform("restore");}}>Restaurer mon décor</button>
 <button type="button" disabled={!allowed||busy} onClick={()=>{if(window.confirm("Supprimer définitivement la sauvegarde locale ?"))void perform("delete");}}>Supprimer la sauvegarde locale</button>
 {saved!==null&&<small>Archive du {new Date(saved).toLocaleString()}</small>}<p role="status">{busy?"Traitement local…":status}</p>
 <small>Après restauration, capturez un nouveau scan puis utilisez « Assembler le véritable décor ». Limites : 120 000 triangles, 24 textures et 96 Mio par archive. Pas de reconnaissance automatique du lieu, ni de sauvegarde cloud.</small></section>;
}
