import {useEffect,useRef,useState} from "react";
import {mapPoint,mapCoordinates,imageryGrid,markerOffset,satelliteAnchor,satelliteCenter,type Source} from "@/viewer/satelliteMap";
import type {RemotePlayer} from "@/viewer/connect";
export default function SatelliteMap({lat,lon,heading,players,room,onClose,world=false}:{lat:number;lon:number;heading:number;players:RemotePlayer[];room:boolean;onClose:()=>void;world?:boolean}){
 const initial:Source=world||lat<41||lat>52||lon< -6||lon>10?"nasa":"ign";
 const [source,setSource]=useState<Source>(initial),[zoom,setZoom]=useState(world?1:initial==="ign"?17:7),[center,setCenter]=useState(world?{lat:0,lon:0}:{lat,lon}),[follow,setFollow]=useState(!world),[size,setSize]=useState({width:320,height:240}),[revision,setRevision]=useState(0);
 const [loaded,setLoaded]=useState<Record<string,boolean>>({}),[failed,setFailed]=useState<Record<string,boolean>>({});
 const host=useRef<HTMLDivElement>(null),drag=useRef<{x:number;y:number;lat:number;lon:number}|null>(null);const pointers=useRef(new Map<number,{x:number;y:number}>()),pinch=useRef<{distance:number;zoom:number;anchor:{x:number;y:number}}|null>(null);
 useEffect(()=>{const node=host.current;if(!node)return;const obs=new ResizeObserver(()=>setSize({width:node.clientWidth,height:node.clientHeight}));obs.observe(node);return()=>obs.disconnect();},[]);
 useEffect(()=>{if(follow)setCenter({lat,lon});},[lat,lon,follow]);
 const tiles=imageryGrid(center.lat,center.lon,zoom,size.width,size.height,source),good=tiles.filter(t=>loaded[t.key]).length,bad=tiles.filter(t=>failed[t.key]).length;
 const reset=()=>{setLoaded({});setFailed({});setRevision(v=>v+1);};
 const changeSource=(s:Source)=>{setSource(s);setZoom(s==="ign"?17:7);reset();};
 const changeZoom=(d:number)=>{setZoom(v=>Math.max(0,Math.min(source==="ign"?19:8,v+d)));reset();};
 const screenOffset=(node:HTMLDivElement,x:number,y:number)=>{
  const rect=node.getBoundingClientRect();
  return {x:x-rect.left-rect.width/2,y:y-rect.top-rect.height/2};
 };
 const stopPointer=(id:number)=>{
  if(!pointers.current.delete(id))return;
  pinch.current=null;
  const p=pointers.current.size===1?[...pointers.current.values()][0]:null;
  drag.current=p?{...p,lat:center.lat,lon:center.lon}:null;
 };
 const noImagery=tiles.length>0&&good===0&&bad===tiles.length;
 const markers=[{id:"self",nick:"Vous",lat,lon,heading},...(room?players:[])];
 return <section className="niko-satellite-view" role="dialog" aria-label="Carte photographique" data-testid="satellite-view"><header><div><h2>{world?"Carte du monde · multijoueur":"Carte satellite / aérienne"}</h2><small>{source==="ign"?"IGN · photographies aériennes":"NASA · Blue Marble, imagerie satellite historique"} · {room?players.length+1+" joueurs visibles dans le salon":"Hors salon"}</small></div><button type="button" onClick={onClose}>Retour 3D</button></header>
 <div className="niko-satellite-tools"><button aria-pressed={source==="ign"} onClick={()=>changeSource("ign")}>IGN France</button><button aria-pressed={source==="nasa"} onClick={()=>changeSource("nasa")}>NASA Monde</button><button onClick={()=>{setSource("nasa");setZoom(1);setFollow(false);setCenter({lat:0,lon:0});reset();}}>Monde entier</button><button onClick={()=>changeZoom(-1)} disabled={zoom<=0} aria-label="Dézoomer">−</button><button onClick={()=>changeZoom(1)} disabled={zoom>=(source==="ign"?19:8)} aria-label="Zoomer">+</button><button aria-pressed={follow} onClick={()=>{setFollow(true);setCenter({lat,lon});}}>Recentrer</button><button onClick={reset}>Réessayer</button></div>
 <div className="niko-satellite-map" ref={host} onPointerDown={e=>{
  if(pointers.current.size>=2)return;
  pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  e.currentTarget.setPointerCapture(e.pointerId);setFollow(false);
  if(pointers.current.size===2){
   const [a,b]=[...pointers.current.values()];
   const offset=screenOffset(e.currentTarget,(a.x+b.x)/2,(a.y+b.y)/2);
   pinch.current={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),zoom,anchor:satelliteAnchor(center,zoom,offset)};
   drag.current=null;
  }else drag.current={x:e.clientX,y:e.clientY,...center};
 }} onPointerMove={e=>{
  if(!pointers.current.has(e.pointerId))return;
  pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch.current&&pointers.current.size===2){
   const [a,b]=[...pointers.current.values()];
   const z=Math.max(0,Math.min(source==="ign"?19:8,Math.round(pinch.current.zoom+Math.log2(Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))/pinch.current.distance))));
   const offset=screenOffset(e.currentTarget,(a.x+b.x)/2,(a.y+b.y)/2);
   setZoom(z);setCenter(satelliteCenter(pinch.current.anchor,z,offset));return;
  }
  const a=drag.current;if(!a)return;
  const q=mapPoint(a.lat,a.lon,zoom);
  setCenter(mapCoordinates(q.x-(e.clientX-a.x)/256,q.y-(e.clientY-a.y)/256,zoom));
 }} onPointerUp={e=>stopPointer(e.pointerId)} onPointerCancel={e=>stopPointer(e.pointerId)} onLostPointerCapture={e=>stopPointer(e.pointerId)}>
 {noImagery&&<aside className="niko-satellite-unavailable" aria-live="polite">
  <strong>Images indisponibles pour cette zone.</strong>
  <div><button type="button" onPointerDown={e=>e.stopPropagation()} onClick={reset}>Recharger les images</button>
  {source==="ign"&&<button type="button" onPointerDown={e=>e.stopPropagation()} onClick={()=>changeSource("nasa")}>Voir avec NASA Monde</button>}</div>
 </aside>}
 {tiles.map(t=><img key={t.key+"/"+revision} draggable={false} alt="" decoding="async" src={t.url} referrerPolicy="no-referrer" style={{left:"calc(50% + "+t.left+"px)",top:"calc(50% + "+t.top+"px)",visibility:failed[t.key]?"hidden":"visible"}} onLoad={()=>setLoaded(v=>v[t.key]?v:{...Object.fromEntries(Object.entries(v).slice(-200)),[t.key]:true})} onError={()=>setFailed(v=>v[t.key]?v:{...Object.fromEntries(Object.entries(v).slice(-200)),[t.key]:true})}/>)}
 {markers.map(m=>{const d=markerOffset(m.lat,m.lon,center,zoom);return Math.abs(d.x)<size.width/2&&Math.abs(d.y)<size.height/2?<div key={m.id} className={"niko-satellite-marker "+(m.id==="self"?"self":"")} aria-label={m.nick} style={{left:"calc(50% + "+d.x+"px)",top:"calc(50% + "+d.y+"px)"}}><b style={{display:"inline-block",transform:"rotate("+m.heading+"deg)"}}>▲</b><span>{m.nick}</span></div>:null;})}
 <span className="niko-satellite-north">N ↑</span></div>
 <footer><span role="status">{good}/{tiles.length} images chargées{bad?" · "+bad+" indisponibles":""} · zoom {zoom} · {follow?"Suivi joueur":"Carte libre"}</span><small>{source==="ign"?"© IGN — BD ORTHO · couverture selon territoire.":"NASA EOSDIS GIBS / Earth Observatory · maximum z8, pas de détails de rue."} Images historiques, pas en direct. Positions virtuelles du salon uniquement. Les requêtes d'imagerie transmettent la zone au fournisseur.</small></footer></section>;
}
