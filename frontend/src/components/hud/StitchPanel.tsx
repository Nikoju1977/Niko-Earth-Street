import {useEffect,useRef,useState} from "react";
import type {Engine} from "@/viewer/Engine";
import {alignLandmarks,type V3,type Pose} from "@/viewer/meshStitch";
import type {suggestRegistration} from "@/viewer/autoRegistration";
import ScanPointPicker from "./ScanPointPicker";
type Pair={scan:V3;world:V3};
export default function StitchPanel({engine,onPreview}:{engine:{current:Engine|null};onPreview:()=>void}){
 const [pairs,setPairs]=useState<Pair[]>([]),[status,setStatus]=useState("Premier maillage requis."),[consent,setConsent]=useState(false);
 const [data,setData]=useState<ReturnType<Engine["getStitchPoints"]>>(null),[scan,setScan]=useState<V3|null>(null),[world,setWorld]=useState<V3|null>(null),[preview,setPreview]=useState<{pose:Pose;error:number;overlap?:number;matches?:number}|null>(null);
 const [yaw,setYaw]=useState(0),[searching,setSearching]=useState(false);
 const job=useRef<Worker|null>(null),timer=useRef<number|null>(null);
 function stopSearch(){job.current?.terminate();job.current=null;if(timer.current!==null){window.clearTimeout(timer.current);timer.current=null;}setSearching(false);}
 useEffect(()=>()=>{job.current?.terminate();if(timer.current!==null)window.clearTimeout(timer.current);},[]);
 function reset(){stopSearch();setPairs([]);setScan(null);setWorld(null);setPreview(null);}
 function load(){reset();const d=engine.current?.getStitchPoints()??null;setData(d);setStatus(d?.world.length&&d.scan.length?"Sélectionnez les mêmes points physiques dans les deux vues.":"Placez un premier maillage, puis ouvrez le relevé suivant.");}
 function add(){if(!scan||!world||pairs.length>=12)return;setPairs(p=>[...p,{scan,world}]);setScan(null);setWorld(null);setPreview(null);}
 function check(){try{const result=alignLandmarks(pairs);setPreview(result);setStatus("Résidu maximal des repères : "+(result.error*100).toFixed(1)+" cm. Contrôlez les correspondances avant de confirmer.");}catch(e){setPreview(null);setStatus(e instanceof Error?e.message:"Repères invalides");}}
 function suggest(){if(!data||!scan||!world||searching||!consent)return;setSearching(true);setPreview(null);setStatus("Recherche locale du raccord…");
 try{const worker=new Worker(new URL("../../viewer/registration.worker.ts",import.meta.url),{type:"module"});job.current=worker;
 worker.onmessage=(e:MessageEvent<{ok:boolean;result?:ReturnType<typeof suggestRegistration>;error?:string}>)=>{if(job.current!==worker)return;stopSearch();if(engine.current?.getStitchPoints()?.revision!==data.revision){setStatus("Le relevé a changé : rechargez les maillages.");return;}if(!e.data.ok||!e.data.result){setStatus(e.data.error??"Recherche impossible");return;}setPreview(e.data.result);setStatus("Raccord proposé : vérifiez la correspondance avant validation. Le recouvrement ne prouve pas l’identité du lieu.");};
 worker.onerror=()=>{if(job.current===worker){stopSearch();setStatus("Recherche indisponible : utilisez les repères manuels.");}};
 timer.current=window.setTimeout(()=>{if(job.current===worker){stopSearch();setStatus("Recherche trop longue : utilisez les repères manuels.");}},15000);
 worker.postMessage({world:data.world,scan:data.scan,seed:{scan,world,yaw:yaw*Math.PI/180}});
 }catch(e){stopSearch();setStatus(e instanceof Error?e.message:"Recherche impossible");}}

 function assemble(){try{
  if(!consent||!engine.current||!preview||!data)return;
  const r=engine.current.appendMeasuredScan(preview.pose,data.revision);
  setStatus(r.added+" triangles ajoutés · "+r.removed+" faces redondantes découpées ou supprimées · "+r.total+" triangles au total · "+(r.registration.refined?"Affinage géométrique : "+r.registration.matches+" points, résidu "+((r.registration.error??0)*100).toFixed(1)+" cm":"Affinage non concluant : repères conservés"));
  reset();setData(null);onPreview();
 }catch(e){setStatus(e instanceof Error?e.message:"Assemblage impossible");}}
 return <section className="reality-section" data-testid="mesh-stitch"><h3>Assembler le véritable décor</h3><p>Placez le premier maillage dans le monde, puis ouvrez le scan suivant. Sélectionnez 3 à 12 points communs, bien espacés et non alignés, sur des objets immobiles.</p>
 <label><input type="checkbox" checked={consent} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked){reset();setData(null);}}}/> Je suis autorisé à assembler ces relevés privés.</label>
 <button type="button" disabled={!consent||searching} onClick={load}>Charger les deux maillages</button>
 {consent&&data&&data.world.length>0&&data.scan.length>0&&<>
 <ScanPointPicker label="Décor existant" points={data.world} selected={pairs.map(p=>p.world)} onPick={p=>{stopSearch();setWorld(p);setPreview(null);}}/>
 <ScanPointPicker label="Nouveau scan" points={data.scan} selected={pairs.map(p=>p.scan)} onPick={p=>{stopSearch();setScan(p);setPreview(null);}}/>
 <p>Décor : {world?world.map(v=>v.toFixed(3)).join(" / "):"—"} · scan : {scan?scan.map(v=>v.toFixed(3)).join(" / "):"—"}</p>
 <label>Orientation approximative du nouveau scan (°)<input type="number" min="-180" max="180" step="5" value={yaw} disabled={searching} onChange={e=>{setYaw(Math.max(-180,Math.min(180,Number(e.target.value)||0)));setPreview(null);}}/></label><button type="button" disabled={!scan||!world||searching} onClick={suggest}>{searching?"Recherche en cours…":"Proposer le raccord à partir d’un repère"}</button>{searching&&<button type="button" onClick={()=>{stopSearch();setStatus("Recherche annulée");}}>Annuler la recherche</button>}<small>Recherche locale ±15° autour de l’orientation saisie ; utilisez des points physiques communs. Les scènes uniformes ou ambiguës sont refusées.</small>
 <button type="button" disabled={!scan||!world||pairs.length>=12||searching} onClick={add}>Associer les deux points ({pairs.length}/12)</button>
 {pairs.map((p,i)=><div key={i}><small>#{i+1} {p.world.map(v=>v.toFixed(2)).join(", ")} ↔ {p.scan.map(v=>v.toFixed(2)).join(", ")}</small><button type="button" onClick={()=>{stopSearch();setPairs(v=>v.filter((_,k)=>k!==i));setPreview(null);}}>Retirer</button></div>)}
 <button type="button" onClick={reset}>Effacer les repères</button><button type="button" disabled={pairs.length<3||searching} onClick={check}>Vérifier le recalage</button>
 {preview&&<p>Translation : {[preview.pose.x,preview.pose.y,preview.pose.z].map(v=>v.toFixed(2)).join(" / ")} m · rotation {(preview.pose.yaw*180/Math.PI).toFixed(1)}° · résidu {(preview.error*100).toFixed(1)} cm.{preview.overlap!==undefined&&<> Recouvrement estimé {Math.round(preview.overlap*100)} % · {preview.matches} correspondances échantillonnées.</>}</p>}
 <button type="button" disabled={!preview||searching} onClick={assemble}>Confirmer le raccord sans superposition</button></>}
 <p role="status">{status}</p>
 <small>Assemblage local de 120 000 triangles maximum. Recalage rigide en translation et rotation horizontale ; les erreurs de suivi, les surfaces non coplanaires et les doublons avec la carte publique ne sont pas automatiquement résolus. Aucun triangle inventé. Un échantillon de points réellement mesurés est affiché pour choisir les repères.</small></section>;
}
