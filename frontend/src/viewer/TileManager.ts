import {createStreetFacadeMaterial} from "./streetFacadeMaterial";
import {blocksRoadWater} from "./driveSurface";
import {streamingPriority} from "./immersionPolicy";
// Streams map tiles around the explorer and ANTICIPATES where they are heading:
// the 3x3 block around the player is always kept warm, and the tiles along the
// velocity vector (a few seconds ahead) are fetched and built before arrival.
import * as THREE from "three";
import type { MeshArrays, TileBuild, WorkerReply, WorldPlace, WorldPoi } from "./buildTypes";
import { ROAD_MATS } from "./buildTypes";
import type { Origin } from "./geo";
import { tileKey, worldToGlobal, lonLatToWorld } from "./geo";
import { createGroundFacade,createResidentialFacade, type Materials } from "./materials";
import {CONIFER_PROFILE,CONIFER_PROFILE_COARSE,canopyRadius} from "./landscapeDetail";
import { sampleGrid } from "./terrain";
import { inOrthoRegion, loadPhotoTile } from "./ignOrtho";
import {visualBudget, residentPhotoSize,showSurfaceRoad,canopyTier,type GraphicsMode} from "./motion";
import { globalToLonLat } from "./geo";

export type TileStatus = "none" | "queued" | "anticipated" | "loading" | "ready" | "error";

const RAMP = 26; // longueur d'amorce d'un tablier (m), comme côté moteur

/** Part du tablier sous ce point : 0 hors du pont, 1 au milieu, moins sur la rampe.
 *  Le long du tablier, la hauteur suit le profil de rampe enregistré avec lui. */
function rampFactor(x: number, z: number, d: { pts: number[]; hw: number }): number {
  const reach = d.hw + 1.4;
  const seg: number[] = [];
  let total = 0;
  for (let i = 0; i + 3 < d.pts.length; i += 2) {
    const l = Math.hypot(d.pts[i + 2] - d.pts[i], d.pts[i + 3] - d.pts[i + 1]);
    seg.push(l);
    total += l;
  }
  const tp = Math.min(RAMP, total / 2.6); // un pont court garde un milieu plat
  for (let i = 0, k = 0; i + 3 < d.pts.length; i += 2, k++) {
    const ax = d.pts[i], az = d.pts[i + 1], bx = d.pts[i + 2], bz = d.pts[i + 3];
    const dx = bx - ax, dz = bz - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) <= reach) {
      let along = seg[k] * t;
      for (let j = 0; j < k; j++) along += seg[j];
      const u = tp > 0 ? Math.min(1, Math.min(along, total - along) / tp) : 1;
      return u * u * (3 - 2 * u); // même lissage que le rendu : la marche suit la courbe
    }
  }
  return 0;
}

interface Entry {
  key: string;
  x: number;
  y: number;
  status: TileStatus;
  anticipated: boolean;
  priority: number;
  retries: number;
  retryAt: number;
  lod: "detail" | "coarse";
  trees: boolean;
  group?: THREE.Group;
  build?: TileBuild;
  minH?: number;
  bounds?: { minx: number; minz: number; maxx: number; maxz: number };
}

// Same two instanced canopy batches, with bounded geometry for distant forests.
const coniferGeo = new THREE.LatheGeometry(CONIFER_PROFILE.map(([r,y])=>new THREE.Vector2(r,y)),8);
const coniferCoarseGeo = new THREE.LatheGeometry(CONIFER_PROFILE_COARSE.map(([r,y])=>new THREE.Vector2(r,y)),8);
function makeCanopy(detail:number){
 const geo=new THREE.IcosahedronGeometry(1,detail),p=geo.getAttribute("position");
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=canopyRadius(x,y,z);
   p.setXYZ(i,x*r,y*r,z*r);
 }
 // Preserve the original smooth spherical normals across non-indexed triangle seams.
 geo.scale(1,1.15,.88).translate(0,1.2,0);
 return geo;
}
const deciduousGeo=makeCanopy(1),deciduousDetailGeo=makeCanopy(3),deciduousMinimalGeo=makeCanopy(0);
const coniferMinimalGeo=new THREE.LatheGeometry([[0,0],[1,0],[.68,.8],[.42,1.5],[0,2.6]].map(([r,y])=>new THREE.Vector2(r,y)),4);
function canopyGeometry(kind:"conifer"|"leafy",tier:ReturnType<typeof canopyTier>){
 return kind==="conifer"?(tier==="detail"?coniferGeo:tier==="coarse"?coniferCoarseGeo:coniferMinimalGeo):(tier==="detail"?deciduousDetailGeo:tier==="coarse"?deciduousGeo:deciduousMinimalGeo);
}
const LEAFY = ["#57743c","#456333","#6b8144","#38572e"].map(c=>new THREE.Color(c));
const trunkGeo = new THREE.CylinderGeometry(0.12, 0.2, 1, 5).translate(0, 0.5, 0);
const poolGeo = new THREE.PlaneGeometry(13, 13);
poolGeo.rotateX(-Math.PI / 2);

function makeLampPoolTex(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, "rgba(255,220,150,0.95)");
  gr.addColorStop(0.32, "rgba(255,178,86,0.48)");
  gr.addColorStop(0.7, "rgba(255,148,54,0.14)");
  gr.addColorStop(1, "rgba(255,130,40,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const CONIFER = ["#2f5a2e", "#2b4f2a", "#36622f"].map((c) => new THREE.Color(c));

function geometry(m: MeshArrays, withUv = true) {
  if (m.pos.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.nor, 3));
  if (withUv) g.setAttribute("uv", new THREE.BufferAttribute(m.uv, 2));
  g.setAttribute("color", new THREE.BufferAttribute(m.col, 3));
  if (m.index) g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.computeBoundingSphere();
  return g;
}

