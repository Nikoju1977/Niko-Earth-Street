import * as THREE from "three";
import {listSectors,loadSector,selectNearbySectors,sectorInfo,type SectorInfo} from "./sceneArchive";
import {texturePlan,type TextureLevel} from "./sectorLod";
import {restoreGroup,disposeArchiveGroup} from "./SceneArchiveRender";
type Frame={lat:number;lon:number;position:(a:SectorInfo["anchor"])=>THREE.Vector3|null;active:boolean;mobile:boolean;fps:number};
export class SectorStreamer{
 private scene:THREE.Scene;
 private catalog:SectorInfo[]=[];private loaded=new Map<string,{group:THREE.Group;meta:SectorInfo;level:TextureLevel}>();
 private desired=new Map<string,TextureLevel>();private failed=new Set<string>();
 private enabled=false;private generation=0;private next=0;private busy=false;
 constructor(scene:THREE.Scene){this.scene=scene;}
 get active(){return this.enabled;}
 get visible(){return [...this.loaded.values()].some(s=>s.group.visible);}
 async enable(){this.disable();const id=this.generation;const catalog=await listSectors();if(id!==this.generation)return;this.catalog=catalog;this.enabled=true;this.next=0;}
 disable(){this.generation++;this.enabled=false;this.catalog=[];this.desired.clear();this.failed.clear();this.unloadAll();}
 private unload(id:string){const s=this.loaded.get(id);if(!s)return;this.scene.remove(s.group);disposeArchiveGroup(s.group);this.loaded.delete(id);}
 private unloadAll(){for(const id of this.loaded.keys())this.unload(id);}
 update(f:Frame,now=performance.now()){
  if(!this.enabled||f.active){this.desired.clear();this.unloadAll();this.next=0;return;}
  if(now>=this.next){
   this.next=now+1000;const plan=selectNearbySectors(this.catalog,f.lat,f.lon);
   this.desired=texturePlan(plan,f.lat,f.lon,f.mobile,f.fps,new Map([...this.loaded].map(([id,s])=>[id,s.level])));
   for(const id of this.loaded.keys())if(!this.desired.has(id))this.unload(id);
   for(const id of this.failed)if(!this.desired.has(id))this.failed.delete(id);
  }
  for(const s of this.loaded.values()){const p=f.position(s.meta.anchor);s.group.visible=!!p;if(p)s.group.position.copy(p);}
  if(this.busy)return;
  const meta=this.catalog.find(s=>this.desired.has(s.id)&&this.loaded.get(s.id)?.level!==this.desired.get(s.id)&&!this.failed.has(s.id));if(!meta)return;
  // At most one asynchronous texture decoding job, even when streaming is toggled.
  this.busy=true;const id=this.generation,level=this.desired.get(meta.id)!;
  void (async()=>{try{const archive=await loadSector(meta.id);if(!archive)throw Error("Secteur absent");
   const actual=sectorInfo(archive,meta.id);
   if(actual.saved!==meta.saved||actual.triangles!==meta.triangles||actual.bytes!==meta.bytes||JSON.stringify(actual.anchor)!==JSON.stringify(meta.anchor)||(meta.bounds&&JSON.stringify(actual.bounds)!==JSON.stringify(meta.bounds)))throw Error("Secteur modifié : actualisez la bibliothèque.");
   if(id!==this.generation||!this.enabled||this.desired.get(meta.id)!==level)return;
   const group=await restoreGroup(archive,level);
   if(id!==this.generation||!this.enabled||this.desired.get(meta.id)!==level){disposeArchiveGroup(group);return;}
   const old=this.loaded.get(meta.id);if(old){group.position.copy(old.group.position);group.visible=old.group.visible;}else group.visible=false;this.unload(meta.id);this.scene.add(group);this.loaded.set(meta.id,{meta,group,level});
  }catch{if(id===this.generation&&this.desired.has(meta.id))this.failed.add(meta.id);}finally{this.busy=false;}})();
 }
}
