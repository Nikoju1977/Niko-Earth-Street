import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { tileKey, type Origin } from './geo';
import { readSurveyManifest } from './surveyManifest';

// Only a single complete surveyed tile is resident. The ordinary terrain and collision data stay loaded.
export class SurveyLayer {
  private enabled=false;
  private job:AbortController|null=null;
  private active:{key:string;model:THREE.Group}|null=null;
  private target='';
  private retryAt=0;
  private origin:Origin|null=null;
  private status='Désactivé';
  private scene:THREE.Scene;
  private visibility:(key:string,hide:boolean)=>void;
  constructor(scene:THREE.Scene,visibility:(key:string,hide:boolean)=>void){this.scene=scene;this.visibility=visibility;}
  setEnabled(v:boolean){this.enabled=v;this.target='';this.retryAt=0;this.clear();this.status=v?'Recherche du relevé':'Désactivé';}
  getStatus(){return this.status;}
  dispose(){this.enabled=false;this.clear();}
  private release(model:THREE.Object3D){
    const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
    model.traverse(o=>{if(o instanceof THREE.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const v of Object.values(m))if(v instanceof THREE.Texture)textures.add(v);}}});
    for(const g of geometries)g.dispose();for(const t of textures){(t.image as ImageBitmap|undefined)?.close?.();t.dispose();}for(const m of materials)m.dispose();
  }
  private clear(){this.job?.abort();this.job=null;if(this.active){this.visibility(this.active.key,false);this.scene.remove(this.active.model);this.release(this.active.model);this.active=null;}}
  update(x:number,y:number,o:Origin){
    if(!this.enabled)return;
    const key=tileKey(x,y);
    if(this.target!==key||this.origin!==o){this.clear();this.target=key;this.origin=o;this.retryAt=0;}
    if(this.active||this.job||performance.now()<this.retryAt)return;
    const ctrl=new AbortController();this.job=ctrl;this.status='Chargement du relevé';
    const timer=setTimeout(()=>ctrl.abort(),30000);
    const stale=()=>this.job!==ctrl||ctrl.signal.aborted||!this.enabled;
    void (async()=>{
      const res=await fetch(`${import.meta.env.BASE_URL}survey/${x}-${y}.json`,{signal:ctrl.signal});if(!res.ok)throw new Error('Relevé absent');
      const m=readSurveyManifest(await res.json(),x,y);
      if(window.matchMedia("(pointer: coarse)").matches && m.grid>513)throw new Error("Maillage trop dense pour le profil mobile");
      const file=await fetch(`${import.meta.env.BASE_URL}survey/${m.model}`,{signal:ctrl.signal});if(!file.ok)throw new Error('Maillage absent');
      const bytes=await file.arrayBuffer();if(bytes.byteLength>40*1024*1024)throw new Error('Maillage trop lourd');
      if(stale())return;
      const {scene:model}=await new GLTFLoader().parseAsync(bytes,'');
      if(stale()){this.release(model);return;}
      const box=new THREE.Box3().setFromObject(model);
      const size=box.getSize(new THREE.Vector3());
      if(!Number.isFinite(size.x+size.y+size.z)||Math.abs(size.x-m.scale)>m.scale*.01||Math.abs(size.z-m.scale)>m.scale*.01||Math.abs(box.min.x+m.scale/2)>m.scale*.01||Math.abs(box.min.z+m.scale/2)>m.scale*.01){this.release(model);throw new Error("Géométrie non conforme au manifeste");}
      model.position.set((x+.5-o.gx0)*o.mpt,0,(y+.5-o.gy0)*o.mpt);
      model.scale.set(o.mpt/m.scale,1,o.mpt/m.scale);
      model.traverse(obj=>{if(obj instanceof THREE.Mesh){obj.receiveShadow=true;obj.castShadow=false;}});
      this.scene.add(model);this.active={key,model};this.visibility(key,true);this.status=`Relevé ${m.source} · ${m.datum}`;
    })().catch(()=>{if(this.job===ctrl){this.status='Pas de relevé vérifié — terrain RAUS';this.retryAt=performance.now()+60000;}}).finally(()=>{clearTimeout(timer);if(this.job===ctrl){this.job=null;if(!this.active){this.retryAt=performance.now()+60000;this.status='Relevé indisponible — terrain RAUS';}}});
  }
}
