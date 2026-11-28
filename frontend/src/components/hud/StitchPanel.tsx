import {useState} from "react";
import type {Engine} from "@/viewer/Engine";
import {alignLandmarks,type V3} from "@/viewer/meshStitch";
export default function StitchPanel({engine,onPreview}:{engine:{current:Engine|null};onPreview:()=>void}){
 const [pairs,setPairs]=useState(""),[status,setStatus]=useState("Premier maillage requis."),[consent,setConsent]=useState(false);
 function assemble(){try{
  if(!consent||!engine.current)return;
  const raw=JSON.parse(pairs);
  if(!Array.isArray(raw))throw Error("Liste de correspondances requise");
  const {pose,error}=alignLandmarks(raw as {scan:V3;world:V3}[]);
  const r=engine.current.appendMeasuredScan(pose);
  setStatus(r.added+" triangles ajoutés · "+r.removed+" faces redondantes découpées ou supprimées · "+r.total+" triangles au total · résidu repères "+(error*100).toFixed(1)+" cm · "+(r.registration.refined?"Affinage géométrique : "+r.registration.matches+" points, résidu "+((r.registration.error??0)*100).toFixed(1)+" cm":"Affinage non concluant : repères conservés"));
  setPairs("");onPreview();
 }catch(e){setStatus(e instanceof Error?e.message:"Assemblage impossible");}}
 return <section className="reality-section" data-testid="mesh-stitch"><h3>Assembler le véritable décor</h3><p>Placez le premier maillage dans le monde, puis ouvrez le scan suivant. Identifiez au moins trois points physiques communs non alignés, dans les deux référentiels métriques.</p>
 <label><input type="checkbox" checked={consent} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked)setPairs("");}}/> Je suis autorisé à assembler ces relevés privés.</label>
 <label>Repères communs (JSON, mètres)<textarea rows={5} value={pairs} disabled={!consent} onChange={e=>setPairs(e.target.value)} placeholder={'[{"scan":[0,0,0],"world":[1,0,0]}, {"scan":[2,0,0],"world":[3,0,0]}, {"scan":[0,0,2],"world":[1,0,2]}]'}/></label>
 <small>Exemple de format uniquement. world = coordonnées du premier maillage, pas latitude/longitude. scan = coordonnées du nouveau maillage. Conserver un axe vertical commun. Les surfaces proches déjà mesurées gardent la priorité ; les parties nouvelles comblent les lacunes. Aucun triangle inventé.</small>
 <button type="button" disabled={!consent||!pairs.trim()} onClick={assemble}>Raccorder sans superposition</button><p role="status">{status}</p>
 <small>Assemblage local de 120 000 triangles maximum. Recalage rigide en translation et rotation horizontale ; les erreurs de suivi, les surfaces non coplanaires et les doublons avec la carte publique ne sont pas automatiquement résolus.</small></section>;
}
