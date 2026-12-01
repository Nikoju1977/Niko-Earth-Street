import {cameraClearance} from "./immersionPolicy";
import {CarHeadlights,nextHeadlightMode,type HeadlightMode} from "./carHeadlights";
// Three.js engine: daylight scene, first-person walk + fly controls, streaming world.
import * as THREE from "three";
import { stick, damping, renderBudget, visualBudget, type GraphicsMode } from "./motion";
import { driveCar, initialDrive } from "./car";
import {newDamage,impact,tickDamage,health,driveFactor,repairDamage,type ImpactKind} from "./carDamage";
import { verticalFlight, approach, FLIGHT_MAX_MS, type FlightState, type FlightPhase } from "./carFlight";
import { MuscleCar } from "./MuscleCar";
import {GarageStage} from "./GarageStage";
import {RaveStadium} from "./RaveStadium";
import {normalizeSpectrum,quietSpectrum,type Spectrum} from "./psyAudio";
import {loadGarage,normalizeGarage,type GarageProfile} from "./garageProfile";
import { Walker } from "./Walker";
import { loadAvatar, normalizeAvatar, prefersReferenceAvatar, type AvatarProfile } from "./avatarProfile";
import { Atmosphere } from "./Atmosphere";
import { ContactPatch } from "./ContactPatch";
import { Traffic } from "./Traffic";
import { RemoteAvatars } from "./RemoteAvatars";
import { Interior } from "./Interior";
import {validHome,validDensePoints,type HomeModel} from "./homeModel";
import {validLocalMesh,type LocalMesh} from "./localMesh";
import {appendMeasuredPatch} from "./MeasuredPatch";
import {archiveGroup,restoreGroup,disposeArchiveGroup} from "./SceneArchiveRender";
import type {SceneArchive} from "./sceneArchive";
import {SectorStreamer} from "./SectorStreamer";
import type {Pose,V3} from "./meshStitch";
import {validAppearance,type LocalAppearance} from "./photoMesh";
import {validFix,validPhotos,type Fix,type Photos} from "./realityFix";
import {footprint,validCalibration,horizontalDistance,verticalAnchor,verticalPlacement,type VerticalAnchor,type Calibration} from "./realityGeoref";
import type { RemotePlayer } from "./connect";
import { nextQuality, sampleFrame, type FrameWindow } from "./adaptiveQuality";
import { SurveyLayer } from "./SurveyLayer";
import { StreetLayer } from "./StreetLayer";
import { WORLD_LOOKS, withSceneExposure, type WorldLook } from "./worldLook";
import { createMaterials, type Materials } from "./materials";
import { sweepWalk, stepJump, initialJump } from "./walkPhysics";
import { TileManager, type TileStatus } from "./TileManager";
import { lonLatToWorld, makeOrigin, tileKey, worldToLonLat } from "./geo";
import { fallbackWeather, fetchLiveWeather, refreshSolar, weatherZoneKey, weatherRefreshDue, manualAtmosphere, normalizeManual, DEFAULT_MANUAL, type ManualAtmosphere, type LiveWeather } from "./weather";
import { WeatherFx } from "./weatherFx";
import { OverlayLayer, type GeoJSONInput, type PinHandle, type PinOptions, type TrackHandle, type TrackOptions } from "./overlays";

export type Mode = "walk" | "car" | "fly";
export type TimeOfDay = "manual" | "live" | "morning" | "noon" | "golden" | "dusk" | "night";
export type TeleportPhase = "leaving" | "loading" | "arriving" | "done";

export interface MoveEvent {
  lat: number;
  lon: number;
  heading: number;
  altitude: number;
  elevation: number;
  speedKmh: number;
  mode: Mode;
}

export interface HudState {
  raveStadium?:boolean;
  ravePosition?:{lat:number;lon:number};
  indoors?:boolean;
  privateHome?:boolean;
  photoRoom?:boolean;
  depthRoom?:boolean;
  scanPhotoIncomplete?:boolean;
  worldScan?:boolean;
  worldScanVisible?:boolean;
  worldScanGeoreferenced?:boolean;
  worldScanAccuracy?:number;
  engineRpm?:number;
  gear?:number;
  tractionSlip?:number;
  carThrottle?:number;
  carHealth?:number;
  headlightMode?:HeadlightMode;
  carImpactSpeed?:number;
  carImpactCount?:number;
  carImpactKind?:ImpactKind;
  carShock?:number;
  carDisabled?:boolean;
  trafficCars?:number;
  trafficPeople?:number;
  carFlight?:FlightPhase;
  carFlightHeight?:number;
  carVerticalSpeed?:number;
  lat: number;
  lon: number;
  heading: number;
  speedKmh: number;
  altitude: number;
  elevation: number;
  mode: Mode;
  street: string | null;
  poi: { name: string; kind: string; d: number } | null;
  grid: TileStatus[];
  ready: number;
  loading: number;
  queued: number;
  anticipated: number;
  buildings: number;
  fps: number;
  locked: boolean;
  tile: string;
  weatherLabel: string | null;
  weatherMode?:TimeOfDay;
  weatherSource?:LiveWeather["source"];
  weatherTemp?:number;
  weatherWind?:number;
  photoSource?: string;
  surveySource?: string;
  streetSource?: string;
  isNight: boolean;
}

export interface EngineCallbacks {
  onHud: (s: HudState) => void;
  onTeleport: (phase: TeleportPhase, label: string) => void;
  onError: (msg: string) => void;
  onLockChange: (locked: boolean) => void;
}

const EYE = 1.75;
const CAR_EYE = 1.35;
type SkyPreset = { elev: number; az: number; sun: string; sunI: number; sky: string; gnd: string; hemiI: number; top: string; horizon: string; exposure: number; lantern: number };
const TIMES: Record<Exclude<TimeOfDay, "live" | "manual">, SkyPreset> = {
  morning: { elev: 22, az: 110, sun: "#fff0d8", sunI: 2.7, sky: "#c4dcf2", gnd: "#8a8466", hemiI: 1.9, top: "#5a92d4", horizon: "#d6e4ee", exposure: 1.0, lantern: 0.25 },
  noon: { elev: 58, az: 175, sun: "#ffffff", sunI: 3.0, sky: "#cfe3f7", gnd: "#8f8a6e", hemiI: 2.0, top: "#3d7dd0", horizon: "#c3dbef", exposure: 0.95, lantern: 0.2 },
  golden: { elev: 9, az: 252, sun: "#ffc386", sunI: 2.5, sky: "#f0d2b0", gnd: "#6e5a48", hemiI: 1.5, top: "#5b7fb6", horizon: "#f5c99c", exposure: 1.05, lantern: 1.2 },
  dusk: { elev: 2.5, az: 285, sun: "#ff9868", sunI: 1.3, sky: "#9a96bd", gnd: "#3f3a40", hemiI: 1.1, top: "#2b3d6a", horizon: "#e59b7c", exposure: 1.15, lantern: 3.2 },
  night: { elev: -18, az: 330, sun: "#8fb0e8", sunI: 0.35, sky: "#1a2847", gnd: "#10141c", hemiI: 0.55, top: "#050914", horizon: "#141f38", exposure: 1.05, lantern: 5.0 },
};

