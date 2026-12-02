import {useEffect,useRef,useState} from "react";
import {fetchEarthquakes,type EarthquakeSnapshot} from "@/viewer/earthLive";
export default function EarthLivePanel({onGo}:{onGo:(lat:number,lon:number,label:string)=>void}){
 const [snapshot,setSnapshot]=useState<EarthquakeSnapshot|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 async function refresh(){
  pending.current?.abort();
  const controller=new AbortController();pending.current=controller;
  const timer=setTimeout(()=>controller.abort(),12000);
  setLoading(true);setError("");setSnapshot(null);
  try{
   const next=await fetchEarthquakes(controller.signal);
   if(pending.current===controller&&!controller.signal.aborted)setSnapshot(next);
  }catch{if(pending.current===controller)setError("Flux indisponible. Réessayez plus tard.");}
  finally{clearTimeout(timer);if(pending.current===controller){pending.current=null;setLoading(false);}}
 }
 return <section className="w-full min-w-0 space-y-2" aria-label="Terre vivante" data-testid="earth-live-panel">
  <h4 className="text-sm font-semibold">Terre vivante · USGS</h4>
  <p className="text-xs">Séismes M2,5+ des dernières 24 h. Données révisables, pas une alerte de sécurité.</p>
  <button type="button" onClick={()=>void refresh()} disabled={loading} data-testid="earth-live-refresh">{loading?"Chargement…":"Actualiser les séismes réels"}</button>
  <p role="status" className="text-xs">{error||(snapshot?`Flux généré le ${new Date(snapshot.generated).toLocaleString("fr-FR")} · ${snapshot.events.length} événements affichés`:"Aucune requête avant actualisation.")}</p>
  {snapshot&&<div className="max-h-48 overflow-y-auto space-y-1">
   {snapshot.events.map(e=><button type="button" key={e.id} className="w-full min-w-0 whitespace-normal text-left" onClick={()=>onGo(e.lat,e.lon,e.place)}>
    M {e.mag.toFixed(1)} · {e.place} · {e.depth.toFixed(1)} km de profondeur
   </button>)}
  </div>}
  <a className="text-xs underline" href="https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php" target="_blank" rel="noopener noreferrer">Source : USGS Earthquake Hazards Program</a>
 </section>;
}
