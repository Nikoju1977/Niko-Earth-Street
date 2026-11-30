import {useEffect,useRef,useState} from "react";
import {toast} from "sonner";
import type {Engine} from "@/viewer/Engine";
import {CHASSIS,GARAGE_CATALOG,DEFAULT_GARAGE,normalizeGarage,saveGarage,type GarageProfile} from "@/viewer/garageProfile";
import "./GaragePanel.css";
const variants=CHASSIS.map(id=>({id,...GARAGE_CATALOG[id]}));
const finishes=[["gloss","Brillant"],["satin","Satiné"],["matte","Mat"]] as const;
const rims=[["chrome","Chrome"],["graphite","Graphite"],["bronze","Bronze"]] as const;
const colors=["#09090b","#991616","#17365d","#c0c5cc","#e5b021","#f3f3f3"];
export default function GaragePanel({engine,profile,onApply,onClose,onDrive}:{engine:Engine;profile:GarageProfile;onApply:(p:GarageProfile)=>void;onClose:()=>void;onDrive:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [draft,setDraft]=useState(profile),[message,setMessage]=useState(""),[condition,setCondition]=useState(()=>engine.getVehicleCondition());
 useEffect(()=>{const d=dialog.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close();};},[]);
 function update(next:GarageProfile){const p=normalizeGarage(next);setDraft(p);engine.setGarageProfile(p);setMessage("");}
 function commit(drive:boolean){const saved=saveGarage(draft);onApply(draft);if(!saved)toast.warning("Stockage indisponible : réglage appliqué pour cette session.");if(drive)onDrive();else onClose();}
 return <dialog ref={dialog} className="niko-garage" aria-labelledby="niko-garage-title" data-testid="garage-panel" onCancel={e=>{e.preventDefault();onClose();}}>
  <header><div><small>STUDIO NIKO · DESIGN AUTOMOBILE</small><h2 id="niko-garage-title">Garage 3D</h2></div><button type="button" onClick={onClose} aria-label="Fermer le garage">×</button></header>
  <div className="ng-controls">
   <fieldset data-testid="garage-repair"><legend>Atelier mécanique</legend><p>État général : <strong>{condition.health} %</strong></p><meter min={0} max={100} value={condition.health}/><small>Moteur : {condition.engine}% de dégâts · avant : {condition.front}% · arrière : {condition.rear}%</small><button type="button" disabled={!condition.engine&&!condition.front&&!condition.rear} onClick={()=>{if(engine.repairCar()){setCondition(engine.getVehicleCondition());setMessage("Réparation complète : moteur, carrosserie et phares restaurés.");}else setMessage("Réparation indisponible : immobilisez la voiture.");}}>Réparer la voiture</button><small>Réparation gratuite et immédiate, indépendante des réglages de peinture.</small></fieldset>
   <fieldset><legend>Silhouette</legend><div className="ng-models">{variants.map(({id,label,description,outline})=><button type="button" key={id} aria-label={label} aria-pressed={draft.chassis===id} onClick={()=>update({...draft,chassis:id})}><svg aria-hidden="true" viewBox="0 0 100 48"><path d={outline} fill="currentColor"/><circle cx="23" cy="33" r="9" fill="#121720" stroke="#a8bacb"/><circle cx="77" cy="33" r="9" fill="#121720" stroke="#a8bacb"/></svg><strong>{label}</strong><small>{description}</small></button>)}</div></fieldset>
   <fieldset><legend>Peinture</legend><div className="ng-options">{colors.map(color=><button type="button" key={color} className="ng-swatch" style={{backgroundColor:color}} aria-label={"Peinture "+color} aria-pressed={draft.color===color} onClick={()=>update({...draft,color})}/>)}<input type="color" aria-label="Couleur personnalisée" value={draft.color} onChange={e=>update({...draft,color:e.target.value})}/></div></fieldset>
   <fieldset><legend>Finition</legend><div className="ng-options">{finishes.map(([id,label])=><button type="button" key={id} aria-pressed={draft.finish===id} onClick={()=>update({...draft,finish:id})}>{label}</button>)}</div></fieldset>
   <fieldset><legend>Jantes</legend><div className="ng-options">{rims.map(([id,label])=><button type="button" key={id} aria-pressed={draft.rims===id} onClick={()=>update({...draft,rims:id})}>{label}</button>)}</div></fieldset>
  </div>
  <div className="ng-footer"><button type="button" onClick={()=>engine.rotateGarage(-.45)} aria-label="Tourner à gauche">↶</button><button type="button" onClick={()=>engine.rotateGarage(.45)} aria-label="Tourner à droite">↷</button><button type="button" onClick={()=>update({...DEFAULT_GARAGE})}>Réinitialiser</button><button type="button" onClick={()=>commit(false)}>Enregistrer</button><button type="button" className="ng-primary" onClick={()=>commit(true)}>Conduire</button></div>
  <p role="status">{message||"Huit carrosseries procédurales distinctes · même physique de conduite. Fermer sans enregistrer annule les modifications."}</p>
 </dialog>;
}
