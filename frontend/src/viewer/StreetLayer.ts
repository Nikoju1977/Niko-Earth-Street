import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { lonLatToWorld, type Origin } from './geo';
const MAX=40*1024*1024;
export class StreetLayer {
  private enabled=false;
  private ctrl:AbortController|null=null;
  private model:THREE.Group|null=null;
  private origin:Origin|null=null;
  private retry=0;
  private status='Désactivé';
  private scene:THREE.Scene;
  constructor(scene:THREE.Scene){this.scene=scene;}
  getStatus(){return this.status;}
  setEnabled(v:boolean){this.enabled=v;this.clear();this.retry=0;this.status=v?'Recherche du modèle':'Désactivé';}
  dispose(){this.setEnabled(false);}
  private release(o:THREE.Object3D){
    const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>(),ts=new Set<THREE.Texture>();
    o.traverse(x=>{if(x instanceof THREE.Mesh){gs.add(x.geometry);for(const m of Array.isArray(x.material)?x.material:[x.material]){ms.add(m);for(const v of Object.values(m))if(v instanceof THREE.Texture)ts.add(v);}}});
    gs.forEach(g=>g.dispose());ts.forEach(t=>{(t.image as ImageBitmap|undefined)?.close?.();t.dispose();});ms.forEach(m=>m.dispose());
  }
  private clear(){this.ctrl?.abort();this.ctrl=null;if(this.model){this.scene.remove(this.model);this.release(this.model);this.model=null;}}
  update(o:Origin,x:number,z:number){
    if(!this.enabled)return;
    if(this.origin!==o){this.clear();this.origin=o;this.retry=0;}
    // Pilot area only; never load the village model when exploring another continent.
    const pilot=lonLatToWorld(o,47.559508,-1.401836);
    if(Math.hypot(x-pilot.x,z-pilot.z)>3000){this.clear();this.status='Hors zone pilote';return;}
    if(this.model||this.ctrl||performance.now()<this.retry)return;
    const ctrl=new AbortController();this.ctrl=ctrl;const timer=setTimeout(()=>ctrl.abort(),30000);
    this.status='Chargement du modèle de rue';
    const stale=()=>this.ctrl!==ctrl||ctrl.signal.aborted||!this.enabled;
    void(async()=>{
      const res=await fetch(`${import.meta.env.BASE_URL}street/street.json`,{signal:ctrl.signal});if(!res.ok)throw Error('Manifeste absent');const m=await res.json();
      if(m.version!==1||m.kind!=='street-photogrammetry'||m.status!=='calibrated-preview'||m.model!=='street.glb'||!Number.isFinite(m.lat)||!Number.isFinite(m.lon)||Math.abs(m.lat-47.559508)>.03||Math.abs(m.lon+1.401836)>.05||typeof m.source!=='string'||!m.source.trim()||typeof m.datum!=='string'||!m.datum.trim()||!Number.isInteger(m.checkCount)||m.checkCount<3||!Number.isFinite(m.checkMaxM)||m.checkMaxM<0||m.checkMaxM>2||!Number.isFinite(m.fitMaxM)||m.fitMaxM<0||m.fitMaxM>2||!Number.isInteger(m.triangles)||m.triangles<=0||m.triangles>2000000||!/^[a-f0-9]{64}$/.test(m.sha256))throw Error('Manifeste invalide');
      if(window.matchMedia('(pointer:coarse)').matches&&m.triangles>250000)throw Error('Modèle trop dense pour mobile');
      const r=await fetch(`${import.meta.env.BASE_URL}street/street.glb`,{signal:ctrl.signal});if(!r.ok||!r.body)throw Error('GLB absent');
      const reader=r.body.getReader(), chunks:Uint8Array[]=[];let total=0;
      try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX){await reader.cancel();throw Error('GLB trop lourd');}chunks.push(value);}}finally{reader.releaseLock();}
      const bytes=new Uint8Array(total);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}
      const digest=await crypto.subtle.digest('SHA-256',bytes);if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==m.sha256)throw Error('Intégrité GLB');
      if(stale())return;
      const {scene:model}=await new GLTFLoader().parseAsync(bytes.buffer,'');if(stale()){this.release(model);return;}
      const box=new THREE.Box3().setFromObject(model);if(box.isEmpty()||![box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z].every(Number.isFinite)||Math.max(Math.abs(box.min.x),Math.abs(box.max.x),Math.abs(box.min.z),Math.abs(box.max.z))>2000){this.release(model);throw Error('Emprise invalide');}
      const pos=lonLatToWorld(o,m.lat,m.lon), k=Math.cos(o.lat*Math.PI/180)/Math.cos(m.lat*Math.PI/180);
      model.position.set(pos.x,0,pos.z);model.scale.set(k,1,k);this.scene.add(model);this.model=model;
      this.status=`Aperçu ${m.source} · contrôle ${m.checkMaxM.toFixed(2)} m · collisions RAUS`;
    })().catch(()=>{if(this.ctrl===ctrl)this.status='Modèle de rue indisponible — RAUS conservé';}).finally(()=>{clearTimeout(timer);if(this.ctrl===ctrl){this.ctrl=null;if(!this.model){this.retry=performance.now()+60000;this.status='Modèle de rue indisponible — RAUS conservé';}}});
  }
}
