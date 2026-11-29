// Dev-only fixture. Real StadiumPanel and Three.js VideoTexture, without geographical or multiplayer services.
import {createRoot} from "react-dom/client";
import {useEffect,useRef} from "react";
import * as THREE from "three";
import StadiumPanel from "./components/hud/StadiumPanel";
import type {Engine} from "./viewer/Engine";
import "./index.css";
import "./components/hud/RavePanel.css";
function Fixture(){
 const rendererHost=useRef<HTMLDivElement>(null);
 const media=useRef<{texture:THREE.VideoTexture|null;material:THREE.MeshBasicMaterial|null}>({texture:null,material:null});
 const engine=useRef({
   setPsyPreset:()=>{},setPsyIntensity:()=>{},
   stadiumScreenCorners:()=>[{x:20,y:90},{x:340,y:90},{x:340,y:270},{x:20,y:270}],
   setStadiumVideo:(v:HTMLVideoElement|null)=>{
     if(!media.current.material)return false;
     media.current.texture?.dispose();
     media.current.texture=v?new THREE.VideoTexture(v):null;
     media.current.material.map=media.current.texture;
     media.current.material.needsUpdate=true;
     return true;
   }
 } as unknown as Engine);
 useEffect(()=>{
   const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setSize(320,180);
   const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);camera.position.z=2;
   const material=new THREE.MeshBasicMaterial({color:0xffffff}),geometry=new THREE.PlaneGeometry(2,2);
   media.current.material=material;scene.add(new THREE.Mesh(geometry,material));rendererHost.current?.append(renderer.domElement);
   let raf=0;const draw=()=>{renderer.render(scene,camera);raf=requestAnimationFrame(draw);};draw();
   Object.assign(window,{raveMediaQA:()=>({hasTexture:!!material.map,glError:renderer.getContext().getError(),draws:renderer.info.render.calls})});
   return()=>{cancelAnimationFrame(raf);media.current.texture?.dispose();media.current.material=null;material.dispose();geometry.dispose();renderer.dispose();renderer.domElement.remove();};
 },[]);
 return <div data-testid="france-3d-explorer-container" style={{minHeight:"100vh",background:"#10121a",color:"white"}}>
   <div ref={rendererHost} style={{width:320,height:180}}/>
   <StadiumPanel engine={engine} stadium={true} session={null} messages={[]} people={[]}/>
   <div id="niko-media-tray" className="niko-media-tray"/>
 </div>;
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
