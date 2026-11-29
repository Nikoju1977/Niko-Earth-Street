import {useEffect,useRef,useState} from "react";
import type {V3} from "@/viewer/meshStitch";
type View="top"|"front"|"side";
export default function ScanPointPicker({points,selected,onPick,label}:{points:V3[];selected:V3[];onPick:(p:V3)=>void;label:string}){
 const canvas=useRef<HTMLCanvasElement>(null),[view,setView]=useState<View>("top"),[depth,setDepth]=useState(50),[picked,setPicked]=useState<V3|null>(null);
 const axes:Record<View,[number,number,number]>={top:[0,2,1],front:[0,1,2],side:[2,1,0]};
 const [a,b,c]=axes[view],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const p of points)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}
 const scale=Math.min(300/Math.max(.1,hi[a]-lo[a]),190/Math.max(.1,hi[b]-lo[b])),cx=(lo[a]+hi[a])/2,cy=(lo[b]+hi[b])/2;
 const xy=(p:V3):[number,number]=>[170+(p[a]-cx)*scale,110+(p[b]-cy)*scale*(view==="top"?1:-1)];
 const target=lo[c]+(hi[c]-lo[c])*depth/100;
 const band=Math.max(.08,(hi[c]-lo[c])*.075);
 const visible=points.filter(p=>Math.abs(p[c]-target)<=band);
 useEffect(()=>{const g=canvas.current?.getContext("2d");if(!g)return;g.fillStyle="#101820";g.fillRect(0,0,340,220);g.fillStyle="#50636b";for(const p of points){const [x,y]=xy(p);g.fillRect(x,y,1,1);}g.fillStyle="#71d5c6";for(const p of visible){const [x,y]=xy(p);g.fillRect(x-1,y-1,2,2);}for(const [i,p] of selected.entries()){const [x,y]=xy(p);g.fillStyle="#ffbf55";g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fill();g.fillText(String(i+1),x+6,y-5);}if(picked){const [x,y]=xy(picked);g.strokeStyle="#fff";g.beginPath();g.arc(x,y,6,0,Math.PI*2);g.stroke();}},[points,selected,view,depth,picked]);
 function choose(e:React.PointerEvent<HTMLCanvasElement>){const rect=e.currentTarget.getBoundingClientRect(),x=(e.clientX-rect.left)*340/rect.width,y=(e.clientY-rect.top)*220/rect.height;let best:V3|null=null,d=15;for(const p of visible){const [u,v]=xy(p),r=Math.hypot(u-x,v-y);if(r<d){best=p;d=r;}}setPicked(best);}
 return <div className="space-y-2"><strong>{label}</strong><label>Projection<select value={view} onChange={e=>{setView(e.target.value as View);setPicked(null);}}><option value="top">Dessus (X/Z)</option><option value="front">Face (X/Y)</option><option value="side">Côté (Z/Y)</option></select></label><label>Tranche de profondeur ({["X","Y","Z"][c]})<input type="range" min="0" max="100" value={depth} onChange={e=>{setDepth(Number(e.target.value));setPicked(null);}}/></label><canvas ref={canvas} width={340} height={220} style={{width:"100%",maxWidth:340,touchAction:"none"}} onPointerDown={choose} aria-label={label+" : points mesurés"}/><small>{visible.length} points dans la tranche · touchez un point vert. Les points gris sont hors tranche.</small><p>{picked?picked.map(v=>v.toFixed(3)).join(" / ")+" m":"Aucun point sélectionné"}</p><button type="button" disabled={!picked} onClick={()=>{if(picked){onPick(picked);setPicked(null);}}}>Retenir ce point</button></div>;
}
