import {useState,useRef} from "react";
import type {Engine} from "@/viewer/Engine";
export default function SplatPanel({engine}:{engine:{current:Engine|null}}){
 const [consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[axis,setAxis]=useState<"y"|"z">("y"),[size,setSize]=useState("2"),[status,setStatus]=useState("Aucun objet");
 const file=useRef<File|null>(null);
 async function place(){
  const e=engine.current,f=file.current;if(!e||!f||!consent||busy)return;
  setBusy(true);setStatus("Import de l’objet 3D…");
  try{const count=await e.importLocalSplat(f,Number(size),axis);setStatus(count.toLocaleString("fr-FR")+" gaussiennes importées · placement visuel approximatif");}
  catch(err){setStatus(err instanceof Error?err.message:"Import impossible");}
  finally{setBusy(false);}
 }
 return <section className="reality-section" data-testid="local-splat-panel"><h3>Objets photoréalistes · Gaussian Splatting (expérimental)</h3>
 <small>Exportez un fichier .splat non compressé depuis SuperSplat (import PLY IDOL possible dans cet outil). Le jeu place l’objet à environ cinq mètres devant vous, sur le terrain, sans envoi du fichier. Un seul objet actif, sans collisions propres ni sauvegarde permanente. La taille est ajustée manuellement, pas mesurée.</small>
 <a href="https://superspl.at/editor" target="_blank" rel="noopener noreferrer">Ouvrir SuperSplat</a>
 <label><input type="checkbox" checked={consent} disabled={busy} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked){file.current=null;engine.current?.clearLocalSplat();setStatus("Objet effacé");}}}/> J’ai les droits d’utilisation de cet objet.</label>
 <label>Fichier .splat<input aria-label="Importer un objet Gaussian Splat" type="file" accept=".splat" disabled={!consent||busy} onChange={e=>{file.current=e.target.files?.[0]??null;setStatus(file.current?file.current.name:"Aucun objet");e.target.value="";}}/></label>
 <div className="reality-dims"><label>Axe vertical<select disabled={busy} value={axis} onChange={e=>setAxis(e.target.value as "y"|"z")}><option value="y">Y vers le haut</option><option value="z">Z vers le haut</option></select></label><label>Plus grande dimension (m)<input type="number" min=".1" max="20" step=".1" disabled={busy} value={size} onChange={e=>setSize(e.target.value)}/></label></div>
 <button type="button" disabled={!consent||busy||!file.current} onClick={()=>void place()}>Placer dans la rue</button><button type="button" onClick={()=>{engine.current?.clearLocalSplat();file.current=null;setStatus("Objet effacé");}} disabled={busy}>Effacer l’objet</button>
 <p role="status">{status}</p><small>80 000 gaussiennes maximum sur mobile, 250 000 sur ordinateur. Rendu expérimental : la qualité dépend du fichier et de l’appareil.</small></section>;
}
