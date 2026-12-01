import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ChevronsUp, ChevronsDown } from "lucide-react";
import type { Mode } from "@/viewer/Engine";
export default function TouchPad({onKey,onAnalog,mode,flight,interior=false}:{onKey:(c:string,d:boolean)=>void;onAnalog:(x:number,y:number)=>void;mode:Mode;flight?:string;interior?:boolean}){
 const latest=useRef({onKey,onAnalog});latest.current={onKey,onAnalog};
 const pointer=useRef<number|null>(null), held=useRef(new Map<number,string>());
 const [knob,setKnob]=useState({x:0,y:0}),[pressed,setPressed]=useState<string[]>([]);
 const clear=()=>{pointer.current=null;latest.current.onAnalog(0,0);setKnob({x:0,y:0});for(const c of new Set(held.current.values()))latest.current.onKey(c,false);held.current.clear();setPressed([]);};
 useEffect(()=>{const hidden=()=>{if(document.hidden)clear();};window.addEventListener("blur",clear);document.addEventListener("visibilitychange",hidden);clear();return()=>{window.removeEventListener("blur",clear);document.removeEventListener("visibilitychange",hidden);clear();};},[mode,flight,interior]);
 const move=(e:PointerEvent<HTMLDivElement>)=>{if(pointer.current!==e.pointerId)return;const b=e.currentTarget.getBoundingClientRect(),r=b.width*.34;let x=(e.clientX-b.left-b.width/2)/r,y=(e.clientY-b.top-b.height/2)/r;const n=Math.max(1,Math.hypot(x,y));x/=n;y/=n;setKnob({x,y});latest.current.onAnalog(x,-y);};
 const release=(e:PointerEvent<HTMLDivElement>)=>{if(pointer.current!==e.pointerId)return;pointer.current=null;setKnob({x:0,y:0});latest.current.onAnalog(0,0);};
 const releaseKey=(id:number)=>{const c=held.current.get(id);if(!c)return;held.current.delete(id);if(![...held.current.values()].includes(c))latest.current.onKey(c,false);setPressed([...new Set(held.current.values())]);};
 const key=(c:string,label:string,id:string,child:React.ReactNode)=><button type="button" data-testid={`touch-${id}`} aria-label={label} aria-pressed={pressed.includes(c)} onPointerDown={e=>{e.preventDefault();if(held.current.has(e.pointerId))return;const active=[...held.current.values()].includes(c);held.current.set(e.pointerId,c);try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}if(!active)latest.current.onKey(c,true);setPressed([...new Set(held.current.values())]);}} onPointerUp={e=>releaseKey(e.pointerId)} onPointerCancel={e=>releaseKey(e.pointerId)} onLostPointerCapture={e=>releaseKey(e.pointerId)} onPointerLeave={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))releaseKey(e.pointerId);}} className="world-move-key pointer-events-auto">{child}</button>;
 return <div className="world-touch pointer-events-none hidden [@media(pointer:coarse)]:flex" data-testid="touch-pad" data-control-mode={mode} data-airborne={mode==="fly"||(mode==="car"&&!!flight&&flight!=="jump")}>
  <div className="world-stick pointer-events-auto" aria-label="Joystick déplacement" data-testid="analog-stick" onPointerDown={e=>{e.preventDefault();if(pointer.current!==null)return;pointer.current=e.pointerId;try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}move(e);}} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onPointerLeave={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))release(e);}}>
   <span className="world-stick-ring"/><span className="world-stick-knob" style={{left:`${50+knob.x*34}%`,top:`${50+knob.y*34}%`}}/>
  </div>
  <div className="world-touch-keys">{key("ShiftLeft",mode==="walk"?"Courir":"Accélérer","sprint",mode==="walk"?"COURIR":"BOOST")}{mode==="walk"&&!interior&&key("Space","Sauter","jump","SAUT")}{mode==="car"&&!flight&&key("Space","Freiner","brake","FREIN")}{mode==="car"&&key("KeyF",flight?"Atterrir":"Décoller","flight",flight?"SOL":"VOL")}{(mode==="fly"||(mode==="car"&&flight&&flight!=="jump"))&&<>{key("Space","Monter","up",<ChevronsUp className="size-5"/>)}{key("KeyC","Descendre","down",<ChevronsDown className="size-5"/>)}</>}</div>
 </div>;
}