export class TileManager {
  tiles = new Map<string, Entry>();
  origin: Origin;
  epoch = 0;
  private worker: Worker;
  private scene: THREE.Scene;
  private mats: Materials;
  private inflight = 0;
  private photoEnabled = false;
  private photoAltitude = 0;
  private hiddenSurveyKey: string | null = null;
  setSurveyHidden(key:string,hide:boolean) {
    if(hide){this.hiddenSurveyKey=key;}else if(this.hiddenSurveyKey===key){this.hiddenSurveyKey=null;}
    const group=this.tiles.get(key)?.group;if(group)group.visible=!hide;
  }
  private photoJob: {entry:Entry; group:THREE.Group; ctrl:AbortController; size:number} | null = null;
  private photoMaps = new Map<Entry,{material:THREE.MeshStandardMaterial; original:THREE.Texture|null; photo:THREE.Texture; color:THREE.Color; size:number; requested:number; source:string; roadMeshes:THREE.Object3D[]; roof:THREE.Mesh|undefined; roofOriginal:THREE.Material|undefined; roofUV:THREE.BufferAttribute|THREE.InterleavedBufferAttribute|undefined; roofPhoto:THREE.MeshStandardMaterial|undefined}>();
  private photoRetry = new Map<Entry,number>();
  private photoMobile=window.matchMedia("(pointer:coarse)").matches;
  private photoBudget=visualBudget("auto",0,this.photoMobile);
  private canopyMode:GraphicsMode="auto";
  private canopyLevel=0;
  setVisualBudget(mode:GraphicsMode,level:number){
    this.photoBudget=visualBudget(mode,level,this.photoMobile);
    if(this.canopyMode===mode&&this.canopyLevel===level)return;
    this.canopyMode=mode;this.canopyLevel=level;
    for(const entry of this.tiles.values()){
      const tier=canopyTier(mode,level,entry.lod,this.hideTrees);
      for(const child of entry.group?.children??[]){
        if(!(child instanceof THREE.InstancedMesh))continue;
        const kind=child.userData.canopy;
        const geo=kind==="conifer"||kind==="leafy"?canopyGeometry(kind,tier):null;
        if(geo&&child.geometry!==geo){child.geometry=geo;child.computeBoundingSphere();}
      }
    }
  }
  setPhotoTerrain(enabled:boolean) {
    this.photoEnabled=enabled;
    if(!enabled) {this.photoJob?.ctrl.abort();for(const e of [...this.photoMaps.keys()])this.restorePhoto(e);this.photoRetry.clear();}
  }
  photoStatus(x:number,z:number) {
    const {tx,ty}=this.tileAt(x,z), e=this.tiles.get(tileKey(tx,ty));
    if(!this.photoEnabled) return "Synthétique";
    const ll=globalToLonLat(tx+.5,ty+.5);
    if(!inOrthoRegion(ll.lat,ll.lon))return "Hors zone orthophoto IGN";
    const p=e&&this.photoMaps.get(e);
    if(p)return "IGN "+p.source+" "+p.size+"² · "+this.photoMaps.size+" dalles";
    if(e&&(this.photoRetry.get(e)??0)>performance.now())return "Synthétique (IGN indisponible)";
    return "Synthétique (chargement)";
  }
  private restorePhoto(e:Entry){
    const p=this.photoMaps.get(e);if(!p)return;
    p.material.map=p.original;p.material.color.copy(p.color);p.material.needsUpdate=true;
    for(const road of p.roadMeshes)road.visible=true;
    if(p.roof&&p.roofOriginal){p.roof.material=p.roofOriginal;if(p.roofUV)p.roof.geometry.setAttribute('uv',p.roofUV);}
    p.roofPhoto?.dispose();p.photo.dispose();this.photoMaps.delete(e);
  }
  private updatePhoto(tx:number,ty:number){
    if(!this.photoEnabled)return;
    const ring=(e:Entry)=>Math.max(Math.abs(e.x-tx),Math.abs(e.y-ty));
    const ll=globalToLonLat(tx+.5,ty+.5);
    if(!inOrthoRegion(ll.lat,ll.lon)){this.photoJob?.ctrl.abort();for(const old of [...this.photoMaps.keys()])this.restorePhoto(old);return;}
    const limit=this.photoBudget.tiles;
    const requested=(e:Entry)=>ring(e)===0?this.photoBudget.centre:this.photoBudget.neighbour;
    for(const [e,p] of [...this.photoMaps.entries()]){
      if(ring(e)>1){this.restorePhoto(e);continue;}
      // Keep high-resolution neighbours at full quality, but release GPU storage
      // when the adaptive budget explicitly requests a lower resolution.
      const size=residentPhotoSize(p.size,requested(e),this.photoBudget.centre);
      if(size<p.size){
        const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
        const ctx=canvas.getContext("2d");
        if(ctx){
          ctx.drawImage(p.photo.image,0,0,size,size);
          const previous=p.photo.image as HTMLCanvasElement;
          p.photo.dispose();p.photo.image=canvas;p.photo.needsUpdate=true;
          previous.width=previous.height=0;
          p.size=size;p.requested=size;
          if(size<1024&&p.roof&&p.roofOriginal){p.roof.material=p.roofOriginal;if(p.roofUV)p.roof.geometry.setAttribute('uv',p.roofUV);p.roofPhoto?.dispose();p.roofPhoto=undefined;}
        }
      }
      for(const road of p.roadMeshes)road.visible=showSurfaceRoad(p.size,this.photoAltitude);
      p.photo.anisotropy=Math.min(this.aniso,this.photoBudget.anisotropy);
    }
    const excess=[...this.photoMaps.keys()].sort((a,b)=>ring(b)-ring(a)||b.priority-a.priority);
    while(this.photoMaps.size>limit&&excess.length){const worst=excess.shift();if(worst)this.restorePhoto(worst);}
    if(this.photoJob){if(ring(this.photoJob.entry)>1||this.photoJob.entry.group!==this.photoJob.group||(this.photoBudget.centre<=1024&&this.photoJob.size>requested(this.photoJob.entry)))this.photoJob.ctrl.abort();return;}
    // One network job at a time; centre first, then immediate neighbours.
    const candidates=[...this.tiles.values()].filter(e=>{
      if(!e.group||e.status!=="ready"||ring(e)>1||(this.photoRetry.get(e)??0)>performance.now())return false;
      const p=globalToLonLat(e.x+.5,e.y+.5);if(!inOrthoRegion(p.lat,p.lon))return false;
      const size=requested(e);
      const old=this.photoMaps.get(e);return !old||old.requested<size;
    }).sort((a,b)=>ring(a)-ring(b)||a.priority-b.priority);
    const e=candidates[0];if(!e||!e.group)return;
    const size=requested(e);
    if(!this.photoMaps.has(e)&&this.photoMaps.size>=limit){
      const worst=[...this.photoMaps.keys()].sort((a,b)=>ring(b)-ring(a)||b.priority-a.priority)[0];
      if(!worst||ring(worst)<ring(e)||ring(worst)===ring(e)&&worst.priority<=e.priority)return;
      this.restorePhoto(worst);
    }
    const mesh=e.group.getObjectByName("terrain") as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
    if(!mesh)return;
    const job={entry:e,group:e.group,ctrl:new AbortController(),size};this.photoJob=job;
    void loadPhotoTile(e.x,e.y,size,job.ctrl.signal).then(result=>{
      if(job.ctrl.signal.aborted||!this.photoEnabled||e.group!==job.group)return;
      this.restorePhoto(e);
      const photo=new THREE.CanvasTexture(result.canvas);photo.flipY=false;photo.colorSpace=THREE.SRGBColorSpace;photo.anisotropy=Math.min(this.aniso,this.photoBudget.anisotropy);
      const material=mesh.material;
      const roadMeshes=job.group.children.filter(o=>o.userData.surfaceRoad===true);
      // Orthophotos retain genuine aerial detail; street views use sharp metric road surfaces.
      for(const road of roadMeshes)road.visible=showSurfaceRoad(result.size,this.photoAltitude);
      const roof=job.group.getObjectByName("photo-roofs") as THREE.Mesh|undefined;
      const roofOriginal=roof&&!Array.isArray(roof.material)?roof.material:undefined;
      const roofUV=roof?.geometry.getAttribute('uv');
      let roofPhoto:THREE.MeshStandardMaterial|undefined;
      if(roof&&roofOriginal&&result.size>=1024){
        const pos=roof.geometry.getAttribute("position"),uv=new Float32Array(pos.count*2),o=this.origin;
        let inside=true;
        for(let i=0;i<pos.count;i++){
          const u=pos.getX(i)/o.mpt+o.gx0-e.x,v=pos.getZ(i)/o.mpt+o.gy0-e.y;
          if(u<-.001||u>1.001||v<-.001||v>1.001)inside=false;
          uv[i*2]=u;uv[i*2+1]=v;
        }
        // Never stretch the tile edge onto a roof crossing the imagery bounds.
        if(inside){roof.geometry.setAttribute("uv",new THREE.BufferAttribute(uv,2));roofPhoto=new THREE.MeshStandardMaterial({map:photo,roughness:.92});roof.material=roofPhoto;}
      }
      this.photoMaps.set(e,{material,original:material.map,photo,color:material.color.clone(),size:result.size,requested:size,source:result.source,roadMeshes,roof,roofOriginal,roofUV,roofPhoto});
      material.map=photo;material.color.set(0xffffff);material.needsUpdate=true;this.photoRetry.delete(e);
    }).catch(()=>{if(!job.ctrl.signal.aborted&&e.group===job.group)this.photoRetry.set(e,performance.now()+60000);}).finally(()=>{if(this.photoJob===job)this.photoJob=null;});
  }
  private waiters = new Map<string, Array<() => void>>();
  private aniso = 8;
  private hideTrees = false;
  private pilotWall = createStreetFacadeMaterial();
  private pilotGlass = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.29,metalness:.18,envMapIntensity:.7});
  private groundMats = new Map<string, THREE.MeshStandardMaterial>();
  private monumentPool = new THREE.MeshBasicMaterial({ map: makeLampPoolTex(), color: "#ffd896", transparent: true, opacity: 0, visible: false, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  onError?: (msg: string) => void;
  onTileAttached?: () => void;

  constructor(scene: THREE.Scene, mats: Materials, origin: Origin, aniso: number) {
    this.aniso = aniso;
    this.scene = scene;
    this.mats = mats;
    this.origin = origin;
    this.worker = new Worker(new URL("./tile.worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = (e: MessageEvent<WorkerReply>) => this.onReply(e.data);
  }

  private groundMaterial(key: string): THREE.Material {
    let m = this.groundMats.get(key);
    if (m) return m;
    const style=/^house-(ground|upper)-([0-5])$/.exec(key);
    if(style){m=createResidentialFacade(Number(style[2]),style[1]==='ground',this.aniso);this.groundMats.set(key,m);return m;}
    m = createGroundFacade(
      key === "shop"
        ? { kind: "vitrines", wall: "#d9cfbf", plinth: "#a89a88", frame: "#3b4046", sign: "#7a1f2b" }
        : { kind: "portes et fenêtres", wall: "#ffffff", plinth: "#b9a48c", frame: "#f4efe6", sign: "#7a1f2b" },
      this.aniso,
    );
    this.groundMats.set(key, m);
    return m;
  }

  /** Intensité de l'éclairage nocturne des bâtiments publics (0 = jour, 1 = nuit pleine). */
  setNightStrength(s: number) {
    const k = Math.max(0, Math.min(1, s));
    this.monumentPool.opacity = k * 0.92;
    this.monumentPool.visible = k > 0.04;
  }

  /** Retourne les N bâtiments publics les plus proches de (x, z) pour les lumières dynamiques nocturnes. */
  nearestMonuments(x: number, z: number, count: number): { x: number; y: number; z: number }[] {
    const found: { x: number; y: number; z: number; d2: number }[] = [];
    for (const b of this.near(x, z, 150)) {
      const M = b.monuments;
      for (let i = 0; i < M.length; i += 4) {
        const mx = M[i], my = M[i + 1], mz = M[i + 2];
        const d2 = (mx - x) * (mx - x) + (mz - z) * (mz - z);
        if (d2 < 140 * 140) found.push({ x: mx, y: my + 9, z: mz, d2 });
      }
    }
    found.sort((a, b) => a.d2 - b.d2);
    return found.slice(0, count);
  }

  /** Point le plus bas (m) parmi toutes les tuiles chargées, pour que le plan de fond ne noie jamais une vallée. */
  minHeight(): number | null {
    let m = Infinity;
    for (const e of this.tiles.values()) {
      if (e.minH !== undefined && e.minH < m) m = e.minH;
    }
    return Number.isFinite(m) ? m : null;
  }

  /** Real ground elevation (m) under a world point, or null when that tile is not loaded yet. */
  heightAt(x: number, z: number): number | null {
    const g = worldToGlobal(this.origin, x, z);
    const e = this.tiles.get(tileKey(Math.floor(g.gx), Math.floor(g.gy)));
    if (!e?.build) return null;
    const lx = g.gx - e.x, lz = g.gy - e.y; // unités de tuile (ce qu'attend la grille de relief)
    const base = sampleGrid(e.build.heights, e.build.hSize, lx, lz);
    // Sur un pont, on marche sur le tablier — pas au niveau de la rivière en dessous. Les tabliers
    // sont exprimés en mètres depuis le bord de la tuile, comme le relief l'est en unités de tuile.
    const mx = lx * this.origin.mpt, mz = lz * this.origin.mpt;
    for (const d of e.build.decks ?? []) {
      const k = rampFactor(mx, mz, d);
      if (k > 0) return base * (1 - k) + ((d.base ?? base) + d.y) * k; // plate entre les culées
    }
    return base;
  }

  blocksCarWater(x:number,z:number){
    const g=worldToGlobal(this.origin,x,z);
    const tx=Math.floor(g.gx),ty=Math.floor(g.gy);
    const b=this.tiles.get(tileKey(tx,ty))?.build;
    if(!b?.water)return false;
    const {mask,extent}=b.water;
    return blocksRoadWater(mask,b.decks,(g.gx-tx)*extent,(g.gy-ty)*extent,extent,this.origin.mpt);
  }

  dispose() {
    this.pilotGlass.dispose();
    this.pilotWall.dispose();
    for (const m of this.groundMats.values()) { m.map?.dispose(); m.bumpMap?.dispose(); m.dispose(); }
    this.monumentPool.map?.dispose();
    this.monumentPool.dispose();
    this.worker.terminate();
    for(const key of [...this.waiters.keys()])this.release(key);
    for (const e of this.tiles.values()) this.unload(e);
    this.tiles.clear();
  }

  reset(origin: Origin) {
    this.hiddenSurveyKey = null;
    for(const key of [...this.waiters.keys()])this.release(key);
    for (const e of this.tiles.values()) this.unload(e);
    this.tiles.clear();
    this.inflight = 0;
    this.epoch++;
    this.origin = origin;
  }

  tileAt(x: number, z: number) {
    const g = worldToGlobal(this.origin, x, z);
    return { tx: Math.floor(g.gx), ty: Math.floor(g.gy) };
  }

  /** Called a few times per second with the explorer's position, velocity (m/s), altitude, gaze (yaw) and fly flag. */
  update(pos: THREE.Vector3, vel: THREE.Vector3, altitude: number, yaw = 0, fly = false) {
    const now = performance.now();
    const { tx, ty } = this.tileAt(pos.x, pos.z);
    this.photoAltitude=altitude;
    this.updatePhoto(tx,ty);
    // Le mode survol démarre à 45 m : se fier à altitude > 160 bloquait le rayon à 1 tuile (~1,6 km).
    // En survol (ou en altitude), on porte à 4 tuiles devant (~6,5 km), 2 sur les côtés,
    // tout en gardant TOUJOURS les 9 tuiles immédiates (ring <= 1) intactes autour de soi.
    const isFly = fly || altitude > 35;
    // En survol, les arbres des forêts RESTENT : sans eux la forêt devient une plaque verte
    // plate. Ils sont construits sans tronc et plus serrés ; les arbres de ville, eux, ne sont
    // plus semés du tout (BuildRequest.trees = false). On ne masque donc plus rien au décollage.
    if (isFly !== this.hideTrees) this.hideTrees = isFly;
    // Le rayon de préchargement suit l'altitude : à 45 m en survol on ne voit pas à 6 km, et
    // charger 40 tuiles détaillées pour rien bloquait l'arrivée sur une grande ville.
    const radius = !isFly ? 1 : this.photoMobile ? (altitude > 650 ? 3 : altitude > 320 ? 2 : 1) : altitude > 400 ? 4 : altitude > 150 ? 2 : 1;
    const want = new Map<string, { x: number; y: number; pr: number; ant: boolean; lod: "detail" | "coarse"; trees: boolean }>();
    const mpt = this.origin.mpt;
    const capSur = Number.isFinite(yaw) ? yaw : 0;
    const fx = -Math.sin(capSur), fz = -Math.cos(capSur);
    const g = worldToGlobal(this.origin, pos.x, pos.z);
    const consider = (x: number, y: number, anticipated: boolean, bias: number) => {
      const k = tileKey(x, y);
      const dx = (x + 0.5 - g.gx) * mpt;
      const dz = (y + 0.5 - g.gy) * mpt;
      const dist = Math.hypot(dx, dz);
      const along = dist > 1 ? (dx * fx + dz * fz) / dist : 0;
      const ring = Math.max(Math.abs(x - tx), Math.abs(y - ty));
      if (!anticipated && ring > 1) {
        const maxRing = along > 0.25 ? radius : along > -0.25 ? 2 : 1;
        if (ring > maxRing) return;
      }
      // Always build the tile beneath the player before speculative forward tiles.
      const pr = streamingPriority(ring,dist,along,mpt,bias);
      // Au-delà de 3 km à la ronde : tuile allégée, plus 1 km de détail supplémentaire droit
      // devant (le regard porte loin). Les bâtiments restent dans les deux cas ; on retire le
      // travail fin (murs < 40 m², églises, sol 2048, arbres, cimetières, panneaux), invisible
      // à cette distance mais qui coûtait 3,5 s et 870 Ko par tuile.
      const lim = 3000 + 1000 * Math.max(0, along);
      const lod: "detail" | "coarse" = dist > lim ? "coarse" : "detail";
      const prev = want.get(k);
      if (!prev || pr < prev.pr) want.set(k, { x, y, pr, ant: anticipated && !(prev && !prev.ant), lod, trees: !isFly });
    };
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) consider(tx + dx, ty + dy, false, 0);

    // Anticipation : on ne préchauffe que la rangée de tuiles droit devant. Deux projections
    // à 3×3 chacune finissaient par charger 16 zones, soit une ville entière, alors qu'on ne
    // se déplace pas plus vite que le chargement : ça ne servait à rien.
    const speed = Math.hypot(vel.x, vel.z);
    // En mouvement on anticipe la trajectoire ; à l'arrêt (ou presque) on anticipe le regard,
    // sinon tourner la tête en survol ne préparait jamais rien.
    const bouge = speed > 0.6;
    if (bouge || isFly) {
      const horizon = bouge ? Math.min(25, 8 + speed * 0.6) : 25;
      const dirx = bouge ? vel.x / speed : fx, dirz = bouge ? vel.z / speed : fz;
      const a = this.tileAt(pos.x + dirx * horizon * 0.8, pos.z + dirz * horizon * 0.8);
      for (let dx = -1; dx <= 1; dx++) {
        const x = a.tx + dx, y = a.ty;
        if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) <= radius) continue;
        consider(x, y, true, -200);
      }
    }

    for (const [k, w] of want) {
      let e = this.tiles.get(k);
      if (!e) {
        e = { key: k, x: w.x, y: w.y, status: w.ant ? "anticipated" : "queued", anticipated: w.ant, priority: w.pr, retries: 0, retryAt: 0, lod: w.lod, trees: w.trees };
        this.tiles.set(k, e);
      } else {
        e.priority = w.pr;
        if (e.status === "error" && now > e.retryAt && e.retries < 4) e.status = "queued";
        // Changement de niveau de détail : on reconstruit la tuile (le bâti apparaît ou
        // disparaît). Jamais pendant qu'elle se construit, sinon on jette son travail.
        if (e.lod !== w.lod && e.status !== "loading") {
          e.lod = w.lod;
          e.status = "queued";
          e.retries = 0;
        }
        // Retour au sol : les tuiles construites en survol n'ont pas d'arbres, on les refait.
        // L'inverse (décoller) ne reconstruit rien : on masque les arbres existants.
        if (w.trees && !e.trees && e.status !== "loading") {
          e.trees = true;
          e.status = "queued";
        }
      }
    }

    // Unload tiles well outside the warm zone (with hysteresis so we never thrash at borders)
    for (const e of [...this.tiles.values()]) {
      const d = Math.max(Math.abs(e.x - tx), Math.abs(e.y - ty));
      // Hystérésis : on ne décharge qu'une rangée après la limite de chargement, sinon
      // reculer d'un cran efface tout ce qu'on vient de voir.
      if (!want.has(e.key) && d > radius + 2 && e.status !== "loading") {
        this.unload(e);
        this.tiles.delete(e.key);
      } else if (!want.has(e.key) && (e.status === "queued" || e.status === "anticipated")) {
        this.unload(e);
        this.tiles.delete(e.key);
      }
    }

    // Dispatch by priority
    const queue = [...this.tiles.values()]
      .filter((e) => e.status === "queued" || e.status === "anticipated")
      .sort((a, b) => a.priority - b.priority);
    const buildSlots=this.photoMobile?2:4;
    while (this.inflight < buildSlots && queue.length) {
      const e = queue.shift()!;
      e.status = "loading";
      this.inflight++;
      this.worker.postMessage({ type: "build", key: e.key, x: e.x, y: e.y, epoch: this.epoch, origin: { gx0: this.origin.gx0, gy0: this.origin.gy0, mpt }, lod: e.lod, trees: e.trees, mobile:this.photoMobile });
    }
  }

  waitReady(key: string, timeoutMs: number): Promise<void> {
    const e = this.tiles.get(key);
    if (e && (e.status === "ready" || e.status === "error")) return Promise.resolve();
    return new Promise((resolve) => {
      const list = this.waiters.get(key) ?? [];
      const finish=()=>{
        clearTimeout(timer);
        const current=this.waiters.get(key);
        if(current){const i=current.indexOf(finish);if(i>=0)current.splice(i,1);if(!current.length)this.waiters.delete(key);}
        resolve();
      };
      list.push(finish);
      this.waiters.set(key, list);
      const timer=setTimeout(finish, timeoutMs);
    });
  }

  private release(key: string) {
    const list=this.waiters.get(key);
    this.waiters.delete(key);
    list?.forEach(r=>r());
  }

  private onReply(msg: WorkerReply) {
    const epoch = msg.type === "built" ? msg.build.epoch : msg.epoch;
    if (epoch !== this.epoch) return;
    this.inflight = Math.max(0, this.inflight - 1);
    const key = msg.type === "built" ? msg.build.key : msg.key;
    const e = this.tiles.get(key);
    if (!e) return;
    if (msg.type === "error") {
      e.status = "error";
      e.retries++;
      e.retryAt = performance.now() + 4000 * e.retries;
      if (e.retries === 1) this.onError?.("Une zone cartographique n'a pas pu être chargée, nouvel essai en cours…");
      this.release(key);
      return;
    }
    this.unload(e); // background restyle: swap the old meshes for the new ones
    this.attach(e, msg.build);
    e.status = "ready";
    this.release(key);
  }

  private attach(e: Entry, b: TileBuild) {
    let m = Infinity;
    for (let i = 0; i < b.heights.length; i++) if (b.heights[i] < m) m = b.heights[i];
    e.minH = Number.isFinite(m) ? m : undefined;
    const g = new THREE.Group();
    g.name = e.key;
    const add = (arr: MeshArrays, mat: THREE.Material, cast: boolean, uv = true, name?:string) => {
      const geo = geometry(arr, uv);
      if (!geo) return;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      if(name){mesh.name=name;if((name==="surface-road"||name==="pilot-sidewalk"))mesh.userData.surfaceRoad=true;}
      g.add(mesh);
    };
    // Terrain with this tile's painted land cover
    const tgeo = geometry(b.terrain);
    if (tgeo) {
      let tmat: THREE.MeshStandardMaterial;
      if (b.groundImage) {
        const tx = new THREE.Texture(b.groundImage);
        tx.flipY = false;
        tx.colorSpace = THREE.SRGBColorSpace;
        tx.anisotropy = Math.min(this.aniso,this.photoBudget.anisotropy);
        tx.needsUpdate = true;
        tmat = new THREE.MeshStandardMaterial({ map: tx, roughness: 1 });
      } else tmat = new THREE.MeshStandardMaterial({ color: "#97a771", roughness: 1 });
      const tm = new THREE.Mesh(tgeo, tmat);
      tm.name = "terrain";
      tm.receiveShadow = true;
      tm.userData.own = true;
      tm.matrixAutoUpdate = false;
      g.add(tm);
    }
    for (const m of ROAD_MATS) { add(b.roads[m], this.mats.roads[m], false); add(b.surfaceRoads[m],this.mats.roads[m],false,true,"surface-road"); }
    add(b.streetPilot, this.mats.stone, false, true, "pilot-sidewalk");
    add(b.pilotFacades, this.pilotWall, true, true, "pilot-facade-relief");
    add(b.pilotGlazing,this.pilotGlass,false,true,"pilot-facade-glazing");
    add(b.walls, this.mats.walls, true,true,"facade-wall");
    for (const w of b.groundWalls) add(w.arrays, this.groundMaterial(w.key), true,true,"facade-wall");
    if (b.stationAtlas && b.stationSigns.pos.length) {
      const geo = geometry(b.stationSigns);
      if (geo) {
        const tx = new THREE.Texture(b.stationAtlas);
        tx.flipY = false;
        tx.colorSpace = THREE.SRGBColorSpace;
        tx.anisotropy = this.aniso;
        tx.needsUpdate = true;
        const sm = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
        sm.userData.own = true;
        sm.matrixAutoUpdate = false;
        g.add(sm);
      }
    }

    add(b.plainWalls, this.mats.stone, true,true,"facade-wall");
    add(b.roofs, this.mats.roofs, true, false,"photo-roofs");
    const roofMesh=g.getObjectByName("photo-roofs") as THREE.Mesh|undefined;
    if(roofMesh){const p=roofMesh.geometry.getAttribute("position"),uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){uv[i*2]=p.getX(i);uv[i*2+1]=p.getZ(i);}roofMesh.geometry.setAttribute("uv",new THREE.BufferAttribute(uv,2));}

    const n = b.trees.length / 6;
    if (n > 0) {
      // Un seul type d'arbre : le sapin. Deux essences coûtaient un InstancedMesh de plus par
      // tuile (matrices + couleurs) pour un détail invisible à distance en survol.
      // En survol on ne construit pas les troncs : invisible d'en haut, un InstancedMesh de
      // moins par tuile sur les 40 tuiles de la couronne.
      const withTrunk = !this.hideTrees;
      const trunks = withTrunk ? new THREE.InstancedMesh(trunkGeo, this.mats.trunk, n) : null;
      const tier=canopyTier(this.canopyMode,this.canopyLevel,e.lod,this.hideTrees);
      const conifer=new THREE.InstancedMesh(canopyGeometry("conifer",tier),this.mats.leaves,n);
      const leafy=new THREE.InstancedMesh(canopyGeometry("leafy",tier),this.mats.leaves,n);
      conifer.userData.canopy="conifer";leafy.userData.canopy="leafy";
      const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),p=new THREE.Vector3();
      let nc=0,nl=0;
      for(let i=0;i<n;i++){
        const x=b.trees[i*6],y=b.trees[i*6+1],z=b.trees[i*6+2],sc=b.trees[i*6+3],kind=b.trees[i*6+4],sh=b.trees[i*6+5];
        if(trunks){m4.compose(p.set(x,y,z),q.identity(),s.set(sc,3.8*sc,sc));trunks.setMatrixAt(i,m4);}
        q.setFromAxisAngle(new THREE.Vector3(0,1,0),sh*Math.PI*2);
        if(kind===1){
          m4.compose(p.set(x,y+1.4*sc,z),q,s.set(sc*1.9,sc*2.7,sc*1.9));conifer.setMatrixAt(nc,m4);conifer.setColorAt(nc++,CONIFER[Math.min(CONIFER.length-1,Math.floor(sh*CONIFER.length))]);
        }else{
          m4.compose(p.set(x,y+2.6*sc,z),q,s.set(sc*(2.0+.6*sh),sc*(1.85+.5*(1-sh)),sc*(1.8+.4*sh)));leafy.setMatrixAt(nl,m4);leafy.setColorAt(nl++,LEAFY[Math.min(LEAFY.length-1,Math.floor(sh*LEAFY.length))]);
        }
      }
      conifer.count=nc;leafy.count=nl;
      for(const im of trunks?[trunks,conifer,leafy]:[conifer,leafy]){
        if(im.count===0){im.dispose();continue;}
        // Pas d'ombre portée : c'était la vraie dépense GPU des arbres (passes d'ombre par tuile).
        im.castShadow = false;
        im.receiveShadow = true;
        im.computeBoundingSphere();
        im.userData.tree = true;
        g.add(im);
      }
    }

    // Éclairage nocturne uniquement sur les bâtiments publics (églises, châteaux, mairies, gares, écoles…)
    const nm = Math.floor(b.monuments.length / 4);
    if (nm > 0) {
      const mPools = new THREE.InstancedMesh(poolGeo, this.monumentPool, nm);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pt = new THREE.Vector3();
      for (let i = 0; i < nm; i++) {
        const mx = b.monuments[i * 4], my = b.monuments[i * 4 + 1], mz = b.monuments[i * 4 + 2], rad = b.monuments[i * 4 + 3];
        const k = rad / 6.5;
        m4.compose(pt.set(mx, my + 0.15, mz), q, sc.set(k, 1, k));
        mPools.setMatrixAt(i, m4);
      }
      mPools.computeBoundingSphere();
      mPools.renderOrder = 3;
      g.add(mPools);
    }
    const o = this.origin;
    e.bounds = {
      minx: (e.x - o.gx0) * o.mpt, minz: (e.y - o.gy0) * o.mpt,
      maxx: (e.x + 1 - o.gx0) * o.mpt, maxz: (e.y + 1 - o.gy0) * o.mpt,
    };
    g.visible = this.hiddenSurveyKey !== e.key;
    e.group = g;
    e.build = b;
    this.stitchEdges(e);
    this.scene.add(g);
    this.onTileAttached?.();
  }

  /** Soude les bords du maillage terrain avec les 4 tuiles voisines déjà chargées (0,00 m de marche). */
  private stitchEdges(e: Entry) {
    const b = e.build;
    const mesh = e.group?.getObjectByName("terrain") as THREE.Mesh | undefined;
    if (!b || !mesh) return;
    const s = b.hSize, n = s - 1;
    if (s < 2) return;
    const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!pos) return;
    const arr = pos.array as Float32Array;
    let changed = false;

    const syncEdge = (nx: number, ny: number, edge: "W" | "E" | "N" | "S") => {
      const nb = this.tiles.get(tileKey(nx, ny))?.build;
      if (!nb || nb.hSize !== s) return;
      for (let k = 0; k < s; k++) {
        const myIdx = edge === "W" ? k * s : edge === "E" ? k * s + n : edge === "N" ? k : n * s + k;
        const nbIdx = edge === "W" ? k * s + n : edge === "E" ? k * s : edge === "N" ? n * s + k : k;
        const h = nb.heights[nbIdx];
        if (Math.abs(b.heights[myIdx] - h) > 1e-4) {
          b.heights[myIdx] = h;
          changed = true;
        }
      }
    };
    syncEdge(e.x - 1, e.y, "W");
    syncEdge(e.x + 1, e.y, "E");
    syncEdge(e.x, e.y - 1, "N");
    syncEdge(e.x, e.y + 1, "S");
    if (!changed) return;

    // Met à jour les sommets de bord de la grille (cellules 0..n-1, 6 sommets par cellule)
    const setCell = (i: number, j: number) => {
      const base = (j * n + i) * 18;
      const h00 = b.heights[j * s + i], h01 = b.heights[(j + 1) * s + i];
      const h10 = b.heights[j * s + i + 1], h11 = b.heights[(j + 1) * s + i + 1];
      arr[base + 1] = h00; arr[base + 4] = h01; arr[base + 7] = h10;
      arr[base + 10] = h10; arr[base + 13] = h01; arr[base + 16] = h11;
    };
    for (let k = 0; k < n; k++) {
      setCell(k, 0); setCell(k, n - 1);
      setCell(0, k); setCell(n - 1, k);
    }
    pos.needsUpdate = true;
  }

  private unload(e: Entry) {
    if(this.photoJob?.entry===e)this.photoJob.ctrl.abort();
    this.restorePhoto(e);this.photoRetry.delete(e);
    if (!e.group) return;
    this.scene.remove(e.group);
    e.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      else if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (o.userData.own) {
          const m = o.material as THREE.MeshStandardMaterial;
          (m.map?.image as ImageBitmap | undefined)?.close?.();
          m.map?.dispose();
          m.dispose();
        }
      }
    });
    e.group = undefined;
    e.build = undefined;
  }

  // Explicitly calibrated facade previews. The texture lives only with its loaded tile.
  applyFacade(camera:THREE.Camera,canvas:HTMLCanvasElement,photo:{lat:number;lon:number;author:string;license:string}){
    camera.updateMatrixWorld(true);
    const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),camera);ray.far=45;
    const walls:THREE.Mesh[]=[];
    for(const e of this.tiles.values())if(e.group?.visible)for(const child of e.group.children)if(child instanceof THREE.Mesh&&child.name==="facade-wall"){child.updateMatrixWorld(true);walls.push(child);}
    const hit=ray.intersectObjects(walls,false)[0];if(!hit||hit.faceIndex==null)throw Error("Visez une façade proche en vue piéton première personne");
    const mesh=hit.object as THREE.Mesh,p=mesh.geometry.getAttribute("position"),start=Math.floor(hit.faceIndex/2)*6;
    if(mesh.geometry.index||start+5>=p.count)throw Error("Mur non calibrable");
    const v=Array.from({length:6},(_,i)=>new THREE.Vector3().fromBufferAttribute(p,start+i));
    const a=v[0],b=v[2],d=v[4],c=v[1],horizontal=b.clone().sub(a),vertical=d.clone().sub(a);
    if(Math.abs(horizontal.y)>.03||Math.hypot(vertical.x,vertical.z)>.03||horizontal.length()<1||vertical.y<1||c.distanceTo(b.clone().add(vertical))>.05||v[3].distanceTo(a)>.05||v[5].distanceTo(c)>.05)throw Error("Cette surface n’est pas une façade rectangulaire");
    const centre=a.clone().add(b).multiplyScalar(.5).applyMatrix4(mesh.matrixWorld),source=lonLatToWorld(this.origin,photo.lat,photo.lon);
    if(!Number.isFinite(source.x+source.z)||Math.hypot(source.x-centre.x,source.z-centre.z)>70)throw Error("Photo trop éloignée du mur visé");
    const group=mesh.parent;if(!group)throw Error("Tuile indisponible");
    const key=mesh.uuid+":"+start;
    const previous=group.children.find(o=>o.userData.facadeKey===key) as THREE.Mesh|undefined;
    if(previous){group.remove(previous);previous.geometry.dispose();const m=previous.material as THREE.MeshStandardMaterial;m.map?.dispose();m.dispose();}
    const existing=group.children.filter(o=>o.userData.facadeKey);if(existing.length>=8)throw Error("Limite de huit façades photographiques par tuile");
    const normal=new THREE.Vector3().crossVectors(c.clone().sub(a),b.clone().sub(a)).normalize();
    const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(v.flatMap(p=>p.clone().addScaledVector(normal,.025).toArray()),3));geo.setAttribute("uv",new THREE.Float32BufferAttribute([1,0,0,1,0,0,1,0,1,1,0,1],2));geo.computeVertexNormals();
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=Math.min(4,this.aniso);
    const overlay=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map,roughness:.88,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));overlay.receiveShadow=true;overlay.userData={own:true,facadeKey:key,author:photo.author,license:photo.license};group.add(overlay);
  }

  private near(x: number, z: number, pad: number) {
    const out: TileBuild[] = [];
    for (const e of this.tiles.values()) {
      if (!e.build || !e.bounds) continue;
      const b = e.bounds;
      if (x >= b.minx - pad && x <= b.maxx + pad && z >= b.minz - pad && z <= b.maxz + pad) out.push(e.build);
    }
    return out;
  }

  /** Index of the building footprint containing (x,z), or null. Returns its bounding box radius. */
  buildingAt(x: number, z: number): { r: number; cx: number; cz: number } | null {
    for (const b of this.near(x, z, 80)) {
      const nb = b.fpBoxes.length / 4;
      for (let i = 0; i < nb; i++) {
        const minx = b.fpBoxes[i * 4], minz = b.fpBoxes[i * 4 + 1], maxx = b.fpBoxes[i * 4 + 2], maxz = b.fpBoxes[i * 4 + 3];
        if (x < minx || x > maxx || z < minz || z > maxz) continue;
        const s = b.fpStarts[i], end = b.fpStarts[i + 1];
        let inside = false;
        for (let a = s, c = end - 1; a < end; c = a++) {
          const xi = b.fpCoords[a * 2], zi = b.fpCoords[a * 2 + 1], xj = b.fpCoords[c * 2], zj = b.fpCoords[c * 2 + 1];
          if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        }
        if (inside) return { r: Math.hypot(maxx - minx, maxz - minz) / 2, cx: (minx + maxx) / 2, cz: (minz + maxz) / 2 };
      }
    }
    return null;
  }

  /** Vrai si un tronc se trouve à moins de 0,6 m : en forêt on slalome entre les arbres. */
  trunkAt(x: number, z: number): boolean {
    for (const b of this.near(x, z, 8)) {
      const t = b.trees, n = t.length / 6;
      for (let i = 0; i < n; i++) {
        const dx = x - t[i * 6], dz = z - t[i * 6 + 2];
        if (dx * dx + dz * dz < 0.36) return true;
      }
    }
    return false;
  }

  trafficNear(x:number,z:number,radius:number):Float32Array[]{return this.near(x,z,radius).flatMap(b=>b.trafficSegments?[b.trafficSegments]:[]);}

  streetAt(x: number, z: number): string | null {
    let best = 28, name: string | null = null;
    for (const b of this.near(x, z, 30)) {
      const s = b.nameSegs;
      for (let i = 0; i < s.length; i += 5) {
        const ax = s[i], az = s[i + 1], bx = s[i + 2], bz = s[i + 3];
        const dx = bx - ax, dz = bz - az;
        const l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
        if (d < best) { best = d; name = b.nameList[s[i + 4]]; }
      }
    }
    return name;
  }

  nearestPoi(x: number, z: number): { poi: WorldPoi; d: number } | null {
    let best: { poi: WorldPoi; d: number } | null = null;
    for (const b of this.near(x, z, 150)) {
      for (const p of b.pois) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < 150 && (!best || d < best.d)) best = { poi: p, d };
      }
    }
    return best;
  }

  /** Villes et villages proches, pour les étiquettes affichées en vue aérienne. */
  placesNear(x: number, z: number, radius: number): (WorldPlace & { d: number })[] {
    const out: (WorldPlace & { d: number })[] = [];
    for (const b of this.near(x, z, radius)) {
      for (const p of b.places ?? []) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d <= radius) out.push({ ...p, d });
      }
    }
    // les lieux les plus notables d'abord (rank 1 = métropole), puis les plus proches
    out.sort((a, c) => a.rank - c.rank || a.d - c.d);
    return out;
  }

  /** A street point 15–120 m from a building with a clear line of sight to it (no other house in between). */
  viewpointOf(x: number, z: number, target: { cx: number; cz: number; r: number }): { x: number; z: number } | null {
    const cands: { x: number; z: number; d: number }[] = [];
    for (const b of this.near(x, z, 200)) {
      const s = b.spawnPts;
      for (let i = 0; i < s.length; i += 2) {
        const d = Math.hypot(s[i] - x, s[i + 1] - z);
        if (d >= target.r + 12 && d <= target.r + 120) cands.push({ x: s[i], z: s[i + 1], d });
      }
    }
    cands.sort((a, b) => a.d - b.d);
    let tested = 0;
    for (const c of cands) {
      if (this.buildingAt(c.x, c.z)) continue;
      if (++tested > 60) break;
      const steps = Math.ceil(c.d / 2);
      let clear = true;
      for (let k = 1; k < steps; k++) {
        const px = c.x + ((x - c.x) * k) / steps, pz = c.z + ((z - c.z) * k) / steps;
        const hit = this.buildingAt(px, pz);
        if (!hit) continue;
        if (Math.abs(hit.cx - target.cx) < 0.01 && Math.abs(hit.cz - target.cz) < 0.01) break; // reached the target
        clear = false;
        break;
      }
      if (clear) return { x: c.x, z: c.z };
    }
    return null;
  }

  /** A walkable street point near (x,z), at least `minD` metres away. */
  spawnNear(x: number, z: number, minD: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null, bd = Infinity;
    for (const b of this.near(x, z, 200)) {
      const s = b.spawnPts;
      for (let i = 0; i < s.length; i += 2) {
        const d = Math.hypot(s[i] - x, s[i + 1] - z);
        if (d >= minD && d < bd && !this.buildingAt(s[i], s[i + 1])) { bd = d; best = { x: s[i], z: s[i + 1] }; }
      }
    }
    return best;
  }

  grid(cx: number, cy: number, r = 2): TileStatus[] {
    const out: TileStatus[] = [];
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const e = this.tiles.get(tileKey(cx + dx, cy + dy));
        out.push(e ? (e.status === "loading" && e.anticipated ? "anticipated" : e.status) : "none");
      }
    return out;
  }

  counts() {
    let ready = 0, loading = 0, queued = 0, anticipated = 0, buildings = 0;
    for (const e of this.tiles.values()) {
      if (e.status === "ready") { ready++; buildings += e.build?.stats.buildings ?? 0; }
      else if (e.status === "loading") loading++;
      else if (e.status === "queued") queued++;
      if (e.anticipated && e.status !== "ready" && e.status !== "error") anticipated++;
    }
    return { ready, loading, queued, anticipated, buildings };
  }
}