export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private sectorStreamer=new SectorStreamer(this.scene);
  private camera: THREE.PerspectiveCamera;
  private mats: Materials;
  private tiles: TileManager;
  private survey: SurveyLayer;
  private streetMesh: StreetLayer;
  private raveLight=new THREE.DirectionalLight(0xe063d7,0);
  private raveTarget=0;
  private raveSpectrum=quietSpectrum();
  private sun = new THREE.DirectionalLight();
  private hemi = new THREE.HemisphereLight();
  private atmosphere: Atmosphere;
  private contactPatch:ContactPatch;
  private traffic:Traffic;
  private remotes:RemoteAvatars;
  private interior:Interior|null=null;
  inspectRadioPosition(point:[number,number,number],uncertainty:number){const mesh=this.lastMeasured?.mesh;if(!mesh||!point.every(Number.isFinite)||!Number.isFinite(uncertainty)||uncertainty<0)return null;const p=new THREE.Vector3(...point),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),closest=new THREE.Vector3(),tri=new THREE.Triangle(a,b,c);let distance=Infinity;for(const f of mesh.faces){a.fromArray(mesh.vertices[f[0]]);b.fromArray(mesh.vertices[f[1]]);c.fromArray(mesh.vertices[f[2]]);tri.closestPointToPoint(p,closest);distance=Math.min(distance,p.distanceTo(closest));}return Number.isFinite(distance)?{distance,ambiguous:distance<=uncertainty}:null;}
  setRfOverlay(samples:import("./rfFusion").RfSample[]){return this.privateHome&&!!this.interior?.setRfOverlay(samples);}
  clearRfOverlay(){this.interior?.clearRfOverlay();}
  private privateHome=false;
  private photoRoom=false;
  private depthRoom=false;
  private lastMeasured:{model:HomeModel;mesh:LocalMesh|undefined;spawn:[number,number,number];look:{yaw:number;pitch:number};appearance?:LocalAppearance;photoQuality?:{coverage:number;complete:boolean};densePoints?:number[][]}|null=null;
  private stitchRevision=0;
  private worldScan:{lat:number;lon:number;yaw:number;offsetX:number;offsetZ:number;object:THREE.Group;key:string;floorOffset?:number;accuracy?:number}&VerticalAnchor|null=null;
  private photoFix:Fix|null=null;
  private geoFootprint:{fix:Fix;calibration:Calibration;width:number;depth:number;height:number}|null=null;
  private geoOutline:THREE.LineLoop|null=null;
  private geoOutlineKey="";
  private outsideLook:{yaw:number;pitch:number}|null=null;
  private cloudCover=.32;
  private sunSprite: THREE.Sprite;
  private weatherFx: WeatherFx;
  private timeMode: TimeOfDay = "live";
  private manualWeather=DEFAULT_MANUAL;
  private manualLabel:string|null=null;
  private manualZone="";
  private worldLook: WorldLook = "cinema";
  private lastSky: { preset: SkyPreset; showSun: boolean } | null = null;

  setWorldLook(look: WorldLook) {
    this.worldLook = look;
    if (this.lastSky) this.applySkyPreset(this.lastSky.preset, this.lastSky.showSun);
  }
  private liveWeather: LiveWeather | null = null;
  private weatherZone = "";
  private weatherRequest:AbortController|null=null;
  private weatherLast=0;
  private solarLast=0;
  private baseSunI = 2.7;
  private fogFactor = 1;
  private nightStrength = 0;
  private streetLights: THREE.PointLight[] = [];
  private sunDir = new THREE.Vector3();
  private container: HTMLElement;
  private cb: EngineCallbacks;
  private raf = 0;
  private clock = new THREE.Clock();
  private keys = new Set<string>();
  private analog = {x:0,y:0};
  private lookSensitivity = 1;
  private walkSpeed = 1.8;
  private walkJump={...initialJump};
  private bobEnabled = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private graphicsMode: GraphicsMode = "auto";
  private viewFov = 70;
  private coarse = window.matchMedia("(pointer: coarse)").matches;
  private yaw = 0;
  private pitch = 0;
  private vel = new THREE.Vector3();
  private mode: Mode = "walk";
  private muscleCar=new MuscleCar();
  private headlightMode:HeadlightMode="auto";
  private headlights=new CarHeadlights();
  private garageStage:GarageStage|null=null;
  private stadium:RaveStadium|null=null;
  private stadiumLook:{yaw:number;pitch:number}|null=null;
  private stadiumPlayers:RemotePlayer[]=[];
  private walker=new Walker();
  private referenceAvatarRequest=0;
  private referenceAvatarChoice:"auto"|"manual"|"procedural"="auto";
  private referenceAvatarLoading=false;
  private referenceAvatarReady=false;
  private walkThirdPerson=true;
  private walkCameraReady=false;
  private walkCamera=new THREE.PerspectiveCamera(65,1,.1,14000);
  private walkDesired=new THREE.Vector3();
  private walkTarget=new THREE.Vector3();
  private walkLook=new THREE.Vector3();
  private walkDistance=3.6;
  private avatarHeight=1.75;
  private walkShoulder=0.45;
  private chaseCamera=new THREE.PerspectiveCamera(65,1,.2,14000);
  private chaseReady=false;
  private chaseView=true;
  private chaseTarget=new THREE.Vector3();
  private chaseDesired=new THREE.Vector3();
  private drivetrain={...initialDrive};
  private flight:FlightState|null=null;
  private damage=newDamage();
  private carSpeed=0;
  private carSteer=0;
  private targetY = EYE; // desired height above ground (fly)
  private agl = EYE; // camera height above the real terrain
  private ground = 0; // smoothed terrain elevation under the camera
  private groundPlane!: THREE.Mesh;
  private bob = 0;
  private lastHud = 0;
  private lastStream = 0;
  private lastStreet = 0;
  private street: string | null = null;
  private poi: HudState["poi"] = null;
  private frameWindow:FrameWindow={start:-1,frames:0};
  private fps = 0;
  private quality = 0; // 0 = best … 4 = lightest (adaptive)
  private goodSeconds = 0;
  private slowSeconds = 0;
  private busy = false;
  private anim: { from: number; to: number; t0: number; dur: number; resolve: () => void } | null = null;
  private drag: { id:number; x: number; y: number; moved: number; type:string } | null = null;
  private disposed = false;
  private cleanup: Array<() => void> = [];
  private overlays: OverlayLayer;
  private moveListeners = new Set<(e: MoveEvent) => void>();

  constructor(container: HTMLElement, cb: EngineCallbacks, start: { lat: number; lon: number }) {
    this.container = container;
    this.cb = cb;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(renderBudget(container.clientWidth,container.clientHeight,window.devicePixelRatio,this.graphicsMode,0,this.coarse).ratio);
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.dataset.testid = "threejs-viewport-canvas";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(this.viewFov, Math.max(1,container.clientWidth) / Math.max(1,container.clientHeight), 0.2, 14000);
    this.camera.rotation.order = "YXZ";
    this.camera.position.set(0, EYE, 0);
    this.chaseCamera.aspect=this.camera.aspect;this.chaseCamera.updateProjectionMatrix();
    this.walkCamera.aspect=this.camera.aspect;this.walkCamera.updateProjectionMatrix();
    const avatar=loadAvatar();this.walker.setProfile(avatar);this.avatarHeight=avatar.height;
    if(!prefersReferenceAvatar(avatar))this.referenceAvatarChoice="procedural";
    this.scene.add(this.muscleCar.group,this.walker.group);
    this.muscleCar.group.add(this.headlights.group);
    this.muscleCar.setGarage(loadGarage());

    this.mats = createMaterials(this.renderer.capabilities.getMaxAnisotropy());

    // Lights
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.coarse?1024:2048, this.coarse?1024:2048);
    const sc = this.sun.shadow.camera;
    sc.left = -120; sc.right = 120; sc.top = 120; sc.bottom = -120; sc.near = 1; sc.far = 900;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.075;
    this.sun.shadow.radius=2;
    this.scene.add(this.sun, this.sun.target, this.hemi,this.raveLight,this.raveLight.target);

    // Sky dome + sun disc
    this.atmosphere=new Atmosphere(this.renderer,this.scene,this.coarse);
    this.contactPatch=new ContactPatch(this.scene);
    this.traffic=new Traffic(this.scene);
    this.remotes=new RemoteAvatars(this.scene);
    const sunCanvas = document.createElement("canvas");
    sunCanvas.width = sunCanvas.height = 128;
    const g = sunCanvas.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,245,1)");
    grad.addColorStop(0.18, "rgba(255,246,220,0.95)");
    grad.addColorStop(0.4, "rgba(255,220,170,0.25)");
    grad.addColorStop(1, "rgba(255,210,160,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const sunTex = new THREE.CanvasTexture(sunCanvas);
    sunTex.colorSpace = THREE.SRGBColorSpace;
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false, transparent: true }));
    this.sunSprite.scale.set(230, 230, 1);
    this.scene.add(this.sunSprite);

    // Ground
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80000, 80000), this.mats.ground);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.groundPlane = ground;
    this.scene.add(ground);

    this.scene.fog = new THREE.Fog("#c3dbef", 180, 1700);
    this.weatherFx = new WeatherFx(this.scene);
    this.weatherFx.setSpriteClouds(false);
    // 6 lumières chaudes recyclées sur les lampadaires les plus proches de la caméra la nuit
    for (let i = 0; i < 6; i++) {
      const pl = new THREE.PointLight("#ffb65c", 0, 32, 1.5);
      this.scene.add(pl);
      this.streetLights.push(pl);
    }

    this.tiles = new TileManager(this.scene, this.mats, makeOrigin(start.lat, start.lon), this.renderer.capabilities.getMaxAnisotropy());
    this.survey = new SurveyLayer(this.scene,(key,hide)=>this.tiles.setSurveyHidden(key,hide));
    this.streetMesh = new StreetLayer(this.scene);
    this.tiles.onError = (m) => this.cb.onError(m);
    this.overlays = new OverlayLayer(
      this.scene,
      () => this.tiles.origin,
      (x, z) => this.tiles.heightAt(x, z) ?? this.ground,
    );
    this.tiles.onTileAttached = () => this.overlays.sync();
    this.setTimeOfDay("live");


    this.bindInput();
    const canvas=this.renderer.domElement;
    const lost=(event:Event)=>{event.preventDefault();this.contextLost=true;this.resetInput();this.cb.onError("Mémoire graphique indisponible. Le rendu est suspendu en attendant sa restauration.");};
    const restored=()=>{this.contextLost=false;this.renderFailed=false;this.quality=Math.max(this.quality,3);this.applyRenderBudget();this.clock.getDelta();};
    canvas.addEventListener("webglcontextlost",lost);canvas.addEventListener("webglcontextrestored",restored);this.cleanup.push(()=>{canvas.removeEventListener("webglcontextlost",lost);canvas.removeEventListener("webglcontextrestored",restored);});
    this.loop();
    if(this.walkThirdPerson)void this.ensureReferenceAvatar();
  }

  // ---------- public API ----------
  dispose() {
    this.disposed = true;
    this.weatherRequest?.abort();this.weatherRequest=null;
    cancelAnimationFrame(this.raf);
    this.cleanup.forEach((f) => f());
    this.moveListeners.clear();
    this.sectorStreamer.disable();
    this.overlays.dispose();
    this.weatherFx.dispose();
    this.atmosphere.dispose();this.contactPatch.dispose();this.traffic.dispose();this.remotes.clear();this.interior?.dispose();this.interior=null;this.clearWorldScan();this.lastMeasured=null;this.clearPrivateFootprint();
    const sunMat=this.sunSprite.material as THREE.SpriteMaterial;sunMat.map?.dispose();sunMat.dispose();
    this.streetMesh.dispose();
    this.survey.dispose();
    this.tiles.dispose();
    this.stadium?.dispose();this.stadium=null;
    this.garageStage?.dispose();this.garageStage=null;
    this.headlights.dispose();
    this.muscleCar.dispose();
    this.walker.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /** Navigate to any WGS84 coordinate. */
  goTo(lat: number, lon: number, opts?: { label?: string; instant?: boolean }) {
    return this.teleport(lat, lon, opts?.label ?? `${lat.toFixed(4)}, ${lon.toFixed(4)}`, opts?.instant ?? false);
  }

  /** Place a 3D marker pin anchored to real terrain elevation. */
  addPin(opts: PinOptions): PinHandle {
    return this.overlays.addPin(opts);
  }

  removePin(id: string) {
    this.overlays.removePin(id);
  }

  clearPins() {
    this.overlays.clearPins();
  }

  /** Render a GeoJSON (LineString/MultiLineString/Feature/FeatureCollection) or GPX XML track on the terrain. */
  addTrack(input: GeoJSONInput | string, opts?: TrackOptions): TrackHandle {
    return this.overlays.addTrack(input, opts);
  }

  removeTrack(id: string) {
    this.overlays.removeTrack(id);
  }

  clearTracks() {
    this.overlays.clearTracks();
  }

  /** Subscribe to position/heading updates. Returns an unsubscribe function. */
  onMove(listener: (e: MoveEvent) => void): () => void {
    this.moveListeners.add(listener);
    return () => { this.moveListeners.delete(listener); };
  }

  lockPointer() {
    if (window.matchMedia("(pointer: fine)").matches) {
      try {
        const p = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        p?.catch?.(() => undefined);
      } catch {
        /* pointer lock unavailable: drag-to-look still works */
      }
    }
  }

  toggleInterior(){
    if(this.interior){this.leaveInterior();return true;}
    if(this.busy||this.mode!=="walk"){this.cb.onError("Passez à pied et attendez la fin du chargement.");return false;}
    const p=this.camera.position;let near=false;
    for(const radius of [0,2,4,6,9,12]){for(let i=0;i<12;i++){const a=i*Math.PI/6;if(this.tiles.buildingAt(p.x+radius*Math.cos(a),p.z+radius*Math.sin(a))){near=true;break;}}if(near)break;}
    if(!near){this.cb.onError("Approchez-vous à moins de 12 m d’un bâtiment chargé.");return false;}
    this.outsideLook={yaw:this.yaw,pitch:this.pitch};this.resetInput();this.yaw=0;this.pitch=0;this.interior=new Interior();this.publish(true);return true;
  }
  openDepthRoom(model:HomeModel,mesh:LocalMesh|undefined,spawn:[number,number,number],look?:{yaw:number;pitch:number},appearance?:LocalAppearance,photoQuality?:{coverage:number;complete:boolean},densePoints?:number[][]){if(this.disposed||this.garageStage||this.stadium||this.scanPaused)return false;if(densePoints!==undefined&&(mesh||!validDensePoints(densePoints,model)))return false;if(appearance&&(!mesh||!validAppearance(mesh,appearance)))return false;if(!validHome(model)||(mesh?!validLocalMesh(mesh,model):model.points.length<50)||!spawn.every(Number.isFinite)||this.busy||this.mode!=="walk"||this.contextLost||this.renderFailed)return false;this.leaveInterior();this.outsideLook={yaw:this.yaw,pitch:this.pitch};this.resetInput();this.yaw=look&&Number.isFinite(look.yaw)?look.yaw:0;this.pitch=look&&Number.isFinite(look.pitch)?THREE.MathUtils.clamp(look.pitch,-1.45,1.45):0;this.interior=new Interior(model,mesh,undefined,spawn,appearance,densePoints);this.stitchRevision++;this.lastMeasured={model,mesh,spawn:[...spawn],look:{yaw:this.yaw,pitch:this.pitch},appearance,photoQuality,densePoints};this.privateHome=true;this.depthRoom=true;this.publish(true);return true;}
  openPrivateHome(model:HomeModel,mesh?:LocalMesh){if(this.disposed||this.garageStage||this.contextLost||this.renderFailed||this.stadium||!validHome(model)||(mesh&&!validLocalMesh(mesh,model))||this.busy||this.mode!=="walk")return false;this.leaveInterior();this.outsideLook={yaw:this.yaw,pitch:this.pitch};this.resetInput();this.yaw=0;this.pitch=0;this.interior=new Interior(model,mesh);this.privateHome=true;this.publish(true);return true;}
  openPhotoRoom(model:HomeModel,photos:Photos,fix:Fix|null){if(this.disposed||this.garageStage||this.contextLost||this.renderFailed||this.stadium||!validHome(model)||!validPhotos(photos)||(fix&&!validFix(fix))||this.busy||this.mode!=="walk")return false;this.leaveInterior();this.outsideLook={yaw:this.yaw,pitch:this.pitch};this.resetInput();this.yaw=0;this.pitch=0;this.interior=new Interior(model,undefined,photos);this.privateHome=true;this.photoRoom=true;this.photoFix=fix?{...fix}:null;this.publish(true);return true;}
  // Explicit private overlay at the current virtual player's position; no GPS claim and no upload.
  placeMeasuredGeoreferenced(fix:Fix,cal:Calibration,datumOffset?:number){
   const r=this.lastMeasured;
   if(!r||!validFix(fix)||Math.abs(fix.lat)>85||fix.accuracy>5||Date.now()-fix.time>60000||fix.time-Date.now()>5000||!validCalibration(cal,r.model.width,r.model.depth,r.model.height))return false;
   return this.placeMeasuredAroundPlayer({fix,cal,vertical:verticalAnchor(fix,cal,datumOffset)});
  }
  clearGeoreferencedScan(){if(this.worldScan?.accuracy!==undefined)this.clearWorldScan();}
  placeMeasuredAroundPlayer(anchor?:{fix:Fix;cal:Calibration;vertical?:VerticalAnchor}){const r=this.lastMeasured;if(!r||r.photoQuality?.complete===false||this.busy||this.mode!=="walk")return false;const p=this.camera.position,o=this.tiles.origin,ground=this.tiles.heightAt(p.x,p.z);if(!anchor&&(ground===null||!Number.isFinite(ground)))return false;
   this.clearWorldScan();const ll=anchor?anchor.fix:worldToLonLat(o,p.x,p.z),yaw=anchor?-anchor.cal.heading*Math.PI/180:(this.outsideLook?.yaw??this.yaw)-r.look.yaw,cs=Math.cos(yaw),sn=Math.sin(yaw);
   const object=new THREE.Group();object.name="private-measured-world-overlay";object.rotation.y=yaw;
   // Reuse measured geometry; this does not replace public map tiles or infer invisible surfaces.
   if(r.mesh){const m=r.mesh,g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(m.vertices.flat(),3));g.setIndex(m.faces.flat());g.computeVertexNormals();
    let material:THREE.Material|THREE.Material[];
    if(r.appearance){const a=r.appearance;g.setAttribute("uv",new THREE.Float32BufferAttribute(a.uv.flat(),2));material=a.images.map(image=>{const t=new THREE.CanvasTexture(image);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide,toneMapped:false});});const indices:number[]=[];for(let j=0;j<a.images.length;j++){const start=indices.length;for(let k=0;k<m.faces.length;k++)if(a.faceMaterial[k]===j)indices.push(...m.faces[k]);if(indices.length>start)g.addGroup(start,indices.length-start,j);}g.setIndex(indices);}
    else if(m.colors){const colors:number[]=[],c=new THREE.Color();for(const [red,green,blue] of m.colors){c.setRGB(red/255,green/255,blue/255,THREE.SRGBColorSpace);colors.push(c.r,c.g,c.b);}g.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});}
    else material=new THREE.MeshStandardMaterial({color:0xc2d8d0,side:THREE.DoubleSide,roughness:.9});
    object.add(new THREE.Mesh(g,material));
   }else{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute((r.densePoints??r.model.points).flat(),3));object.add(new THREE.Points(g,new THREE.PointsMaterial({color:0x70e2c7,size:.045}))); }
   const phoneX=anchor?anchor.cal.phoneX:r.spawn[0],phoneZ=anchor?anchor.cal.phoneZ:r.spawn[2];
   const offsetX=-(cs*phoneX+sn*phoneZ),offsetZ=-(-sn*phoneX+cs*phoneZ);
   this.scene.add(object);this.worldScan={lat:ll.lat,lon:ll.lon,yaw,offsetX,offsetZ,object,key:"",floorOffset:anchor?.cal.floorOffset,accuracy:anchor?.fix.accuracy,...anchor?.vertical};this.leaveInterior();this.updateWorldScan();this.publish(true);return true;}
  async enableSectorStreaming(){if(this.disposed)throw Error('Moteur fermé');await this.sectorStreamer.enable();}
  disableSectorStreaming(){this.sectorStreamer.disable();}
  sectorStreamingEnabled(){return this.sectorStreamer.active;}
  async snapshotMeasuredWorld(){
   const s=this.worldScan;if(!s)throw Error("Assemblez ou placez d’abord un décor mesuré.");
   const revision=this.stitchRevision;
   const archive=await archiveGroup(s.object,{lat:s.lat,lon:s.lon,yaw:s.yaw,offsetX:s.offsetX,offsetZ:s.offsetZ,floorOffset:s.floorOffset,accuracy:s.accuracy,groundEllipsoid:s.groundEllipsoid,verticalAccuracy:s.verticalAccuracy,mapGroundAltitude:s.mapGroundAltitude,datumOffset:s.datumOffset});
   if(revision!==this.stitchRevision)throw Error("Le décor a changé pendant la sauvegarde : recommencez.");
   return archive;
  }
  async restoreMeasuredWorld(archive:SceneArchive){
   if(this.busy||this.mode!=="walk"||this.contextLost||this.renderFailed)throw Error("Passez à pied et attendez la fin du chargement.");
   const revision=this.stitchRevision,object=await restoreGroup(archive);
   if(revision!==this.stitchRevision||this.busy||this.mode!=="walk"||this.contextLost||this.renderFailed){disposeArchiveGroup(object);throw Error("Restauration annulée : état du jeu modifié.");}
   this.clearWorldScan();this.stitchRevision++;this.lastMeasured=null;this.leaveInterior();
   this.scene.add(object);this.worldScan={...archive.anchor,object,key:""};this.updateWorldScan();this.publish(true);
   return {lat:archive.anchor.lat,lon:archive.anchor.lon};
  }
  getStitchPoints(){
   const s=this.worldScan,r=this.lastMeasured;if(!s||!r?.mesh)return null;
   const world:V3[]=[],scan:V3[]=[],seen=new Set<string>();
   let total=0;for(const child of s.object.children){if(!(child instanceof THREE.Mesh))return null;total+=child.geometry.getAttribute('position').count;}
   const step=Math.max(1,Math.ceil(total/10000));
   for(const child of s.object.children){if(!(child instanceof THREE.Mesh))continue;const p=child.geometry.getAttribute('position');for(let i=0;i<p.count;i+=step){const q:V3=[p.getX(i),p.getY(i),p.getZ(i)];const key=q.map(v=>Math.round(v*1000)).join(':');if(!seen.has(key)){seen.add(key);world.push(q);}}}
   const stride=Math.max(1,Math.ceil(r.mesh.vertices.length/10000));for(let i=0;i<r.mesh.vertices.length;i+=stride)scan.push([...r.mesh.vertices[i]] as V3);
   return {world,scan,revision:this.stitchRevision};
  }
  appendMeasuredScan(pose:Pose,expectedRevision?:number){
   if(expectedRevision!==undefined&&expectedRevision!==this.stitchRevision)throw Error('Le relevé a changé : rechargez les repères.');
   const s=this.worldScan,r=this.lastMeasured;
   if(!s||!r?.mesh||this.busy||this.mode!=="walk")throw Error("Placez d’abord un premier maillage, puis ouvrez le relevé suivant.");
   const result=appendMeasuredPatch(s.object,r.mesh,r.appearance,pose);this.stitchRevision++;
   this.leaveInterior();this.updateWorldScan();this.publish(true);return result;
  }
  clearWorldScan(){const s=this.worldScan;if(!s)return;this.stitchRevision++;this.scene.remove(s.object);s.object.traverse(child=>{if(child instanceof THREE.Mesh||child instanceof THREE.Points){child.geometry.dispose();for(const m of (Array.isArray(child.material)?child.material:[child.material])){const t=(m as THREE.MeshBasicMaterial).map;t?.dispose();m.dispose();}}});this.worldScan=null;this.publish(true);}
  eraseMeasuredScan(){this.clearWorldScan();this.lastMeasured=null;if(this.depthRoom)this.leaveInterior();}
  private updateWorldScan(){const origin=this.tiles.origin,player=worldToLonLat(origin,this.camera.position.x,this.camera.position.z);this.sectorStreamer.update({lat:player.lat,lon:player.lon,mobile:this.coarse,fps:this.fps,active:!!this.worldScan||!!this.interior||this.busy||this.mode==='fly',position:a=>{const p=lonLatToWorld(origin,a.lat,a.lon),y=verticalPlacement(a,this.tiles.heightAt(p.x,p.z));return y===null?null:new THREE.Vector3(p.x+a.offsetX,y,p.z+a.offsetZ);}});const s=this.worldScan;if(!s)return;const p=this.camera.position,o=this.tiles.origin,anchor=lonLatToWorld(o,s.lat,s.lon);if(horizontalDistance(s,worldToLonLat(o,p.x,p.z))>200){s.object.visible=false;return;}const y=verticalPlacement(s,this.tiles.heightAt(anchor.x,anchor.z));if(y===null){s.object.visible=false;return;}s.object.position.set(anchor.x+s.offsetX,y,anchor.z+s.offsetZ);s.object.visible=true;}
  getPhotoFix(){return this.photoFix?{...this.photoFix}:null;}
  setPrivateFootprint(fix:Fix,calibration:Calibration,model:HomeModel){if(!validFix(fix)||Math.abs(fix.lat)>85||fix.accuracy>5||!validHome(model)||!validCalibration(calibration,model.width,model.depth,model.height))return false;this.clearPrivateFootprint();this.geoFootprint={fix:{...fix},calibration:{...calibration},width:model.width,depth:model.depth,height:model.height};this.updatePrivateFootprint();return true;}
  clearPrivateFootprint(){if(this.geoOutline){this.scene.remove(this.geoOutline);this.geoOutline.geometry.dispose();(this.geoOutline.material as THREE.Material).dispose();this.geoOutline=null;}this.geoFootprint=null;this.geoOutlineKey="";}
  private updatePrivateFootprint(){const a=this.geoFootprint;if(!a)return;const p=this.camera.position,o=this.tiles.origin;if(horizontalDistance(a.fix,worldToLonLat(o,p.x,p.z))>200){if(this.geoOutline)this.geoOutline.visible=false;return;}const center=lonLatToWorld(o,a.fix.lat,a.fix.lon);const ground=this.tiles.heightAt(center.x,center.z);if(ground===null){if(this.geoOutline)this.geoOutline.visible=false;return;}const key=[o.gx0,o.gy0,ground.toFixed(2)].join(":");if(this.geoOutline&&this.geoOutlineKey===key){this.geoOutline.visible=true;return;}if(this.geoOutline){this.scene.remove(this.geoOutline);this.geoOutline.geometry.dispose();(this.geoOutline.material as THREE.Material).dispose();}const positions=footprint(a.fix,a.calibration,a.width,a.depth).flatMap(q=>{const v=lonLatToWorld(o,q.lat,q.lon);return[v.x,ground+a.calibration.floorOffset+.1,v.z]});const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));this.geoOutline=new THREE.LineLoop(geo,new THREE.LineBasicMaterial({color:0x70ffcb,transparent:true,opacity:.9,depthTest:false}));this.geoOutline.renderOrder=90;this.scene.add(this.geoOutline);this.geoOutlineKey=key;}

  leaveInterior(){if(!this.interior)return;this.privateHome=false;this.photoRoom=false;this.depthRoom=false;this.photoFix=null;this.interior.dispose();this.interior=null;if(this.outsideLook){this.yaw=this.outsideLook.yaw;this.pitch=this.outsideLook.pitch;}this.outsideLook=null;this.resetInput();this.walkCameraReady=false;this.publish(true);}
  scanInterior(){return this.privateHome?null:this.interior?.scan()??null;}
  setRemotePlayers(players:RemotePlayer[]){this.stadiumPlayers=players;this.remotes.set(players);this.stadium?.setPlayers(players);}
  setTraffic(enabled:boolean){this.traffic.setEnabled(enabled);this.publish(true);}
  setStreetMesh(enabled:boolean) { this.streetMesh.setEnabled(enabled); this.publish(true); }

  setSurvey(enabled:boolean) { this.survey.setEnabled(enabled); this.publish(true); }

  setPhotoTerrain(enabled:boolean) { this.tiles.setPhotoTerrain(enabled); this.publish(true); }

  setAnalog(x:number,y:number){ this.analog=this.menuOpen||this.scanPaused||this.stadiumMediaFocused||this.contextLost||this.renderFailed||this.busy?{x:0,y:0}:stick(x,y); }
  setLookSensitivity(v:number){ if(Number.isFinite(v))this.lookSensitivity=THREE.MathUtils.clamp(v,.45,2); }
  setWalkSpeed(v:number){ if(Number.isFinite(v))this.walkSpeed=THREE.MathUtils.clamp(v,1,3.2); }
  setViewFov(v:number){ if(Number.isFinite(v)){this.viewFov=THREE.MathUtils.clamp(v,50,90);this.camera.fov=this.viewFov;this.camera.updateProjectionMatrix();} }
  setHeadBob(v:boolean){this.bobEnabled=v;}
  toggleCarFlight(){
    if(this.mode!=="car"||this.busy)return;
    if(!this.flight&&driveFactor(this.damage)===0){this.cb.onError("Moteur hors service : réparez la voiture.");return;}
    if(this.flight){
      if(this.flight.phase==="landing")this.flight={...this.flight,phase:"hover"};
      else if(this.flight.phase==="jump")this.flight={...this.flight,phase:"takeoff"};
      else {if(!this.canLandHere()){this.cb.onError("Atterrissage refusé : choisissez une zone dégagée.");return;}this.flight={...this.flight,phase:"landing"};}
    }else{
      const p=this.camera.position,g=this.tiles.heightAt(p.x,p.z);if(g===null){this.cb.onError("Relief non chargé.");return;}
      this.flight={phase:"takeoff",y:Math.max(g,this.ground),vy:0,speed:this.carSpeed};
    }
    this.publish(true);
  }
  jumpCar(){if(this.mode!=="car"||this.busy||this.flight||driveFactor(this.damage)===0)return;const p=this.camera.position,g=this.tiles.heightAt(p.x,p.z);if(g===null)return;this.flight={phase:"jump",y:Math.max(g,this.ground),vy:6,speed:this.carSpeed};this.publish(true);}
  private canLandHere(){const p=this.camera.position;return this.canLandAt(p.x,p.z);}
  private canLandAt(x:number,z:number){
    if(this.carBlocked(x,z,this.yaw))return false;
    const center=this.tiles.heightAt(x,z);if(center===null)return false;
    for(const [a,b] of [[2.4,0],[-2.4,0],[0,2.4],[0,-2.4]]){const h=this.tiles.heightAt(x+a,z+b);if(h===null||Math.abs(h-center)>.65)return false;}
    return true;
  }
  setAvatarProfile(profile:AvatarProfile){const p=normalizeAvatar(profile);this.referenceAvatarRequest++;this.referenceAvatarChoice="procedural";this.referenceAvatarReady=false;this.walker.clearRig();this.walker.setProfile(p);this.avatarHeight=p.height;}
  avatarDisplayMode(){return this.walker.hasRig?"rigged":"procedural";}
  async importAvatar(bytes:ArrayBuffer){const id=++this.referenceAvatarRequest;this.referenceAvatarChoice="manual";this.walker.cancelPendingRig();const ok=await this.walker.importRig(bytes,this.coarse,this.renderer);if(id!==this.referenceAvatarRequest||this.disposed)return false;if(ok)this.avatarHeight=this.walker.measuredHeight??loadAvatar().height;return ok;}
  clearImportedAvatar(){this.referenceAvatarRequest++;this.referenceAvatarChoice="procedural";this.referenceAvatarReady=false;this.walker.clearRig();this.walker.setProfile(loadAvatar());this.avatarHeight=loadAvatar().height;}
  private async ensureReferenceAvatar(){if(this.disposed||this.referenceAvatarChoice!=="auto"||this.referenceAvatarReady||this.referenceAvatarLoading)return;const id=++this.referenceAvatarRequest;this.referenceAvatarLoading=true;try{const res=await fetch(import.meta.env.BASE_URL+"avatars/casual-walker.glb",{signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error("reference avatar");const bytes=await res.arrayBuffer();if(this.disposed||id!==this.referenceAvatarRequest||this.referenceAvatarChoice!=="auto")return;const ok=await this.walker.importRig(bytes,this.coarse,this.renderer);if(this.disposed||id!==this.referenceAvatarRequest||this.referenceAvatarChoice!=="auto")return;this.referenceAvatarReady=ok;if(ok)this.avatarHeight=this.walker.measuredHeight??loadAvatar().height;}catch{/* original procedural avatar remains available */}finally{this.referenceAvatarLoading=false;}}

  setWalkShoulder(side:number){this.walkShoulder=Number.isFinite(side)?THREE.MathUtils.clamp(side,-.45,.45):0;}
  applyFacadePhoto(canvas:HTMLCanvasElement,photo:{lat:number;lon:number;author:string;license:string}){
    if(this.disposed||this.busy||this.mode!=="walk"||this.walkThirdPerson||this.interior||this.stadium||this.garageStage)throw Error("Passez à pied en première personne et visez le mur avant d’ouvrir Rue réelle");
    this.tiles.applyFacade(this.camera,canvas,photo);
  }
  setWalkView(third:boolean){this.walkThirdPerson=third;this.walkCameraReady=false;if(third)void this.ensureReferenceAvatar();}
  cycleHeadlights(){this.headlightMode=nextHeadlightMode(this.headlightMode);this.publish(true);}
  setCarView(chase:boolean){this.chaseView=chase;this.chaseReady=false;}
  setCarColor(hex:string){this.muscleCar.setColor(hex);}
  getVehicleCondition(){return {health:health(this.damage),front:Math.round(this.damage.front*100),rear:Math.round(this.damage.rear*100),engine:Math.round(this.damage.engine*100)};}
  repairCar():boolean{if(this.disposed||this.scanPaused||this.contextLost||this.renderFailed||(!this.garageStage&&this.mode!=="car")||this.flight||this.busy||Math.abs(this.carSpeed)>1)return false;this.damage=repairDamage(this.damage);this.muscleCar.setDamage(0,0);this.garageStage?.setDamage(0,0);this.resetInput();this.publish(true);return true;}
  private registerImpact(speed:number,kind:ImpactKind){const next=impact(this.damage,speed,kind);if(next===this.damage)return;this.damage=next;this.muscleCar.setDamage(next.front,next.rear);}

  setGarageProfile(profile:GarageProfile){const p=normalizeGarage(profile);this.muscleCar.setGarage(p);this.garageStage?.setProfile(p);}
  openGarage(profile:GarageProfile):boolean{
    if(this.disposed||this.busy||this.flight||this.scanPaused||this.contextLost||this.renderFailed||this.stadium||this.interior)return false;
    if(this.garageStage)return true;
    try{this.garageStage=new GarageStage(normalizeGarage(profile));this.garageStage.setDamage(this.damage.front,this.damage.rear);this.resetInput();this.setMenuOpen(true);return true;}
    catch(err){console.error("Garage unavailable",err);return false;}
  }
  rotateGarage(delta:number){this.garageStage?.rotate(delta);}
  closeGarage(){this.garageStage?.dispose();this.garageStage=null;this.clock.getDelta();this.setMenuOpen(false);}

  setGraphicsMode(v:GraphicsMode){ this.graphicsMode=v;this.quality=0;this.goodSeconds=0;this.slowSeconds=0;this.applyRenderBudget();if(this.walkThirdPerson)void this.ensureReferenceAvatar(); }
  private scanPaused=false;
  private stadiumMediaFocused=false;
  setStadiumMediaFocused(focused:boolean){this.stadiumMediaFocused=focused&&!!this.stadium;this.resetInput();this.clock.getDelta();}
  private contextLost=false;
  private renderFailed=false;
  setScanPaused(paused:boolean){if(this.disposed)return;if(paused)this.exitStadium();this.walkJump={...initialJump};this.scanPaused=paused;this.keys.clear();this.analog={x:0,y:0};this.drag=null;this.clock.getDelta();}
  private menuOpen=false;
  setMenuOpen(open:boolean){if(open===this.menuOpen)return;this.menuOpen=open;this.walkJump={...initialJump};this.keys.clear();this.analog={x:0,y:0};this.drag=null;if(open&&document.pointerLockElement===this.renderer.domElement)document.exitPointerLock();}
  private resetInput(){this.walkJump={...initialJump};this.keys.clear();this.analog={x:0,y:0};this.drag=null;this.vel.set(0,0,0);this.carSpeed=0;this.carSteer=0;this.drivetrain={...initialDrive};}

  setVirtualKey(code: string, down: boolean) {
    if((this.menuOpen||this.scanPaused||this.stadiumMediaFocused||this.contextLost||this.renderFailed||this.busy)&&down)return;
    if(down&&!this.keys.has(code)&&code==="KeyF"){this.keys.add(code);this.toggleCarFlight();return;}
    if(down&&!this.keys.has(code)&&code==="KeyJ"){this.keys.add(code);this.jumpCar();return;}
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  /** Étiquettes des villes et villages projetées à l'écran en mode survol. */
  sceneLabels(): { key: string; name: string; kind: string; x: number; y: number; major: boolean }[] {
    if (this.mode !== "fly") return [];
    const p = this.camera.position;
    const wanted = this.tiles.placesNear(p.x, p.z, 6000).slice(0, 8);
    const out: { key: string; name: string; kind: string; x: number; y: number; major: boolean }[] = [];
    const v = new THREE.Vector3();
    const view = new THREE.Vector3();
    const halfW = this.renderer.domElement.clientWidth / 2;
    const halfH = this.renderer.domElement.clientHeight / 2;
    for (const item of wanted) {
      const h = this.tiles.heightAt(item.x, item.z) ?? this.ground;
      v.set(item.x, h + 30, item.z);
      if (view.copy(v).applyMatrix4(this.camera.matrixWorldInverse).z > -0.5) continue;
      v.project(this.camera);
      const sx = (v.x + 1) * halfW;
      const sy = (1 - v.y) * halfH;
      if (sx < 0 || sy < 0 || sx > halfW * 2 || sy > halfH * 2) continue;
      const major = item.rank <= 8;
      if (!item.name || out.some((o) => o.name === item.name)) continue;
      out.push({ key: `p:${item.name}`, name: item.name, kind: item.kind, x: sx, y: sy, major });
    }
    return out;
  }

  /** La commune où l'on se trouve (ville, bourg ou village le plus notable à portée),
   *  pour le panneau d'entrée d'agglomération affiché à pied. */
  placeAt(radius = 420): { name: string; kind: string; d: number } | null {
    const p = this.camera.position;
    for (const it of this.tiles.placesNear(p.x, p.z, radius)) {
      if (it.kind === "city" || it.kind === "town" || it.kind === "village") {
        return { name: it.name, kind: it.kind, d: Math.round(it.d) };
      }
    }
    return null;
  }

  setMode(mode: Mode) {
    if(this.disposed||this.scanPaused||this.contextLost||this.renderFailed||this.busy)return;
    if(this.garageStage){this.cb.onError("Fermez le garage avant de changer de mode.");return;}
    if(this.flight&&mode!==this.mode){this.cb.onError("Atterrissez avant de changer de mode.");return;}
    if(this.stadium&&mode!=="walk")this.exitStadium();
    if(this.interior&&mode!=="walk")this.leaveInterior();
    if (mode === this.mode) return;
    this.mode = mode;
    this.walkCameraReady=false;
    this.chaseReady=false;
    this.resetInput();
    const p = this.camera.position;
    if (mode === "fly") {
      this.targetY = Math.max(this.agl, 45);
      this.pitch = Math.min(this.pitch, -0.25);
    } else {
      const inside = this.tiles.buildingAt(p.x, p.z);
      if (inside) {
        const s = this.tiles.spawnNear(p.x, p.z, 0);
        if (s) p.set(s.x, p.y, s.z);
      }
      if(mode==="car"&&this.carBlocked(p.x,p.z,this.yaw)){
        const startX=p.x,startZ=p.z;
        let found=false;
        for(const radius of [3,6,12,24]){for(let i=0;i<8;i++){const a=i*Math.PI/4,x=startX+Math.cos(a)*radius,z=startZ+Math.sin(a)*radius;if(!this.carBlocked(x,z,this.yaw)){p.x=x;p.z=z;found=true;break;}}if(found)break;}
        if(!found){this.mode="walk";this.cb.onError("Pas de place dégagée pour la voiture. Déplacez-vous sur une route.");}
      }
      this.targetY = this.mode==="car"?CAR_EYE:EYE;
      this.pitch = 0;
    }
    this.publish(true);
  }

  /** Render stats (debug/QA): triangles and draw calls of the last frame. */
  scanDiagnostics(){const r=this.renderer.info.render,t=this.tiles.counts();return {garage:!!this.garageStage,menuOpen:this.menuOpen,busy:this.busy,frames:r.frame,drawCalls:r.calls,triangles:r.triangles,fps:Math.round(this.fps),contextLost:this.contextLost||this.renderer.getContext().isContextLost(),renderFailed:this.renderFailed,paused:this.scanPaused,scene:this.garageStage?"garage":this.stadium?"stadium":this.depthRoom?"measured":this.photoRoom?"photo":this.interior?"interior":"world",mapping:{ready:t.ready,loading:t.loading,queued:t.queued,buildings:t.buildings,footprintVisible:!!this.geoOutline?.visible,worldScanVisible:!!this.worldScan?.object.visible}};}
  stats() {
    const r = this.renderer.info.render;
    return { triangles: r.triangles, calls: r.calls, quality: this.quality, fps: this.fps, busy: this.busy, anim: !!this.anim, y: this.agl };
  }

  getMode() {
    return this.mode;
  }

  setManualWeather(value:ManualAtmosphere){
    if(this.disposed)return;
    this.manualWeather=normalizeManual(value);this.setTimeOfDay("manual");
  }
  private applyManualWeather(lat:number,lon:number){const w=manualAtmosphere(this.manualWeather,lat,lon);this.manualZone=weatherZoneKey(lat,lon);this.manualLabel=w.label;this.applyLiveAtmosphere(w);}
  setTimeOfDay(t: TimeOfDay) {
    this.timeMode = t;
    if(t==="manual"){
      this.weatherRequest?.abort();this.weatherRequest=null;
      const p=this.camera.position,ll=this.tiles?worldToLonLat(this.tiles.origin,p.x,p.z):{lat:0,lon:0};
      this.applyManualWeather(ll.lat,ll.lon);this.publish(true);return;
    }
    this.manualLabel=null;
    if (t === "live") {
      const p = this.camera.position;
      const ll = this.tiles ? worldToLonLat(this.tiles.origin, p.x, p.z) : null;
      if(ll){this.liveWeather=this.liveWeather&&this.weatherZone===weatherZoneKey(ll.lat,ll.lon)?refreshSolar(this.liveWeather,ll.lat,ll.lon):fallbackWeather(ll.lat,ll.lon);this.applyLiveAtmosphere(this.liveWeather);}
      if (ll) void this.syncLiveWeather(ll.lat, ll.lon);
      this.publish(true);return;
    }
    this.weatherRequest?.abort();this.weatherRequest=null;
    this.fogFactor = 1;
    this.cloudCover=.32;
    this.setWetness(0);
    this.weatherFx.apply(null);
    this.applySkyPreset(TIMES[t]);
    this.publish(true);
  }

  private async syncLiveWeather(lat: number, lon: number) {
    const zone=weatherZoneKey(lat,lon);
    if(this.disposed||this.timeMode!=="live"||(this.weatherRequest&&zone===this.weatherZone))return;
    if(zone!==this.weatherZone){this.liveWeather=fallbackWeather(lat,lon);this.applyLiveAtmosphere(this.liveWeather);}
    this.weatherRequest?.abort();const ctrl=new AbortController();this.weatherRequest=ctrl;
    this.weatherZone=zone;this.weatherLast=Date.now();
    const w=await fetchLiveWeather(lat,lon,ctrl.signal);
    if(this.disposed||ctrl.signal.aborted||this.weatherRequest!==ctrl||this.timeMode!=="live")return;
    this.weatherRequest=null;this.liveWeather=w;this.solarLast=Date.now();
    this.applyLiveAtmosphere(w);this.publish(true);
  }

  private applyLiveAtmosphere(w: LiveWeather) {
    // Choisir la base lumineuse selon la hauteur réelle du soleil à cet endroit
    const base: SkyPreset = w.elev < -4 ? TIMES.night
      : w.elev < 4 ? TIMES.dusk
      : w.elev < 14 ? TIMES.golden
      : w.elev < 32 ? TIMES.morning
      : TIMES.noon;
    const overcast = w.clouds;
    this.cloudCover=THREE.MathUtils.clamp(overcast,0,1);
    this.setWetness(w.precip==="rain"?.35+.55*w.precipIntensity:0);
    const isNight = w.elev < -4;
    const cloudTop = new THREE.Color(isNight ? "#0d1322" : "#788596");
    const cloudHor = new THREE.Color(isNight ? "#161e30" : "#b8c2cc");
    const top = new THREE.Color(base.top).lerp(cloudTop, overcast * 0.78);
    const hor = new THREE.Color(base.horizon).lerp(cloudHor, overcast * 0.82);
    const sky = new THREE.Color(base.sky).lerp(cloudHor, overcast * 0.65);
    const sunCol = new THREE.Color(base.sun).lerp(new THREE.Color("#dbe2ea"), overcast * 0.6);
    const precipDim = w.precip !== "none" ? 0.75 : 1;
    const elevEff = isNight ? 28 : Math.max(2, w.elev);
    this.applySkyPreset({
      elev: elevEff,
      az: w.az,
      sun: "#" + sunCol.getHexString(),
      sunI: base.sunI * (1 - overcast * 0.65) * precipDim,
      sky: "#" + sky.getHexString(),
      gnd: base.gnd,
      hemiI: base.hemiI * (1 - overcast * 0.22) * precipDim,
      top: "#" + top.getHexString(),
      horizon: "#" + hor.getHexString(),
      exposure: base.exposure,
      lantern: base.lantern,
    }, !isNight && overcast < 0.85);
    this.fogFactor = w.foggy ? 0.25 : w.precip !== "none" ? 0.55 : 1 - overcast * 0.2;
    this.weatherFx.apply(w);
  }

  private setWetness(wet:number){
    const w=THREE.MathUtils.clamp(wet,0,1);
    for(const road of [this.mats.roads.major,this.mats.roads.minor,this.mats.roads.paving]){road.roughness=.95-.68*w;road.color.setScalar(1-.24*w);road.envMapIntensity=.65+.5*w;}
  }
  private applySkyPreset(c: SkyPreset, showSun = c.elev > -2) {
    this.lastSky = { preset: c, showSun };
    const grade = WORLD_LOOKS[this.worldLook];
    // Grade scene light only, not the HUD or textures; preserve weather and sun direction.
    const tint = (hex: string) => "#" + new THREE.Color(hex).lerp(new THREE.Color(grade.tint), grade.tintMix).getHexString();
    c = { ...c, exposure: c.exposure * grade.exposure, sunI: c.sunI * grade.sun,
      hemiI: c.hemiI * grade.ambient, sky: tint(c.sky), top: tint(c.top), horizon: tint(c.horizon) };
    const el = THREE.MathUtils.degToRad(Math.max(2, c.elev)), az = THREE.MathUtils.degToRad(c.az);
    // az measured from north, clockwise; north = -z, east = +x
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    this.sun.color.set(c.sun);
    this.baseSunI = c.sunI;
    this.sun.intensity = c.sunI;
    this.hemi.color.set(c.sky);
    this.hemi.groundColor.set(c.gnd);
    this.hemi.intensity = c.hemiI;
    this.renderer.toneMappingExposure = c.exposure;
    (this.scene.fog as THREE.Fog | null)?.color.set(c.horizon);
    this.scene.background = new THREE.Color(c.horizon);
    this.atmosphere.update(c.top,c.horizon,c.gnd,c.sun,this.sunDir,this.cloudCover,c.lantern<4,this.worldLook);
    this.sunSprite.visible = showSun;
    (this.sunSprite.material as THREE.SpriteMaterial).color.set(c.sun);
    this.nightStrength = Math.max(0, Math.min(1, (c.lantern - 0.5) / 4.2));
    if (this.tiles) this.tiles.setNightStrength(this.nightStrength);
    if (this.nightStrength <= 0.04) {
      for (const pl of this.streetLights) pl.intensity = 0;
    }
  }

  /** Fly to any French location. The view lifts off, the new area streams in, then you land on the nearest street. */
  async teleport(lat: number, lon: number, label: string, instant = false) {
    if (this.busy) return;
    this.exitStadium();
    this.leaveInterior();
    this.busy = true;
    // Stream destinations at a conservative budget; recover detail from measured FPS.
    if(this.graphicsMode!=="detail"&&this.quality<2){this.quality=2;this.goodSeconds=0;this.slowSeconds=0;this.applyRenderBudget();}
    this.flight=null;
    this.walkCameraReady=false;
    this.chaseReady=false;
    this.resetInput();
    const p = this.camera.position;
    try {
      if (!instant) {
        this.cb.onTeleport("leaving", label);
        await this.tweenY(this.agl + 70, 700);
      }
      this.cb.onTeleport("loading", label);
      this.traffic.clear();this.tiles.reset(makeOrigin(lat, lon));
      this.overlays.sync();
      this.vel.set(0, 0, 0);
      p.x = 0;
      p.z = 0;
      this.agl = this.mode === "fly" ? 60 : 40;
      this.tiles.update(p, this.vel, EYE, this.yaw, false);
      const { tx, ty } = this.tiles.tileAt(0, 0);
      // On attend la destination ET la couronne autour (3x3) : on n'arrive jamais dans un monde
      // vide, et rien ne vient se charger sous les pieds du spectateur. Le bouton reste en
      // « chargement » pendant ce temps.
      const attente: Promise<void>[] = [];
      for (let ax = -1; ax <= 1; ax++) {
        for (let ay = -1; ay <= 1; ay++) {
          attente.push(this.tiles.waitReady(tileKey(tx + ax, ty + ay), 26000));
        }
      }
      await Promise.race([
        Promise.all(attente).then(() => undefined),
        new Promise<void>((r) => setTimeout(r, 28000)),
      ]);
      const target = lonLatToWorld(this.tiles.origin, lat, lon);
      const inside = this.tiles.buildingAt(target.x, target.z);
      const spot = inside
        ? this.tiles.viewpointOf(target.x, target.z, inside) ?? this.tiles.spawnNear(target.x, target.z, Math.min(inside.r + 22, 80))
        : this.tiles.spawnNear(target.x, target.z, 0);
      let sx = target.x, sz = target.z;
      if (spot && Math.hypot(spot.x - target.x, spot.z - target.z) < 180) { sx = spot.x; sz = spot.z; }
      p.x = sx;
      p.z = sz;
      const dx = target.x - sx, dz = target.z - sz, d = Math.hypot(dx, dz);
      if (d > 2) this.yaw = Math.atan2(-dx, -dz);
      this.pitch = this.mode === "fly" ? -0.35 : inside ? Math.min(0.2, Math.atan2(10, Math.max(d, 1))) : 0;
      this.cb.onTeleport("arriving", label);
      const finalY = this.mode === "fly" ? 60 : this.mode==="car"?CAR_EYE:EYE;
      this.targetY = finalY;
      await this.tweenY(finalY, instant ? 1600 : 1300);
    } finally {
      this.busy = false;
      this.cb.onTeleport("done", label);
      this.publish(true);
    }
  }

  // ---------- internals ----------
  private tweenY(to: number, dur: number) {
    return new Promise<void>((resolve) => {
      let fini = false;
      const done = () => {
        if (fini) return;
        fini = true;
        window.clearTimeout(timer);
        if(this.anim?.resolve===done){this.agl=to;this.anim=null;}
        resolve();
      };
      this.anim = { from: this.agl, to, t0: performance.now(), dur, resolve: done };
      // Filet de sécurité : si l'animation ne se termine pas (onglet en arrière-plan, boucle
      // suspendue), la descente se clôt quand même. Sans ça, l'application restait bloquée en
      // « déplacement » : bouton d'analyse grisé et analyse automatique muette.
      const timer=window.setTimeout(done, dur + 2500);
    });
  }

  private bindInput() {
    const el = this.renderer.domElement;
    const isTyping = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.tagName === "BUTTON" || t.isContentEditable);
    };
    const kd = (e: KeyboardEvent) => {
      if (this.menuOpen||this.scanPaused||this.stadiumMediaFocused||this.contextLost||this.renderFailed||this.busy||isTyping(e)) return;
      if(e.code==="KeyF"&&!e.repeat&&this.mode==="car"){e.preventDefault();this.toggleCarFlight();return;}
      if(e.code==="KeyJ"&&!e.repeat&&this.mode==="car"){e.preventDefault();this.jumpCar();return;}
      if (e.code === "KeyV" && !e.repeat) {
        this.setMode(this.mode === "walk" ? "car" : this.mode === "car" ? "fly" : "walk");
        return;
      }
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
    };
    const ku = (e: KeyboardEvent) => this.keys.delete(e.code);
    const blur = () => this.resetInput();
    const hidden = () => {if(document.hidden)this.resetInput();};
    const look = (dx: number, dy: number,scale=1) => {
      const gain=.0022*this.lookSensitivity*scale;
      if(this.mode!=="car")this.yaw -= THREE.MathUtils.clamp(dx,-240,240)*gain;
      this.pitch = THREE.MathUtils.clamp(this.pitch - THREE.MathUtils.clamp(dy,-240,240)*gain, -1.45, 1.45);
    };
    const mm = (e: MouseEvent) => {
      if (!this.menuOpen&&document.pointerLockElement === el) look(e.movementX, e.movementY);
    };
    const pd = (e: PointerEvent) => {
      if(this.menuOpen||this.scanPaused||this.stadiumMediaFocused||this.contextLost||this.renderFailed||this.busy||this.drag || (e.pointerType==="mouse" && e.button!==0) || document.pointerLockElement===el)return;
      this.drag = { id:e.pointerId,x: e.clientX, y: e.clientY, moved: 0,type:e.pointerType };
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already gone (synthetic or cancelled) — dragging still works without capture */
      }
    };
    const pm = (e: PointerEvent) => {
      if (!this.drag || this.drag.id!==e.pointerId || document.pointerLockElement === el) return;
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      this.drag.moved += Math.abs(dx) + Math.abs(dy);
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      look(dx,dy,this.drag.type==="touch"?1.25:1);
    };
    const cancel = (e:PointerEvent) => {if(this.drag?.id===e.pointerId)this.drag=null;};
    const pu = (e:PointerEvent) => {
      if(this.drag?.id!==e.pointerId)return;
      if (this.drag.type==="mouse" && this.drag.moved < 4 && document.pointerLockElement !== el) this.lockPointer();
      this.drag = null;
    };
    const plc = () => {if(document.pointerLockElement!==el)this.resetInput();this.cb.onLockChange(document.pointerLockElement === el);};
    const rs = () => {
      const w = Math.max(1,this.container.clientWidth), h = Math.max(1,this.container.clientHeight);
      this.applyRenderBudget();
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.chaseCamera.aspect=w/h;this.chaseCamera.updateProjectionMatrix();
      this.walkCamera.aspect=w/h;this.walkCamera.updateProjectionMatrix();
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange",hidden);
    document.addEventListener("mousemove", mm);
    document.addEventListener("pointerlockchange", plc);
    el.addEventListener("pointerdown", pd);
    el.addEventListener("pointermove", pm);
    el.addEventListener("pointerup", pu);
    el.addEventListener("pointercancel",cancel);
    el.addEventListener("lostpointercapture",cancel);
    window.addEventListener("resize", rs);
    this.cleanup.push(() => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange",hidden);
      document.removeEventListener("mousemove", mm);
      document.removeEventListener("pointerlockchange", plc);
      el.removeEventListener("pointerdown", pd);
      el.removeEventListener("pointermove", pm);
      el.removeEventListener("pointerup", pu);
      el.removeEventListener("pointercancel",cancel);
      el.removeEventListener("lostpointercapture",cancel);
      window.removeEventListener("resize", rs);
      if (document.pointerLockElement === el) document.exitPointerLock();
    });
  }

  private blocked(x: number, z: number) {
    const r = 0.35;
    return (
      !!this.tiles.buildingAt(x, z) ||
      !!this.tiles.buildingAt(x + r, z) ||
      !!this.tiles.buildingAt(x - r, z) ||
      !!this.tiles.buildingAt(x, z + r) ||
      !!this.tiles.buildingAt(x, z - r) ||
      this.tiles.trunkAt(x, z)
    );
  }

  private carBlocked(x:number,z:number,yaw:number){
    const sy=Math.sin(yaw),cy=Math.cos(yaw);
    if(this.traffic.blocks(x,z,true))return true;
    // Conservative rectangular vehicle footprint, sample front, rear and side edges.
    for(const longitudinal of [-2.4,0,2.4])for(const lateral of [-.92,0,.92]){
      const a=x-sy*longitudinal+cy*lateral,b=z-cy*longitudinal-sy*lateral;
      if(this.tiles.heightAt(a,b)===null||this.blocked(a,b)||this.traffic.blocks(a,b,true))return true;
    }
    return false;
  }
  private impactKind(x:number,z:number,yaw:number):ImpactKind{
    const sy=Math.sin(yaw),cy=Math.cos(yaw);
    for(const longitudinal of [-2.4,0,2.4])for(const lateral of [-.92,0,.92]){
      const a=x-sy*longitudinal+cy*lateral,b=z-cy*longitudinal-sy*lateral;
      if(this.tiles.heightAt(a,b)!==null&&this.blocked(a,b))return "decor";
      if(this.traffic.blocks(a,b,true))return "traffic";
    }return "unknown";
  }
  private step(dt: number) {
    this.damage=tickDamage(this.damage,dt);
    const k = this.keys;
    const p = this.camera.position;
    const fwd = THREE.MathUtils.clamp((k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0)+this.analog.y,-1,1);
    const side = THREE.MathUtils.clamp((k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0)+this.analog.x,-1,1);
    const up = (k.has("Space") || k.has("KeyE") ? 1 : 0) - (k.has("KeyC") || k.has("ControlLeft") ? 1 : 0);
    const sprint = k.has("ShiftLeft") || k.has("ShiftRight");

    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const wish = new THREE.Vector3(-sy * fwd + cy * side, 0, -cy * fwd - sy * side);
    if (wish.lengthSq() > 1) wish.normalize();
    let speed: number;
    if (this.mode === "walk") speed = this.walkSpeed*(sprint?2.3:1);
    else speed = (sprint ? 75 : 18) * Math.max(1, this.agl / 80);
    const target = wish.multiplyScalar(speed);
    if (this.mode === "fly") target.y = up * speed * 0.7;
    const a = damping(dt,this.mode==="walk"?(wish.lengthSq()<.001?15:10):6);
    if(this.mode!=="car")this.vel.lerp(target, a);

    if (this.anim) {
      const t = Math.min(1, (performance.now() - this.anim.t0) / this.anim.dur);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.agl = this.anim.from + (this.anim.to - this.anim.from) * e;
      if (t >= 1) {
        const r = this.anim.resolve;
        this.anim = null;
        r();
      }
    }
    const gt = this.tiles.heightAt(p.x, p.z);
    if (gt !== null) this.ground = Math.abs(gt - this.ground) > 50 ? gt : THREE.MathUtils.lerp(this.ground, gt, 1 - Math.exp(-dt * (this.mode !== "fly" ? 12 : 3)));
    p.y = this.ground + this.agl;
    if (this.busy) return;

    if(this.mode==="car"&&this.flight){
      let f=this.flight;
      const terrain=this.tiles.heightAt(p.x,p.z);
      if(terrain===null){this.vel.set(0,0,0);p.y=f.y+CAR_EYE;return;}
      const jumping=f.phase==="jump";
      const speedTarget=f.phase==="hover"?fwd*(sprint?FLIGHT_MAX_MS:34):f.phase==="jump"?f.speed:0;
      const speed=THREE.MathUtils.clamp(approach(f.speed,speedTarget,dt*(f.phase==="landing"?14:10)),-FLIGHT_MAX_MS,FLIGHT_MAX_MS);
      const yaw=this.yaw-(jumping?0:side)*dt*1.35;
      const nx=p.x-Math.sin(yaw)*speed*dt,nz=p.z-Math.cos(yaw)*speed*dt;
      const nextGround=this.tiles.heightAt(nx,nz);
      // Footprints lack roof heights: low flight conservatively stops at building/trees.
      const clear=nextGround!==null&&f.y>=nextGround-.05&&(!this.carBlocked(nx,nz,yaw)||(!jumping&&f.y-nextGround>45));
      if(clear){p.x=nx;p.z=nz;this.yaw=yaw;}else if(!jumping)this.yaw=yaw;
      f={...f,speed:clear?speed:0};
      const g=clear&&nextGround!==null?nextGround:terrain;
      const vertical=(k.has("KeyE")||k.has("Space")?1:0)-(k.has("KeyC")||k.has("ControlLeft")?1:0);
      const next=verticalFlight(f,g,dt,vertical,this.canLandHere());
      if(next===null){this.flight=null;this.carSpeed=jumping?f.speed:0;this.carSteer=0;this.drivetrain={...initialDrive};this.agl=CAR_EYE;this.ground=g;p.y=g+CAR_EYE;this.vel.set(-Math.sin(this.yaw)*this.carSpeed,0,-Math.cos(this.yaw)*this.carSpeed);this.publish(true);return;}
      this.flight=next;this.carSpeed=next.speed;this.carSteer=0;this.agl=next.y+CAR_EYE-this.ground;p.y=next.y+CAR_EYE;
      this.vel.set(clear?-Math.sin(this.yaw)*next.speed:0,next.vy,clear?-Math.cos(this.yaw)*next.speed:0);
      return;
    }
    if(this.mode==="car"){
      const s=driveCar({x:p.x,z:p.z,yaw:this.yaw,speed:this.carSpeed,steer:this.carSteer,...this.drivetrain},{throttle:fwd*driveFactor(this.damage),steer:side*(1-.55*this.damage.shock),brake:k.has("Space")||driveFactor(this.damage)===0,boost:sprint&&this.damage.engine<.4},dt,(x,z,yaw)=>this.carBlocked(x,z,yaw),(speed,x,z,yaw)=>this.registerImpact(speed,this.impactKind(x,z,yaw)));
      p.x=s.x;p.z=s.z;this.yaw=s.yaw;this.carSpeed=s.speed;this.carSteer=s.steer;this.drivetrain={rpm:s.rpm,gear:s.gear,shift:s.shift,slip:s.slip};
      this.vel.set(-Math.sin(s.yaw)*s.speed,0,-Math.cos(s.yaw)*s.speed);
      this.agl=THREE.MathUtils.lerp(this.agl,CAR_EYE,damping(dt,5));
      p.y=this.ground+this.agl;return;
    }
    const nx = p.x + this.vel.x * dt, nz = p.z + this.vel.z * dt;
    if (this.mode === "walk") {
      const canWalk=(x:number,z:number)=>this.tiles.heightAt(x,z)!==null&&!this.blocked(x,z)&&!this.traffic.blocks(x,z,false);
      // Preserve a bounded recovery from an initial footprint, without disabling collision globally.
      if(this.blocked(p.x,p.z)&&gt!==null&&wish.lengthSq()>.001){
        const s=this.tiles.spawnNear(p.x,p.z,0);
        if(s&&Math.hypot(s.x-p.x,s.z-p.z)<=25&&canWalk(s.x,s.z)){p.x=s.x;p.z=s.z;}
      }
      const result=sweepWalk(p.x,p.z,this.vel.x*dt,this.vel.z*dt,canWalk);
      p.x=result.x;p.z=result.z;if(result.hitX)this.vel.x=0;if(result.hitZ)this.vel.z=0;
      this.walkJump=stepJump(this.walkJump,dt,k.has("Space")&&!this.menuOpen,this.tiles.heightAt(p.x,p.z)!==null&&!this.blocked(p.x,p.z));
      const moving = Math.hypot(this.vel.x, this.vel.z);
      this.bob += dt * moving * 2.2;
      const base = THREE.MathUtils.lerp(this.agl, EYE, 1 - Math.exp(-dt * 3));
      this.agl = Math.abs(base - EYE) < 0.05 ? EYE + (this.bobEnabled?Math.sin(this.bob) * 0.018 * Math.min(1, moving / 2):0) : base;
    } else {
      p.x = nx;
      p.z = nz;
      if (Math.abs(this.targetY - this.agl) > 0.5 && up === 0 && Math.abs(this.vel.y) < 1) {
        this.agl = THREE.MathUtils.lerp(this.agl, this.targetY, 1 - Math.exp(-dt * 2.5));
      } else {
        this.agl = THREE.MathUtils.clamp(this.agl + this.vel.y * dt, 3, 900);
        this.targetY = this.agl;
      }
    }
    p.y = this.ground + this.agl + (this.mode==="walk"?this.walkJump.offset:0);
  }

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    if(this.scanPaused||this.stadiumMediaFocused||this.contextLost||this.renderFailed||document.hidden){this.frameWindow={start:-1,frames:0};this.goodSeconds=0;this.slowSeconds=0;return;}
    try{
      const started=performance.now();
      this.renderFrame(dt);
      const ended=performance.now();
      // A single exceptionally expensive frame must not hide a persistent overload.
      if(ended-started>500&&this.quality<4){this.quality++;this.goodSeconds=0;this.slowSeconds=0;this.applyRenderBudget();}
      const measured=sampleFrame(this.frameWindow,ended,true);
      this.frameWindow=measured.window;
      if(measured.fps!==null){this.fps=measured.fps;this.adaptQuality();}
    }catch(err){this.renderFailed=true;this.resetInput();console.error("NIKO render suspended",err);this.cb.onError("Rendu suspendu après une erreur graphique. Rechargez la page pour reprendre.");}
  };
  enterStadium():boolean{if(this.disposed||this.busy||this.flight||this.scanPaused||this.contextLost||this.renderFailed||this.garageStage||this.interior||this.mode!=="walk")return false;if(this.stadium)return true;try{const stadium=new RaveStadium();this.stadiumLook={yaw:this.yaw,pitch:this.pitch};this.stadium=stadium;this.yaw=0;this.pitch=0;this.resetInput();stadium.setPlayers(this.stadiumPlayers);stadium.setSpectrum(this.raveSpectrum);this.publish(true);return true;}catch(err){console.error("Stadium unavailable",err);return false;}}
  exitStadium(){this.stadiumMediaFocused=false;if(!this.stadium)return;this.stadium.dispose();this.stadium=null;if(this.stadiumLook){this.yaw=this.stadiumLook.yaw;this.pitch=this.stadiumLook.pitch;}this.stadiumLook=null;this.resetInput();this.publish(true);}
  stadiumScreenCorners(){return this.stadium?.screenCorners(this.renderer.domElement.getBoundingClientRect())??null;}
  setStadiumVideo(video:HTMLVideoElement|null){if(!this.stadium)return false;this.stadium.setVideo(video);return true;}
  async importStadiumScan(bytes:ArrayBuffer){if(!this.stadium)return false;return this.stadium.importScan(bytes);}
  alignStadiumScan(rotation:number,offset:number,scale:number){this.stadium?.alignScan(rotation,offset,scale);}
  clearStadiumScan(){this.stadium?.clearScan();}
  setRaveLight(energy:number){this.setRaveSpectrum({bass:energy,mids:0,highs:0,energy});}
  setRaveSpectrum(value:Spectrum){this.raveSpectrum=normalizeSpectrum(value);this.raveTarget=this.raveSpectrum.energy*.65;this.stadium?.setSpectrum(this.raveSpectrum);}
  setPsyPreset(p:unknown){this.stadium?.setPsyPreset(p);}
  setPsyIntensity(v:number){this.stadium?.setPsyIntensity(v);}

  private renderFrame(dt:number){
    if(this.stadium){try{const k=this.keys,forward=THREE.MathUtils.clamp((k.has("KeyW")||k.has("ArrowUp")?1:0)-(k.has("KeyS")||k.has("ArrowDown")?1:0)+this.analog.y,-1,1),side=THREE.MathUtils.clamp((k.has("KeyD")||k.has("ArrowRight")?1:0)-(k.has("KeyA")||k.has("ArrowLeft")?1:0)+this.analog.x,-1,1);withSceneExposure(this.renderer,"stadium",()=>this.stadium!.update(this.renderer,this.camera.aspect,this.yaw,this.pitch,forward,side,k.has("ShiftLeft")||k.has("ShiftRight"),dt,this.raveTarget));this.publish(false);}catch(err){console.error("Stadium render failed",err);this.exitStadium();this.cb.onError("Rendu du stade interrompu.");}return;}
    if(this.garageStage){try{withSceneExposure(this.renderer,"garage",()=>this.garageStage!.render(this.renderer,this.camera.aspect,this.scene.environment));}catch(err){console.error("Garage render failed",err);this.closeGarage();this.cb.onError("Garage indisponible : fermez le panneau pour reprendre.");}return;}
    if(this.interior){const k=this.keys,forward=THREE.MathUtils.clamp((k.has("KeyW")||k.has("ArrowUp")?1:0)-(k.has("KeyS")||k.has("ArrowDown")?1:0)+this.analog.y,-1,1),side=THREE.MathUtils.clamp((k.has("KeyD")||k.has("ArrowRight")?1:0)-(k.has("KeyA")||k.has("ArrowLeft")?1:0)+this.analog.x,-1,1);this.interior.update(dt,this.yaw,this.pitch,forward,side,k.has("ShiftLeft")||k.has("ShiftRight"),this.camera.aspect);withSceneExposure(this.renderer,"interior",()=>this.renderer.render(this.interior!.scene,this.interior!.camera));this.publish(false);return;}
    this.step(dt);
    const p = this.camera.position;
    this.raveLight.intensity=THREE.MathUtils.lerp(this.raveLight.intensity,this.mode==="walk"?this.raveTarget:0,1-Math.exp(-dt*2));this.raveLight.position.set(p.x+8,p.y+12,p.z+5);this.raveLight.target.position.copy(p);
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    // Sky, sun and shadow frustum follow the camera
    this.atmosphere.mesh.position.copy(p);
    this.sunSprite.position.copy(p).addScaledVector(this.sunDir, 6000);
    const shadowExtent=this.agl>35?120:this.mode==="walk"?visualBudget(this.graphicsMode,this.quality,this.coarse).shadowExtent:48;
    const snap=2*shadowExtent/Math.max(1,this.sun.shadow.mapSize.x);
    const cx = Math.round(p.x / snap) * snap, cz = Math.round(p.z / snap) * snap;
    const reach = THREE.MathUtils.clamp(this.agl * 1.2, 0, 400);
    // Le plan de fond doit rester SOUS le point le plus bas de toutes les tuiles chargées :
    // sinon, dès qu'on monte sur une colline de +25 m, il monte avec la caméra et noie toute
    // la vallée derrière soi (et cache tout ce qui est en contrebas quand on fait demi-tour).
    const floor = this.tiles.minHeight();
    this.groundPlane.position.y = (floor !== null ? Math.min(floor, this.ground) : this.ground) - 40;
    if(this.sun.shadow.camera.right!==shadowExtent){const sc=this.sun.shadow.camera;sc.left=-shadowExtent;sc.right=shadowExtent;sc.top=shadowExtent;sc.bottom=-shadowExtent;sc.updateProjectionMatrix();}
    const fx = cx - Math.sin(this.yaw) * Math.min(60, reach * 0.3 + (this.agl>35?40:18));
    const fz = cz - Math.cos(this.yaw) * Math.min(60, reach * 0.3 + (this.agl>35?40:18));
    this.sun.target.position.set(fx, this.ground, fz);
    this.sun.position.set(fx + this.sunDir.x * 400, this.ground + this.sunDir.y * 400, fz + this.sunDir.z * 400);
    this.weatherFx.update(dt, p, this.ground);
    this.sun.intensity = this.baseSunI + this.weatherFx.flashBoost;
    const fog = this.scene.fog as THREE.Fog;
    const ff = this.fogFactor;
    // Brume de distance : le lointain se dissout dans la couleur du ciel, on ne devine plus le
    // bord des zones chargées ni ce qu'il y a derrière. Avant, la brume commençait à 5,5 km et
    // laissait la silhouette nette jusqu'à 9,5 km — d'où l'impression de plaque au loin.
    if (this.mode === "fly" || this.agl > 35) {
      fog.far = THREE.MathUtils.clamp(2600 + this.agl * 6, 2600, 6200) * ff;
      fog.near = Math.min(520 + this.agl * 2.2, 1500) * ff;
    } else {
      fog.far = THREE.MathUtils.clamp(1600 + this.agl * 7, 1600, 3400) * ff;
      fog.near = Math.min(200 + this.agl * 2, 850) * ff;
    }

    const now = performance.now();
    if (now - this.lastStream > 200) {
      this.lastStream = now;
      this.tiles.update(p, this.vel, this.agl, this.yaw, (this.mode === "fly"||!!this.flight));
      this.updatePrivateFootprint();this.updateWorldScan();
      const st=this.tiles.tileAt(p.x,p.z);this.survey.update(st.tx,st.ty,this.tiles.origin);
      this.streetMesh.update(this.tiles.origin,p.x,p.z);
      if (this.timeMode === "live") {
        const ll = worldToLonLat(this.tiles.origin, p.x, p.z);
        const zKey=weatherZoneKey(ll.lat,ll.lon),now=Date.now();
        if(weatherRefreshDue(now,this.weatherLast,zKey!==this.weatherZone)&&(!this.weatherRequest||zKey!==this.weatherZone))void this.syncLiveWeather(ll.lat,ll.lon);
        if(this.liveWeather&&now-this.solarLast>=60000){this.solarLast=now;this.liveWeather=refreshSolar(this.liveWeather,ll.lat,ll.lon);this.applyLiveAtmosphere(this.liveWeather);}
      }
      if(this.timeMode==="manual"){const ll=worldToLonLat(this.tiles.origin,p.x,p.z);if(weatherZoneKey(ll.lat,ll.lon)!==this.manualZone)this.applyManualWeather(ll.lat,ll.lon);}
      if (this.nightStrength > 0.04) {
        // 1ère lumière : suit notre position (éclairage local là où on se trouve)
        const pLight = this.streetLights[0];
        if (pLight) {
          pLight.position.set(p.x, p.y + 2.8, p.z);
          pLight.intensity = 26 * this.nightStrength;
        }
        // Autres lumières : bâtiments publics les plus proches uniquement
        const nearPub = this.tiles.nearestMonuments(p.x, p.z, Math.max(0, this.streetLights.length - 1));
        const inten = 28 * this.nightStrength;
        for (let i = 1; i < this.streetLights.length; i++) {
          const pl = this.streetLights[i];
          const lp = nearPub[i - 1];
          if (lp) { pl.position.set(lp.x, lp.y, lp.z); pl.intensity = inten; }
          else pl.intensity = 0;
        }
      }
    }
    if (now - this.lastStreet > 350) {
      this.lastStreet = now;
      this.street = this.tiles.streetAt(p.x, p.z);
      const near = this.tiles.nearestPoi(p.x, p.z);
      this.poi = near ? { name: near.poi.name, kind: near.poi.kind, d: near.d } : null;
    }
    this.traffic.update(dt,this.tiles,p.x,p.z,this.agl,this.mode==="car",this.coarse,this.quality,!this.busy&&this.mode!=="fly"&&!this.flight);
    this.remotes.update(this.tiles.origin,p.x,p.z,dt,(x,z)=>this.tiles.heightAt(x,z));
    this.publish(false);
    // Render vehicle independently from the collision/player camera.
    const driving=this.mode==="car"&&!this.busy;
    const walking=this.mode==="walk"&&!this.busy&&this.walkThirdPerson;
    this.walker.group.visible=walking;
    if(driving||walking)this.contactPatch.update(p.x,p.z,this.yaw,driving,this.flight?Math.max(0,this.flight.y-this.ground):walking?this.walkJump.offset:0,this.nightStrength,(x,z)=>this.tiles.heightAt(x,z));else this.contactPatch.hide();
    this.muscleCar.group.visible=driving;
    const beamOn=this.headlights.update(this.headlightMode,this.nightStrength,driving,!!this.flight&&this.flight.phase!=="jump",this.damage.front);
    if(driving&&this.streetLights[0])this.streetLights[0].intensity=0;
    if(driving){
      const carY=this.flight?.y??this.ground;
      this.muscleCar.update(p.x,carY,p.z,this.yaw,this.carSpeed,this.carSteer,dt,this.keys.has("Space")||this.analog.y<-.1,beamOn,!!this.flight&&this.flight.phase!=="jump");
      if(this.chaseView){
        const sy=Math.sin(this.yaw),cy=Math.cos(this.yaw);
        const velocity=THREE.MathUtils.clamp(Math.abs(this.carSpeed)/61.4,0,1);
        const desiredDistance=this.flight?8+velocity:6.2+velocity*1.2;
        const distance=this.flight?desiredDistance:cameraClearance(desiredDistance,.25,.25,.6,d=>!!this.tiles.buildingAt(p.x+sy*d,p.z+cy*d));
        const fov=65+velocity*9;
        if(Math.abs(this.chaseCamera.fov-fov)>.1){this.chaseCamera.fov=THREE.MathUtils.lerp(this.chaseCamera.fov,fov,damping(dt,5));this.chaseCamera.updateProjectionMatrix();}
        // Pull the chase camera in if the sampled path crosses a building.
        this.chaseDesired.set(p.x+sy*distance,carY+(this.flight?4.1:3.1),p.z+cy*distance);
        const camGround=this.tiles.heightAt(this.chaseDesired.x,this.chaseDesired.z);if(camGround!==null)this.chaseDesired.y=Math.max(this.chaseDesired.y,camGround+.65);
        if(!this.chaseReady||distance<desiredDistance||this.chaseCamera.position.distanceTo(this.chaseDesired)>20){this.chaseCamera.position.copy(this.chaseDesired);this.chaseReady=true;}
        else this.chaseCamera.position.lerp(this.chaseDesired,damping(dt,9));
        this.chaseTarget.set(p.x-sy*4,carY+1.0,p.z-cy*4);
        this.chaseCamera.lookAt(this.chaseTarget);
        this.muscleCar.group.visible=distance>=1.2;
        this.renderer.render(this.scene,this.chaseCamera);
      }else{
        this.renderer.render(this.scene,this.camera);
      }
    }else if(walking){
      this.chaseReady=false;
      this.walker.update(p.x,this.ground+this.walkJump.offset,p.z,this.yaw,this.vel.x,this.vel.z,dt);
      const sy=Math.sin(this.yaw),cy=Math.cos(this.yaw);
      // Cinematic shoulder camera: speed-responsive framing, quick obstruction
      // avoidance, gradual recovery and independently damped look target.
      const speed=Math.hypot(this.vel.x,this.vel.z),run=THREE.MathUtils.clamp((speed-1.6)/3,0,1);
      const desiredDistance=3.45+run*.85;
      const shoulder=this.walkShoulder;
      const clearDistance=cameraClearance(desiredDistance,.2,.18,.32,d=>{const q=shoulder*Math.min(1,d/2);return this.blocked(p.x+sy*d+cy*q,p.z+cy*d-sy*q);});
      this.walkDistance=!this.walkCameraReady?clearDistance:clearDistance<this.walkDistance?clearDistance:THREE.MathUtils.lerp(this.walkDistance,clearDistance,damping(dt,3.8));
      const distance=this.walkDistance,q=shoulder*Math.min(1,distance/2);
      const y=this.ground+this.walkJump.offset+this.avatarHeight+.5+Math.sin(-this.pitch)*Math.min(distance,2);
      this.walkDesired.set(p.x+sy*distance+cy*q,y,p.z+cy*distance-sy*q);
      const floor=this.tiles.heightAt(this.walkDesired.x,this.walkDesired.z);
      if(floor!==null)this.walkDesired.y=Math.max(this.walkDesired.y,floor+.45);
      this.walkTarget.set(p.x-sy*.65+cy*q*.4,this.ground+this.walkJump.offset+this.avatarHeight*.77+Math.sin(this.pitch)*1.6,p.z-cy*.65-sy*q*.4);
      const reset=!this.walkCameraReady||this.walkCamera.position.distanceTo(this.walkDesired)>12;
      if(reset){this.walkCamera.position.copy(this.walkDesired);this.walkLook.copy(this.walkTarget);this.walkCameraReady=true;}
      else {if(clearDistance<desiredDistance)this.walkCamera.position.copy(this.walkDesired);else this.walkCamera.position.lerp(this.walkDesired,damping(dt,9));this.walkLook.lerp(this.walkTarget,damping(dt,12));}
      const fov=64+run*7;
      if(Math.abs(this.walkCamera.fov-fov)>.08){this.walkCamera.fov=THREE.MathUtils.lerp(this.walkCamera.fov,fov,damping(dt,5));this.walkCamera.updateProjectionMatrix();}
      this.walkCamera.lookAt(this.walkLook);
      this.walker.group.visible=distance>.75;
      this.renderer.render(this.scene,this.walkCamera);
    }else{this.chaseReady=false;this.walkCameraReady=false;this.renderer.render(this.scene,this.camera);}
  };

  /** Keep motion fluid on any device: trade resolution and shadows for frame rate. */
  private adaptQuality() {
    const q = nextQuality({ level: this.quality, slow: this.slowSeconds, fast: this.goodSeconds },
      this.fps, !document.hidden);
    this.goodSeconds = q.fast;
    this.slowSeconds = q.slow;
    if (q.level === this.quality || (this.busy&&q.level<this.quality)) return;
    this.quality = q.level;
    this.applyRenderBudget();
  }
  private applyRenderBudget(){
    const w=Math.max(1,this.container.clientWidth),h=Math.max(1,this.container.clientHeight);
    const budget=renderBudget(w,h,window.devicePixelRatio,this.graphicsMode,this.quality,this.coarse);
    this.renderer.setPixelRatio(budget.ratio);this.renderer.setSize(w,h);
    this.sun.castShadow=budget.shadow;
    this.tiles?.setVisualBudget(this.graphicsMode,this.quality);
  }

  private publish(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHud < 150) return;
    this.lastHud = now;
    const p = this.camera.position;
    const ll = worldToLonLat(this.tiles.origin, p.x, p.z);
    const { tx, ty } = this.tiles.tileAt(p.x, p.z);
    const c = this.tiles.counts();
    const speedKmh = Math.hypot(this.vel.x, this.vel.z) * 3.6;
    const deg = ((-THREE.MathUtils.radToDeg(this.yaw) % 360) + 360) % 360;
    this.cb.onHud({
      raveStadium:!!this.stadium,ravePosition:this.stadium?.position(),
      indoors:!!this.interior,privateHome:this.privateHome,photoRoom:this.photoRoom,depthRoom:this.depthRoom,scanPhotoIncomplete:this.depthRoom&&this.lastMeasured?.photoQuality?.complete===false,worldScan:!!this.worldScan,worldScanVisible:!!this.worldScan?.object.visible,worldScanGeoreferenced:this.worldScan?.accuracy!==undefined,worldScanAccuracy:this.worldScan?.accuracy,
      lat: ll.lat,
      lon: ll.lon,
      heading: deg,
      speedKmh,
      engineRpm:this.drivetrain.rpm,gear:this.drivetrain.gear,tractionSlip:this.drivetrain.slip,
      carThrottle:this.busy?0:Math.min(1,Math.abs((this.keys.has("KeyW")||this.keys.has("ArrowUp")?1:0)-(this.keys.has("KeyS")||this.keys.has("ArrowDown")?1:0)+this.analog.y)),
      headlightMode:this.headlightMode,
      carHealth:health(this.damage),carImpactSpeed:this.damage.lastSpeed,carImpactCount:this.damage.count,carImpactKind:this.damage.lastKind,carShock:this.damage.shock,carDisabled:driveFactor(this.damage)===0,
      carFlight:this.flight?.phase,carFlightHeight:this.flight?Math.max(0,this.flight.y-(this.tiles.heightAt(p.x,p.z)??this.ground)):0,carVerticalSpeed:this.flight?.vy??0,
      altitude: this.agl,
      elevation: this.ground,
      mode: this.mode,
      street: this.street,
      poi: this.poi,
      grid: this.tiles.grid(tx, ty),
      ...c,...this.traffic.counts(),
      fps: this.fps,
      locked: document.pointerLockElement === this.renderer.domElement,
      tile: tileKey(tx, ty),
      photoSource: this.tiles.photoStatus(p.x,p.z),
      surveySource: this.survey.getStatus(),
      streetSource: this.streetMesh.getStatus(),
      weatherLabel: this.timeMode === "live" ? (this.liveWeather?.label ?? null) : this.timeMode==="manual"?this.manualLabel:"Éclairage simulé",
      weatherMode:this.timeMode,weatherSource:this.timeMode==="live"?this.liveWeather?.source:undefined,
      weatherTemp:this.timeMode==="live"?this.liveWeather?.temp:undefined,weatherWind:this.timeMode==="live"?this.liveWeather?.windSpeed:undefined,
      isNight: this.nightStrength > 0.35,
    });
    if (this.moveListeners.size) {
      const ev: MoveEvent = {
        lat: ll.lat,
        lon: ll.lon,
        heading: deg,
        altitude: this.agl,
        elevation: this.ground,
        speedKmh,
        mode: this.mode,
      };
      this.moveListeners.forEach((fn) => fn(ev));
    }
  }
}
