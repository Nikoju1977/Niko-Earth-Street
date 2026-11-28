import * as THREE from "three";
import {listSectors,loadSector,nearestSector,type SectorInfo} from "./sceneArchive";
import {restoreGroup,disposeArchiveGroup} from "./SceneArchiveRender";
type Frame={lat:number;lon:number;position:(a:SectorInfo["anchor"])=>THREE.Vector3|null;active:boolean};
export class SectorStreamer{
 private scene:THREE.Scene;
 private catalog:SectorInfo[]=[];private loaded:{id:string;group:THREE.Group;meta:SectorInfo}|null=null;
 private enabled=false;private generation=0;private next=0;private busy=false;private failedId:string|null=null;
 constructor(scene:THREE.Scene){this.scene=scene;}
 get active(){return this.enabled;}
 get visible(){return !!this.loaded?.group.visible;}
 async enable(){this.disable();const id=this.generation;const catalog=await listSectors();if(id!==this.generation)return;this.catalog=catalog;this.enabled=true;this.next=0;}
 disable(){this.generation++;this.enabled=false;this.busy=false;this.catalog=[];this.failedId=null;this.unload();}
 private unload(){if(!this.loaded)return;this.scene.remove(this.loaded.group);disposeArchiveGroup(this.loaded.group);this.loaded=null;}
 update(f:Frame,now=performance.now()){
  if(!this.enabled||f.active){this.unload();if(this.busy){this.generation++;this.busy=false;}return;}
  if(this.loaded){const p=f.position(this.loaded.meta.anchor);this.loaded.group.visible=!!p;if(p)this.loaded.group.position.copy(p);}
  if(now<this.next||this.busy)return;this.next=now+1000;
  const near=nearestSector(this.catalog,f.lat,f.lon,120);
  if(!near){this.unload();this.failedId=null;return;}
  if(this.loaded?.id===near.sector.id||this.failedId===near.sector.id)return;
  // Hysteresis prevents oscillation at a sector boundary.
  if(this.loaded){const old=nearestSector([this.loaded.meta],f.lat,f.lon,150);if(old&&old.distance<near.distance+20)return;}
  this.unload();this.busy=true;const id=++this.generation,meta=near.sector;
  void (async()=>{try{const archive=await loadSector(meta.id);if(!archive)throw Error("Secteur absent");const group=await restoreGroup(archive);
    if(id!==this.generation||!this.enabled){disposeArchiveGroup(group);return;}
    group.visible=false;this.scene.add(group);this.loaded={id:meta.id,meta:{...meta,anchor:archive.anchor},group};
   }catch{if(id===this.generation)this.failedId=meta.id;}finally{if(id===this.generation)this.busy=false;}})();
 }
}
