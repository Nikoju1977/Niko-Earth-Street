// Dev-only browser fixture using the production notification component.
import {createRoot} from "react-dom/client";
import {useState} from "react";
import {toast} from "sonner";
import {Toaster,notifyEngineError} from "./components/ui/sonner";
import "./index.css";
function Fixture(){
 const [count,setCount]=useState(0),[actions,setActions]=useState(0);
 return <><button style={{position:"fixed",inset:0,width:"100%",height:"100%",background:"#123"}} onClick={()=>setCount(x=>x+1)} data-testid="underlay">Control {count}</button><button style={{position:"fixed",top:0,left:0,zIndex:1}} onClick={()=>notifyEngineError("Passive QA")}>Show passive</button><button style={{position:"fixed",top:0,right:0,zIndex:1}} onClick={()=>toast("Action QA",{id:"action",duration:10000,action:{label:"Confirm",onClick:()=>setActions(x=>x+1)}})}>Show action</button><output data-testid="actions">{actions}</output><Toaster richColors/></>;
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
