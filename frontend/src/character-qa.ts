// Standalone visual QA harness. Not an entry point of the production PWA.
import * as THREE from "three";
import {Walker} from "./viewer/Walker";
import {AVATAR_STYLES} from "./viewer/avatarProfile";
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x263346);
scene.add(new THREE.HemisphereLight(0xfff0de,0x40536d,2));
const key=new THREE.DirectionalLight(0xffe6ce,3);key.position.set(-3,4,-4);scene.add(key);
const fill=new THREE.DirectionalLight(0xa6c9ff,1.3);fill.position.set(3,3,2);scene.add(fill);
const camera=new THREE.PerspectiveCamera(42,innerWidth/innerHeight,.1,30);camera.position.set(0,1.0,-3.6);camera.lookAt(0,.9,0);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.MeshStandardMaterial({color:0x566173,roughness:.8}));floor.rotation.x=-Math.PI/2;scene.add(floor);
const walker=new Walker();scene.add(walker.group);walker.group.visible=true;
const render=(speed=0)=>{for(let i=0;i<60;i++)walker.update(0,0,0,0,0,-speed,1/60);renderer.render(scene,camera);const gl=renderer.getContext();const rgba=new Uint8Array(4);gl.readPixels(Math.floor(innerWidth/2),Math.floor(innerHeight/2),1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,pixel:[...rgba],rig:walker.hasRig,glError:gl.getError()};};
Object.assign(window,{characterQA:{render,style:(name:string)=>{walker.clearRig();walker.setProfile(AVATAR_STYLES[name]);return render();},rig:async()=>{const r=await fetch("/avatars/casual-walker.glb");if(!r.ok)throw Error("Missing GLB");if(!await walker.importRig(await r.arrayBuffer(),innerWidth<600,renderer))throw Error("Import cancelled");return render(1.5);},invalidMotion:()=>{walker.update(0,0,0,NaN,NaN,Infinity,.016);return walker.group.quaternion.toArray().every(Number.isFinite);},clear:()=>{walker.clearRig();return render();}}});render();

import {GarageStage} from "./viewer/GarageStage";
import {DEFAULT_GARAGE,type GarageProfile} from "./viewer/garageProfile";
const garage=new GarageStage(DEFAULT_GARAGE);
Object.assign(window,{vehicleQA:(chassis:GarageProfile["chassis"],angle=0)=>{garage.setProfile({...DEFAULT_GARAGE,chassis,color:"#315e8a"});garage.rotate(angle);garage.render(renderer,innerWidth/innerHeight,null);garage.rotate(-angle);return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,error:renderer.getContext().getError()};}});

import {makeNightRenderQA} from "./viewer/nightRenderQA";
Object.assign(window,{nightQA:makeNightRenderQA(renderer)});
