import { demoGlb } from "@/viewer/realityAssetFormat.mjs";
import { readBridge,metrologyUrl } from "@/viewer/realityBridge";
import { API_BASE } from "@/lib/api";
import { GeoLabelCache, EMPTY_GEO_LABEL, geoCell, fetchGeoLabel } from "@/viewer/geoLabelCache";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GraphicsMode } from "@/viewer/motion";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Compass, Crosshair, MapPinned, Footprints, Car, Users, Music2, Settings2, Search, Eye, X, House, Camera, Plane, Satellite, BookOpen } from "lucide-react";
import { Toaster, notifyEngineError } from "@/components/ui/sonner";
import SearchBar from "@/components/hud/SearchBar";
import Telemetry from "@/components/hud/Telemetry";
import ControlsBar from "@/components/hud/ControlsBar";
import HelpDialog from "@/components/hud/HelpDialog";
import AsciiGlobe from "@/components/AsciiGlobe";
import StreetPhotos from "@/components/StreetPhotos";
import SatelliteMap from "@/components/SatelliteMap";
import Plan2D from "@/components/Plan2D";
import TouchPad from "@/components/hud/TouchPad";
import RadioPanel from "@/components/hud/RadioPanel";
import ConnectPanel from "@/components/hud/ConnectPanel";
import CameraScan from "@/components/hud/CameraScan";
import HomePanel from "@/components/hud/HomePanel";
import RealityDirect from "@/components/hud/RealityDirect";
import AvatarEditor from "@/components/hud/AvatarEditor";
import GaragePanel from "@/components/hud/GaragePanel";
import {loadGarage,type GarageProfile} from "@/viewer/garageProfile";
import {LanguageSelect,useLanguage} from "@/lib/language";
import type {RemotePlayer} from "@/viewer/connect";
import SceneLabels from "@/components/hud/SceneLabels";
import TownSign from "@/components/hud/TownSign";
import { Engine, type HudState, type Mode, type TeleportPhase, type TimeOfDay } from "@/viewer";
import type { GeoResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { WORLD_LOOKS, type WorldLook } from "@/viewer/worldLook";
import {DEFAULT_MANUAL,MANUAL_WEATHER,normalizeManual,type ManualAtmosphere,type ManualWeatherKind} from "@/viewer/weather";
import { fetchWorldRoute } from "@/viewer/worldRoute";
import EarthLivePanel from "@/components/hud/EarthLivePanel";

export default function Explorer() {
  const {t}=useLanguage();
  const [bridgeTarget,setBridgeTarget]=useState(()=>readBridge(window.location.hash));
  const mount = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [origin, setOrigin] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [mode, setModeState] = useState<Mode>("walk");
  const [time, setTime] = useState<TimeOfDay>("live");
  const [manual,setManual]=useState<ManualAtmosphere>(DEFAULT_MANUAL);
  const changeManual=(patch:Partial<ManualAtmosphere>)=>{const next=normalizeManual({...manual,...patch});setManual(next);setTime("manual");engine.current?.setManualWeather(next);};
  const [help, setHelp] = useState(false);
  const [satellite,setSatellite]=useState<"local"|"world"|null>(null);
  const [streetPhotos,setStreetPhotos]=useState(false);
  const [facadeCredits,setFacadeCredits]=useState<{author:string;license:string;url:string;image:string}[]>([]);
  const [immersive, setImmersive] = useState(false);
  const [look, setLook] = useState<WorldLook>("cinema");
  const [photo, setPhoto] = useState(true);
  const [traffic,setTraffic]=useState(false);
  const [roomPlayers,setRoomPlayers]=useState<RemotePlayer[]>([]);
  const [socialToken,setSocialToken]=useState<string|null>(null);
  const [quickPanel,setQuickPanel]=useState("");
  const [assetFile,setAssetFile]=useState<File|null>(null);
  const [assetSize,setAssetSize]=useState(3);
  const [assetRotation,setAssetRotation]=useState(0);
  const assetRequest=useRef(0);
  const [assetBusy,setAssetBusy]=useState(false);
  const [assetStatus,setAssetStatus]=useState("Aucun objet importé.");
  const placeAsset=async(file:File|null=assetFile)=>{const e=engine.current;if(!file||!e||assetBusy)return;const id=++assetRequest.current;setAssetBusy(true);try{const result=await e.placeRealityAsset(file,assetSize,assetRotation);if(id!==assetRequest.current)return;setAssetStatus(`${result.triangles.toLocaleString("fr-FR")} triangles · placé dans le monde`);toast.success("Objet 3D placé");}catch(err){if(id===assetRequest.current)setAssetStatus(err instanceof Error?err.message:"Import impossible");}finally{setAssetBusy(false);}};
  const root=useRef<HTMLDivElement>(null);
  const [graphics,setGraphics]=useState<GraphicsMode>("auto");
  const [sensitivity,setSensitivity]=useState(1);
  const [walkSpeed,setWalkSpeed]=useState(1.8);
  const [fov,setFov]=useState(70);
  const [headBob,setHeadBob]=useState(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [chase,setChase]=useState(true);
  const [walkThird,setWalkThird]=useState(true);
  const [garageProfile,setGarageProfile]=useState(loadGarage);
  const [garageEngine,setGarageEngine]=useState<Engine|null>(null);
  const garageCommitted=useRef<GarageProfile>(garageProfile);
  const [survey,setSurvey] = useState(false);
  const [streetMesh,setStreetMesh] = useState(false);
  const [routeMode, setRouteMode] = useState(false);
  const [route, setRoute] = useState<{label:string; distance?:number; duration?:number; error?:string} | null>(null);
  const routeRequest = useRef<AbortController | null>(null);
  const routeHandle = useRef<{remove:()=>void} | null>(null);
  const clearRoute = useCallback(() => {
    routeRequest.current?.abort(); routeRequest.current = null;
    routeHandle.current?.remove(); routeHandle.current = null;
    setRoute(null);
  }, []);
  useEffect(() => () => { routeRequest.current?.abort(); routeHandle.current?.remove(); }, []);
  const [panneaux, setPanneaux] = useState({ position: false, anticipation: false });
  const [plan, setPlan] = useState(true);
  const [locked, setLocked] = useState(false);
  const [travel, setTravel] = useState<{ phase: TeleportPhase; label: string } | null>(null);
  const [place, setPlace] = useState("");
  const [geoInfo, setGeoInfo] = useState<{ city: string; country: string; road: string }>({ city: "", country: "", road: "" });
  const revCache = useRef(new GeoLabelCache());
  const splash = origin === null;
  useEffect(()=>{
    const el=root.current;if(!el||splash)return;
    const dock=el.querySelector<HTMLElement>(".niko-dock"),tray=el.querySelector<HTMLElement>(".niko-media-tray");if(!dock)return;
    let pending=0;
    const setLength=(name:string,value:string)=>{if(el.style.getPropertyValue(name)!==value)el.style.setProperty(name,value);};
    const measure=()=>{pending=0;const r=el.getBoundingClientRect(),b=dock.getBoundingClientRect(),media=tray?.getBoundingClientRect();
      setLength("--niko-dock-bottom",Math.ceil(b.bottom-r.top)+"px");
      setLength("--niko-media-reserve",media&&tray?.querySelector("aside")?Math.ceil(media.height+8)+"px":"0px");};
    const schedule=()=>{if(!pending)pending=requestAnimationFrame(measure);};
    const ro=new ResizeObserver(schedule);ro.observe(el);ro.observe(dock);if(tray)ro.observe(tray);
    const mo=new MutationObserver(schedule);if(tray)mo.observe(tray,{childList:true,subtree:true});
    measure();return()=>{ro.disconnect();mo.disconnect();if(pending)cancelAnimationFrame(pending);};
  },[splash]);

  // Reverse geocoding: bounded LRU cache, short debounce and cancellation on cell changes.
  const cellKey = hud ? geoCell(hud.lat,hud.lon) : "";
  useEffect(() => {
    if (!cellKey || !hud) return;
    const cached = revCache.current.get(cellKey);
    if (cached) { setGeoInfo(cached); return; }
    setGeoInfo(EMPTY_GEO_LABEL);
    const ctrl = new AbortController();
    const lat=hud.lat,lon=hud.lon;
    const delay=window.setTimeout(() => {
      void fetchGeoLabel(API_BASE,lat,lon,ctrl.signal).then(info=>{
        if(!info||ctrl.signal.aborted)return;
        revCache.current.set(cellKey,info);
        setGeoInfo(info);
      }).catch(()=>{}).finally(()=>window.clearTimeout(timeout));
    },180);
    const timeout=window.setTimeout(()=>ctrl.abort(),10180);
    return ()=>{window.clearTimeout(delay);window.clearTimeout(timeout);ctrl.abort();};
  }, [cellKey]);

  useEffect(() => {
    if (!origin || !mount.current || engine.current) return;
    let e: Engine;
    let travelTimer:number|undefined;
    try {
      e = new Engine(
        mount.current,
        {
          onHud: (s) => {
            setHud(s);
            setModeState(s.mode);
          },
          onTeleport: (phase, label) => {
            window.clearTimeout(travelTimer);
            setTravel(phase === "done" ? null : { phase, label });
            if (phase !== "done") {
              travelTimer=window.setTimeout(() => setTravel((t) => (t && t.phase === phase ? null : t)), 30000);
            }
          },
          onError: (m) => {if(m.startsWith("Garage indisponible")){engine.current?.setGarageProfile(garageCommitted.current);setGarageEngine(null);}notifyEngineError(m);},
          onLockChange: setLocked,
        },
        { lat: origin.lat, lon: origin.lon },
      );
    } catch {
      toast.error("WebGL n'est pas disponible sur cet appareil.");
      return;
    }
    engine.current = e;
    e.setPhotoTerrain(true);
    const w = window as unknown as { __france3d?: Engine; __rausmap?: Engine; __eraus?: Engine };
    w.__france3d = e;
    w.__rausmap = e;
    w.__eraus = e;
    void e.goTo(origin.lat, origin.lon, { label: origin.label, instant: true });
    return () => {
      window.clearTimeout(travelTimer);
      if(w.__france3d===e)delete w.__france3d;
      if(w.__rausmap===e)delete w.__rausmap;
      if(w.__eraus===e)delete w.__eraus;
      e.dispose();
      if(engine.current===e)engine.current=null;
    };
  }, [origin !== null]);

  const goTo = useCallback((lat: number, lon: number, label: string) => {
    setPlace(label);
    if (!engine.current) {
      setOrigin({ lat, lon, label });
    } else {
      void engine.current.goTo(lat, lon, { label });
    }
  }, []);

  const onSearch = (r: GeoResult) => {
    const active = engine.current;
    if (!routeMode || !hud || !active) { clearRoute(); goTo(r.lat, r.lon, r.label); return; }
    clearRoute();
    const ctrl = new AbortController(); routeRequest.current = ctrl;
    setRoute({label:r.label});
    void fetchWorldRoute({lat:hud.lat,lon:hud.lon},r,ctrl.signal).then(result => {
      if (ctrl.signal.aborted || routeRequest.current !== ctrl || engine.current !== active) return;
      // Bound the overlay cost. Longer or denser routes still report their full distance.
      const points = result.geometry.coordinates;
      const stride = Math.max(1, Math.ceil(points.length / 3000));
      const preview = points.filter((_, i) => i % stride === 0 || i === points.length - 1);
      routeHandle.current = active.addTrack({type:"LineString",coordinates:preview},{color:"#94d9d1",elevationOffset:0.6});
      setRoute({label:r.label,distance:result.distance,duration:result.duration});
    }).catch((err:unknown) => {
      if (!ctrl.signal.aborted && routeRequest.current === ctrl) setRoute({label:r.label,error:err instanceof Error ? err.message : "Calcul indisponible"});
    });
  };
  const onMode = (m: Mode) => {
    setSatellite(null);setStreetPhotos(false);
    engine.current?.setMode(m);
    setModeState(engine.current?.getMode()??m);
  };
  const panelSelectors:Record<string,string>={social:".niko-connect",interiorScan:".niko-interior-scan",radio:".world-radio",settings:".world-options",destination:".niko-destination",home:".niko-home",capture:".niko-reality-direct",assets:".niko-asset-mode"};
  const togglePanel=(name:string)=>{setSatellite(null);setStreetPhotos(false);const all=Object.values(panelSelectors);const target=root.current?.querySelector<HTMLDetailsElement>(panelSelectors[name]);const next=!!target&&quickPanel!==name;for(const selector of all){const el=root.current?.querySelector<HTMLDetailsElement>(selector);if(el)el.open=false;}if(target&&next){target.open=true;setQuickPanel(name);if(document.pointerLockElement)document.exitPointerLock();}else setQuickPanel("");};
  const closePanels=()=>{for(const selector of Object.values(panelSelectors)){const el=root.current?.querySelector<HTMLDetailsElement>(selector);if(el)el.open=false;}setQuickPanel("");};
  useEffect(()=>{const el=root.current;if(!el)return;const changed=(event:Event)=>{const node=event.target;if(!(node instanceof HTMLDetailsElement))return;const entry=Object.entries(panelSelectors).find(([,selector])=>node.matches(selector));if(!entry)return;if(node.open){for(const [name,selector] of Object.entries(panelSelectors)){if(name===entry[0])continue;const other=el.querySelector<HTMLDetailsElement>(selector);if(other)other.open=false;}setQuickPanel(entry[0]);}else setQuickPanel(v=>{const active=v?el.querySelector<HTMLDetailsElement>(panelSelectors[v]):null;return active?.open?v:"";});};el.addEventListener("toggle",changed,true);const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){closePanels();setSatellite(null);setStreetPhotos(false);}};window.addEventListener("keydown",escape);return()=>{el.removeEventListener("toggle",changed,true);window.removeEventListener("keydown",escape);};},[]);
  useEffect(()=>{engine.current?.setMenuOpen(!!quickPanel||help||!!satellite||streetPhotos||!!garageEngine);},[quickPanel,help,satellite,streetPhotos,garageEngine]);
  const openGarage=()=>{const e=engine.current;if(hud?.carFlight){toast.error("Atterrissez avant d’ouvrir le garage.");return;}if(!e||!e.openGarage(garageProfile)){toast.error("Garage indisponible : attendez la fin du déplacement ou atterrissez.");return;}closePanels();setSatellite(null);setStreetPhotos(false);setGarageEngine(e);};
  const finishGarage=(profile:GarageProfile,drive=false)=>{const e=garageEngine;if(!e)return;e.setGarageProfile(profile);e.closeGarage();setGarageEngine(null);if(drive)onMode("car");};
  const onTime = (t: TimeOfDay) => {
    engine.current?.setTimeOfDay(t);
    setTime(t);
  };

  return (
    <div ref={root} className="raus-world niko-quick-ui fixed inset-0 overflow-hidden bg-[#090D14] select-none" data-panel={quickPanel} data-garage={!!garageEngine} data-mode={hud?.indoors?"interior":mode} data-car-flight={!!hud?.carFlight&&hud.carFlight!=="jump"} data-overlay={satellite?"satellite":streetPhotos?"street":help?"help":""} data-touch={navigator.maxTouchPoints>0||matchMedia("(any-pointer: coarse)").matches} data-immersive={immersive} data-testid="france-3d-explorer-container">
      <div ref={mount} className="absolute inset-0" />
      {plan && hud && !hud.indoors && !immersive && (
        <div data-testid="world-minimap"
          className={cn(
            "pointer-events-auto absolute bottom-4 left-4 z-20 size-[160px] overflow-hidden rounded-full border-2 shadow-2xl ring-1 transition-colors",
            hud.isNight ? "border-cyan-400/40 bg-slate-950 ring-cyan-500/20" : "border-white/75 bg-slate-200 ring-black/20",
          )}
        >
          <Plan2D hud={{ lat: hud.lat, lon: hud.lon, heading: hud.heading }} large={mode === "fly"} night={hud.isNight} />
        </div>
      )}
      {hud && !hud.indoors && !immersive && (
        <div
          data-testid="gps-info-box"
          className={cn(
            "pointer-events-none absolute bottom-4 z-20 max-w-[270px] rounded-xl border px-3 py-2 shadow-xl backdrop-blur-md transition-colors",
            plan ? "left-[188px]" : "left-4",
            hud.isNight
              ? "border-cyan-400/30 bg-slate-950/80 text-slate-100"
              : "border-white/60 bg-white/85 text-slate-900",
          )}
        >
          {(geoInfo.city || geoInfo.country) && (
            <p className="truncate text-xs font-semibold leading-tight">
              {[geoInfo.city, geoInfo.country].filter(Boolean).join(" · ")}
            </p>
          )}
          {(hud.street || geoInfo.road) && (
            <p className={cn("truncate text-[11px] leading-tight mt-0.5", hud.isNight ? "text-cyan-300" : "text-blue-700")}>
              {hud.street || geoInfo.road}
            </p>
          )}
          <p className={cn("mt-1 font-mono text-[10px] leading-tight", hud.isNight ? "text-slate-400" : "text-slate-600")}>
            {hud.lat.toFixed(5)}° {hud.lat >= 0 ? "N" : "S"} · {Math.abs(hud.lon).toFixed(5)}° {hud.lon >= 0 ? "E" : "O"}
          </p>
        </div>
      )}
      {!immersive && <SceneLabels engine={engine} />}
      {!immersive && <TownSign engine={engine} mode={mode} />}

      {/* Crosshair */}
      {!splash && (
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" data-testid="hud-crosshair">
          <Crosshair className="size-5 text-white/70 drop-shadow" strokeWidth={1.5} />
        </div>
      )}

      {/* HUD */}
      <div className={cn("pointer-events-none absolute inset-0 transition-opacity duration-500", splash ? "opacity-0" : "opacity-100")}>
        <header data-testid="world-header" className="pointer-events-auto absolute top-4 right-4 left-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex w-full max-w-[460px] flex-col gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-signal/15 ring-1 ring-signal/40">
                <Compass className="size-5 text-signal" />
              </div>
              <div className="min-w-0">
                <img src={`${import.meta.env.BASE_URL}niko-logo.svg`} alt="NIKO" className="h-4 w-auto drop-shadow" />
                <p className="truncate text-[11px] text-slate-300 drop-shadow" data-testid="hud-current-place">{place}</p>
              </div>
            </div>
            <details className="niko-destination"><summary>{t("Changer de lieu")}</summary><SearchBar onGo={r=>{onSearch(r);closePanels();}}/></details>
          </div>
          <div className="flex flex-col items-end gap-2">
          <details className="world-options"><summary>{t("Réglages du monde")}</summary><LanguageSelect/><AvatarEditor engine={engine} onPreview={()=>{closePanels();engine.current?.leaveInterior();onMode("walk");setWalkThird(true);engine.current?.setWalkView(true);}}/>
          <div className="niko-settings-section"><h3>Ambiance et aide</h3><div className="world-settings" data-testid="manual-weather"><label>Conditions <select value={time==="manual"?"manual":time==="live"?"live":"preset"} onChange={ev=>{if(ev.target.value==="live")onTime("live");else if(ev.target.value==="manual")changeManual({});else onTime("noon");}}><option value="live">Météo réelle · Open-Meteo</option><option value="manual">Météo et heure manuelles</option><option value="preset">Éclairage prédéfini</option></select></label>{time==="manual"&&<><label>Météo <select value={manual.kind} onChange={ev=>changeManual({kind:ev.target.value as ManualWeatherKind})}>{Object.entries(MANUAL_WEATHER).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></label><label>Heure solaire <input type="range" min="0" max="23.75" step=".25" value={manual.hour} onChange={ev=>changeManual({hour:Number(ev.target.value)})}/><output>{String(Math.floor(manual.hour)).padStart(2,"0")}:{String(Math.round(manual.hour%1*60)).padStart(2,"0")}</output></label><label>Précipitations <input type="range" min="0" max="1" step=".05" value={manual.intensity} onChange={ev=>changeManual({intensity:Number(ev.target.value)})}/><output>{Math.round(manual.intensity*100)}%</output></label><label>Vent <input type="range" min="0" max="90" step="5" value={manual.wind} onChange={ev=>changeManual({wind:Number(ev.target.value)})}/><output>{manual.wind} km/h</output></label></>}</div><ControlsBar mode={mode} onMode={onMode} time={time} onTime={onTime} weatherLabel={hud?.weatherLabel} onHelp={() => setHelp(true)} /></div>
          <h3 className="niko-settings-heading">Conduite et fluidité</h3><button type="button" data-testid="garage-settings" onClick={openGarage}>Garage 3D</button>
          <div className="world-settings"><label><input type="checkbox" checked={traffic} onChange={ev=>{setTraffic(ev.target.checked);engine.current?.setTraffic(ev.target.checked);}}/> Circulation et piétons simulés</label><label>Qualité <select value={graphics} onChange={ev=>{const v=ev.target.value as GraphicsMode;setGraphics(v);engine.current?.setGraphicsMode(v);}}><option value="auto">Automatique</option><option value="smooth">Fluidité</option><option value="detail">Détails</option></select></label>
          <label>Sensibilité <input type="range" min=".45" max="2" step=".05" value={sensitivity} onChange={ev=>{const v=Number(ev.target.value);setSensitivity(v);engine.current?.setLookSensitivity(v);}}/><output>{sensitivity.toFixed(2)}</output></label>
          <label>Vitesse à pied <input type="range" min="1" max="3.2" step=".1" value={walkSpeed} onChange={ev=>{const v=Number(ev.target.value);setWalkSpeed(v);engine.current?.setWalkSpeed(v);}}/><output>{walkSpeed.toFixed(1)} m/s</output></label>
          <label>Champ de vision <input type="range" min="50" max="90" step="5" value={fov} onChange={ev=>{const v=Number(ev.target.value);setFov(v);engine.current?.setViewFov(v);}}/><output>{fov}°</output></label>
          <label><input type="checkbox" checked={headBob} onChange={ev=>{setHeadBob(ev.target.checked);engine.current?.setHeadBob(ev.target.checked);}}/> Balancement de marche</label></div>
          <h3 className="niko-settings-heading">Cartographie et rendu</h3><div className="aaa-actions" aria-label="Rendu et navigation">
            <button type="button" aria-pressed={streetMesh} onClick={()=>{const v=!streetMesh;setStreetMesh(v);engine.current?.setStreetMesh(v);}} data-testid="street-preview-toggle">{streetMesh?"Quitter aperçu":"Aperçu façades 3D"}</button>
            {streetMesh && <span role="status" className="text-xs text-white">{hud?.streetSource ?? "Recherche"} · Superposition de contrôle</span>}
            <button type="button" aria-pressed={survey} onClick={()=>{const v=!survey;setSurvey(v);engine.current?.setSurvey(v);}} data-testid="survey-toggle">{survey?"Quitter relevé 3D":"Relevé 3D"}</button>
            {survey && <span role="status" className="text-xs text-white" data-testid="survey-status">{hud?.surveySource ?? "Recherche"} · Collisions indicatives</span>}
            <button type="button" aria-pressed={photo} onClick={()=>{const v=!photo;setPhoto(v);engine.current?.setPhotoTerrain(v);}} data-testid="ign-photo-toggle">{photo?"IGN : activé":"Photos IGN (France)"}</button>
            <span role="status" className="text-xs text-white" data-testid="ign-photo-source">{hud?.photoSource ?? "Synthétique"}</span>
            <select aria-label="Profil graphique" value={look} onChange={(ev) => {const v = ev.target.value as WorldLook; setLook(v); engine.current?.setWorldLook(v);}}>
              {Object.entries(WORLD_LOOKS).map(([id, profile]) => <option value={id} key={id}>{profile.label}</option>)}
            </select>
            <EarthLivePanel onGo={(lat,lon,label)=>{clearRoute();goTo(lat,lon,label);closePanels();}} />
            <button type="button" aria-pressed={routeMode} disabled={!hud} onClick={() => {setRouteMode(v=>!v);clearRoute();}}>{routeMode ? "Destination GPS" : "Tracer un trajet"}</button>
          </div></details>
          <p
            className="pointer-events-auto max-w-[440px] text-right font-mono text-[9px] leading-tight text-slate-400/70 [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]"
            data-testid="hud-attribution"
          >
            <a href="https://www.lechasseur.art" target="_blank" rel="noopener noreferrer" className="hover:underline">Source RAUS · lechasseur.art</a>{" · "}
            <a href="https://cartes.gouv.fr/" target="_blank" rel="noopener noreferrer" className="hover:underline">© IGN · BD ORTHO</a>{" · "}
            <a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer" className="hover:text-slate-200 hover:underline">OpenFreeMap</a>
            {" · "}
            <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer" className="hover:text-slate-200 hover:underline">© OpenMapTiles</a>
            {" · données "}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="hover:text-slate-200 hover:underline">© OpenStreetMap</a>
            {" · relief Mapzen/AWS · météo "}
            <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="hover:text-slate-200 hover:underline">Open-Meteo.com</a>
          </p>
        </div>
        </header>

        <div className="world-touch-dock pointer-events-none absolute bottom-4 left-4 right-4">
          {!quickPanel&&!help&&!satellite&&!streetPhotos&&!garageEngine&&!travel&&<TouchPad mode={mode} flight={hud?.carFlight} interior={!!hud?.indoors} onKey={(c, d) => engine.current?.setVirtualKey(c, d)} onAnalog={(x,y)=>engine.current?.setAnalog(x,y)} />}
        </div>
        <div className="world-position-telemetry absolute bottom-4 left-4">
          {panneaux.position && (
            <div className="pointer-events-auto">
              <Telemetry hud={hud} />
            </div>
          )}
        </div>
        {locked && !travel && (
          <p
            className="absolute top-1/2 left-1/2 mt-8 -translate-x-1/2 rounded-full bg-slate-950/60 px-3 py-1 font-mono text-[10px] tracking-[0.15em] text-slate-300 uppercase backdrop-blur-sm"
            data-testid="hud-unlock-hint"
          >
            Échap pour libérer le curseur
          </p>
        )}
        {!locked && !splash && !travel && (
          <p
            className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 rounded-full border border-slate-700/60 bg-slate-900/75 px-4 py-2 text-xs text-slate-200 backdrop-blur-md lg:block [@media(pointer:coarse)]:hidden"
            data-testid="hud-lock-hint"
          >
            Cliquez dans la vue pour piloter · <span className="font-mono text-signal">ZQSD</span> / <span className="font-mono text-signal">WASD</span> · Maj courir · V survol
          </p>
        )}
      </div>

      {!splash && <>
        <nav className="niko-dock" aria-label={t("Commandes rapides")} data-testid="niko-dock">
          <button type="button" aria-label={t("À pied")} aria-pressed={mode==="walk"&&!hud?.indoors} onClick={()=>{closePanels();engine.current?.leaveInterior();onMode("walk");}}><Footprints/><span>{t("À pied")}</span></button>
          <button type="button" aria-label={t("Voiture")} aria-pressed={mode==="car"} onClick={()=>{closePanels();onMode("car");}}><Car/><span>{t("Voiture")}</span></button>
          <button type="button" data-testid="mode-garage" aria-label="Mode Garage" aria-pressed={!!garageEngine} onClick={openGarage}><Car/><span>Garage</span></button>
          <button type="button" aria-label={t("Survol")} aria-pressed={mode==="fly"} disabled={!!hud?.carFlight} onClick={()=>{closePanels();onMode("fly");}}><Plane/><span>{t("Survol")}</span></button>
          <button type="button" aria-label={hud?.indoors?"Sortir du bâtiment":"Visiter un bâtiment"} aria-pressed={!!hud?.indoors} onClick={()=>{closePanels();engine.current?.toggleInterior();}}><House/><span>{hud?.indoors?t("Sortir"):t("Intérieur")}</span></button>
          <button type="button" aria-label="Mode satellite" aria-pressed={!!satellite} onClick={()=>{closePanels();setStreetPhotos(false);if(document.pointerLockElement)document.exitPointerLock();setSatellite(v=>v?null:"local");}}><Satellite/><span>Satellite</span></button>
          <button type="button" aria-label="Photos de rue Panoramax" aria-pressed={streetPhotos} onClick={()=>{closePanels();setSatellite(null);if(document.pointerLockElement)document.exitPointerLock();setStreetPhotos(v=>!v);}}><Camera/><span>Rue réelle</span></button>
          <button type="button" aria-label="Métrologie NIKO" disabled={!hud||hud.indoors} onClick={()=>{if(!hud||hud.indoors)return;const url=metrologyUrl(hud.lat,hud.lon);if(url)window.open(url,"_blank","noopener,noreferrer");}}><Crosshair/><span>Métrologie</span></button>
          <button type="button" aria-label="Mode d’emploi" onClick={()=>{closePanels();setSatellite(null);setStreetPhotos(false);setHelp(true);}}><BookOpen/><span>Aide</span></button>
          <button type="button" aria-label={t("Scanner le décor réel")} aria-expanded={quickPanel==="capture"} onClick={()=>{if(hud?.carFlight){toast.error("Atterrissez avant de scanner.");return;}if(mode!=="walk")onMode("walk");togglePanel("capture");}}><Camera/><span>{t("Scanner")}</span></button>
          <button type="button" data-testid="mode-reality-assets" aria-label="Mode Création 3D" aria-expanded={quickPanel==="assets"} disabled={!!hud?.carFlight} onClick={()=>{engine.current?.leaveInterior();if(mode!=="walk")onMode("walk");togglePanel("assets");}}><House/><span>Création 3D</span></button>
          <button type="button" aria-label={t("Propriété privée")} aria-expanded={quickPanel==="home"} onClick={()=>togglePanel("home")}><House/><span>{t("Privé")}</span></button>
          <i aria-hidden="true"/>
          <button type="button" aria-label={t("Amis")} aria-expanded={quickPanel==="social"} onClick={()=>togglePanel("social")}><Users/><span>{t("Amis")}{socialToken?` (${roomPlayers.length+1})`:""}</span></button>
          <button type="button" aria-label={t("Radio")} aria-expanded={quickPanel==="radio"} onClick={()=>togglePanel("radio")}><Music2/><span>{t("Radio")}</span></button>
          <button type="button" aria-label={t("Destination")} aria-expanded={quickPanel==="destination"} onClick={()=>togglePanel("destination")}><Search/><span>{t("Lieu")}</span></button>
          <button type="button" aria-label={t("Réglages")} aria-expanded={quickPanel==="settings"} onClick={()=>togglePanel("settings")}><Settings2/><span>{t("Options")}</span></button>
          <button type="button" aria-label={t("Mode cinéma")} aria-pressed={immersive} onClick={()=>{closePanels();setImmersive(v=>!v);}}><Eye/><span>{t("Vue")}</span></button>
        </nav>
        <div className="niko-mode-strip" data-testid="niko-mode-strip"><strong>{hud?.depthRoom?"Reconstruction réelle":hud?.photoRoom?"Décor photo":hud?.indoors?"Visite intérieure":hud?.worldScanVisible?"Monde + relevé privé":mode==="car"?"Conduite":mode==="fly"?"Survol":"Exploration à pied"}</strong><span>{hud?.depthRoom?"Surfaces mesurées · local":hud?.photoRoom?"Projection · local":hud?.indoors?"Intérieur privé ou simulé":mode==="car"?`${Math.round(hud?.speedKmh??0)} km/h`:mode==="fly"?`${Math.round(hud?.altitude??0)} m AGL`:hud?.worldScanVisible?(hud.worldScanGeoreferenced?"Recalage GPS/Wi-Fi · estimé":"Placement virtuel · non GPS"):"Monde 3D · carte"}</span></div>
        {streetPhotos&&hud&&<StreetPhotos lat={hud.lat} lon={hud.lon} onClose={()=>setStreetPhotos(false)} onGo={(lat,lon)=>{setStreetPhotos(false);goTo(lat,lon,"Point de vue Panoramax");}} onFacade={(canvas,photo)=>{if(!engine.current)throw Error("Moteur indisponible");engine.current.applyFacadePhoto(canvas,photo);setFacadeCredits(old=>old.some(v=>v.image===photo.image)?old:[...old,{author:photo.author,license:photo.license,url:photo.licenseUrl,image:photo.image}]);setStreetPhotos(false);toast.success("Façade photographique locale appliquée");}}/>}
        {facadeCredits.length>0&&<details style={{position:"fixed",bottom:8,left:8,zIndex:75,background:"#111d",color:"white",fontSize:11,padding:"4px 8px",maxWidth:"70vw",maxHeight:"30vh",overflow:"auto"}}><summary>Crédits des façades Panoramax · aperçu local</summary>{facadeCredits.map(v=><div key={v.image}>© {v.author} · <a href={v.url} target="_blank" rel="noopener noreferrer">{v.license}</a> · <a href={v.image} target="_blank" rel="noopener noreferrer">Photo source</a> · perspective rectifiée</div>)}</details>}
        {satellite&&hud&&<SatelliteMap key={satellite} lat={hud.lat} lon={hud.lon} heading={hud.heading} players={roomPlayers} room={!!socialToken} world={satellite==="world"} onClose={()=>setSatellite(null)}/>}
        {quickPanel&&<button type="button" className="niko-close-panel" aria-label={t("Fermer le panneau")} onClick={closePanels}><X/></button>}
        <button type="button" className="world-focus" data-testid="world-focus" aria-pressed={immersive}
          onClick={() => setImmersive(v => !v)}>{immersive ? "Afficher le HUD" : "Mode cinéma"}</button>
        {hud && !hud.indoors && traffic && !immersive && <div className="niko-traffic-status" data-testid="traffic-status">{traffic?`${hud.trafficCars??0} voitures · ${hud.trafficPeople??0} piétons simulés`:"Circulation désactivée"}</div>}
        {hud && mode==="fly" && <div className="world-status" aria-label="Télémétrie de déplacement">
          <div><span>VITESSE</span><strong>{Math.round(hud.speedKmh)}</strong> km/h</div>
          <div><span>CAP</span><strong>{Math.round(hud.heading)}°</strong></div>
          <div><span>HAUTEUR</span><strong>{Math.round(hud.altitude)}</strong> m</div>
        </div>}
      </>}

      {!splash && <details className="niko-asset-mode" data-testid="reality-asset-panel" style={{display:quickPanel==="assets"?"block":"none",position:"fixed",right:12,top:80,width:"min(360px, calc(100vw - 24px))",maxHeight:"65vh",overflow:"auto",zIndex:80,background:"#101827",color:"white",padding:16,border:"1px solid #53677d",borderRadius:12}}><summary> NIKO Reality · Création 3D</summary><div style={{display:"grid",gap:10,paddingTop:12}}><p>Importer un objet GLB produit par Blender ou un moteur IA. Placement devant le joueur, sur le terrain.</p><label>Fichier GLB (16 Mo max)<input type="file" accept=".glb,model/gltf-binary" disabled={assetBusy} onChange={ev=>setAssetFile(ev.target.files?.[0]??null)} style={{width:"100%"}}/></label><label>Dimension maximale : {assetSize} m<input type="range" min=".2" max="30" step=".2" value={assetSize} onChange={ev=>setAssetSize(Number(ev.target.value))} style={{width:"100%"}}/></label><label>Orientation : {assetRotation}°<input type="range" min="0" max="360" step="5" value={assetRotation} onChange={ev=>setAssetRotation(Number(ev.target.value))} style={{width:"100%"}}/></label><button type="button" data-testid="demo-reality-asset" disabled={assetBusy||!hud||hud.indoors||mode!=="walk"} onClick={()=>void placeAsset(new File([demoGlb()],"maison-demo.glb",{type:"model/gltf-binary"}))}>Placer une maison de démonstration</button><button type="button" data-testid="place-reality-asset" disabled={!assetFile||assetBusy||!hud||hud.indoors||mode!=="walk"} onClick={()=>void placeAsset()}> {assetBusy?"Import en cours…":"Placer dans le monde"}</button><button type="button" onClick={()=>{assetRequest.current++;engine.current?.clearRealityAsset();setAssetStatus("Objet retiré.");}}>Retirer / annuler</button><output role="status">{assetStatus}</output><small>Objet visuel local, non sauvegardé, sans collision ni partage. 100 000 triangles maximum. Les moteurs IA tournent séparément.</small><a href="https://github.com/microsoft/TRELLIS.2" target="_blank" rel="noopener noreferrer">TRELLIS.2 · objets PBR</a><a href="https://github.com/Nikoju1977/Niko-Earth-Street/blob/main/reality/PHOTO-TO-GLB.md" target="_blank" rel="noopener noreferrer">Guide NIKO · photo vers GLB (calcul sur ordinateur)</a><a href="https://github.com/VAST-AI-Research/TripoSR" target="_blank" rel="noopener noreferrer">TripoSR · photo vers 3D</a><a href="https://github.com/nerfstudio-project/nerfstudio" target="_blank" rel="noopener noreferrer">Nerfstudio · reconstruction</a><a href="https://www.blender.org/" target="_blank" rel="noopener noreferrer">Blender · export GLB</a></div></details>}
      {!splash && <RadioPanel hud={hud} immersive={immersive} chassis={garageProfile.chassis}/>}
      {!splash && <details className="niko-interior-scan" data-testid="interior-scanner" style={{display:quickPanel==="interiorScan"?"block":"none",position:"fixed",right:12,top:80,maxWidth:"min(360px, 90vw)",maxHeight:"70vh",overflow:"auto",zIndex:80,background:"#111e",color:"white",padding:12}}><summary>Scanner intérieur</summary><button type="button" disabled={!hud?.indoors} onClick={()=>{const data=engine.current?.scanInterior();if(!data)return;const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="niko-interieur-simule.json";a.click();window.setTimeout(()=>URL.revokeObjectURL(url),2000);}}>Scanner l’intérieur (nuage de points JSON)</button><small>Mesure du décor 3D fictif, pas des murs réels.</small><CameraScan/></details>}
      {!splash && hud?.indoors && <div className="niko-interior-notice" data-testid="interior-notice">{hud.depthRoom?(hud.scanPhotoIncomplete?"Relevé partiel · placement bloqué":"Relevé de profondeur · données mesurées"):hud.photoRoom?"Projection photo locale · géométrie approximative":hud.privateHome?"Reconstruction privée · mesures déclarées":"Intérieur fictif · non relevé"} {!hud.privateHome&&<button type="button" onClick={()=>togglePanel("interiorScan")}>{t("Scanner")}</button>}{hud.depthRoom&&!hud.scanPhotoIncomplete&&<button type="button" data-testid="place-world-scan" onClick={()=>{if(!engine.current?.placeMeasuredAroundPlayer())toast.error("Attendez le chargement du terrain et passez à pied.");}}>Placer autour de moi</button>}<button type="button" onClick={()=>engine.current?.leaveInterior()}>{t("Sortir")}</button></div>}
      {!splash&&!hud?.indoors&&hud?.worldScan&&<div className="niko-world-scan-control"><small>{hud.worldScanGeoreferenced?"Relevé privé · recalage estimé ±"+(hud.worldScanAccuracy??0).toFixed(1)+" m":"Relevé privé · placement virtuel, sans recalage GPS"}</small><button type="button" onClick={()=>engine.current?.eraseMeasuredScan()}>{t("Retirer")}</button></div>}
      {!splash && <ConnectPanel engine={engine} hud={hud} onPlayers={setRoomPlayers} onSession={setSocialToken} onWorldMap={()=>{closePanels();setSatellite("world");}}/>}
      {!splash && <HomePanel engine={engine} session={socialToken}/>}
      {!splash && <RealityDirect engine={engine} onPreview={closePanels}/>}
      {!splash && mode==="walk" && !hud?.indoors && !quickPanel && !immersive && <button type="button" className="world-walk-camera" data-testid="walk-view-toggle" aria-pressed={walkThird} onClick={()=>{const v=!walkThird;setWalkThird(v);engine.current?.setWalkView(v);}}>{walkThird?t("Vue subjective"):t("Vue personnage")}</button>}
      {!splash && mode==="car" && !quickPanel && !immersive && <div className="world-car-options"><button type="button" data-testid="car-flight-toggle" onClick={()=>engine.current?.toggleCarFlight()}>{hud?.carFlight==="landing"?"Annuler descente":hud?.carFlight==="jump"?"Décoller":hud?.carFlight?"Atterrir":"Décoller"}</button>{!hud?.carFlight&&<button type="button" onClick={()=>engine.current?.jumpCar()}>Saut</button>}<button type="button" onClick={()=>{const v=!chase;setChase(v);engine.current?.setCarView(v);}}>{chase?"Vue capot":"Vue poursuite"}</button><button type="button" data-testid="garage-open" onClick={openGarage}>Garage</button><button type="button" data-testid="cockpit-live-weather" onClick={()=>onTime("live")}>Météo réelle</button><button type="button" data-testid="cockpit-radio" onClick={()=>togglePanel("radio")}>Autoradio</button><button type="button" data-testid="car-headlights" aria-label="Changer les feux de la voiture" data-beam={hud?.headlightMode??"auto"} onClick={()=>engine.current?.cycleHeadlights()}>{hud?.headlightMode==="high"?"Phares":hud?.headlightMode==="low"?"Codes":hud?.headlightMode==="off"?"Feux OFF":"Feux auto"}</button>{(hud?.carHealth??100)<100&&<button type="button" data-testid="car-repair" disabled={!!hud?.carFlight||(hud?.speedKmh??0)>3.6} onClick={()=>{if(engine.current?.repairCar())toast.success("Voiture réparée");}}>Réparer</button>}</div>}
      {!splash && mode==="car" && hud && <div className="world-speedometer" data-testid="car-speedometer" aria-label="Vitesse voiture"><strong>{Math.round(hud.speedKmh)}</strong><span>KM/H · {hud.carFlight?"VOL":garageProfile.chassis==="electric"?"EV":"MOTEUR"}</span><span data-testid="car-health" style={{color:(hud.carHealth??100)<40?"#ff8b79":"#b9ebd2"}}>ÉTAT {hud.carHealth??100}%{hud.carDisabled?" · MOTEUR HS":""}</span>{(hud.carShock??0)>0&&<span role="status">CHOC {Math.round(hud.carImpactSpeed??0)} km/h · {hud.carImpactKind==="traffic"?"circulation":"obstacle"}</span>}{hud.carFlight&&<span className="world-flight-readout">{Math.round(hud.carFlightHeight??0)} M · {hud.carFlight==="landing"?"DESCENTE":hud.carFlight==="takeoff"?"DÉCOLLAGE":hud.carFlight==="jump"?"SAUT":"HOVER"}</span>}<div data-testid="cockpit-weather" style={{fontSize:10,maxWidth:210,lineHeight:1.35}}><span>{hud.weatherMode==="live"?(hud.weatherSource==="model"?"MÉTÉO RÉELLE · MODÈLE":hud.weatherSource==="stale"?"MÉTÉO · DONNÉE ANCIENNE":"MÉTÉO · INDISPONIBLE"):"MÉTÉO SIMULÉE"}</span><div>{hud.weatherLabel??"Chargement…"}</div>{hud.weatherMode==="live"&&Number.isFinite(hud.weatherWind)&&<span>VENT {Math.round(hud.weatherWind!)} km/h</span>}</div><div className="world-rpm"><i style={{width:Math.min(100,(hud.engineRpm??850)/6500*100)+"%"}}/></div><span>{hud.gear===-1?"R":hud.gear??1} · {Math.round(hud.engineRpm??850)} TR/MIN{(hud.tractionSlip??0)>.2?" · TCS":""}</span></div>}
      {!splash && mode==="fly" && hud && <div className="world-speedometer" data-testid="flight-instruments"><strong>{Math.round(hud.altitude)}</strong><span>M AGL · {Math.round(hud.speedKmh)} KM/H</span></div>}
      {!splash && !immersive && !hud?.indoors && !quickPanel && !satellite && !streetPhotos && (routeMode || route) && <aside className="aaa-route" aria-live="polite" data-testid="world-route">
        <strong>{route?.label ?? "Itinéraire routier"}</strong>
        <p>{!route ? "Rechercher une destination pour calculer un trajet, sans téléportation." : route.error ?? (route.distance === undefined ? "Calcul en cours…" : `${(route.distance / 1000).toFixed(1)} km · ${Math.round((route.duration ?? 0) / 60)} min estimées`)}</p>
        <p>OSRM / OpenStreetMap · tracé indicatif, pas de guidage vocal.</p>
        <button type="button" onClick={() => {clearRoute();setRouteMode(false);}}>{t("Fermer")}</button>
      </aside>}
      {garageEngine&&<GaragePanel engine={garageEngine} profile={garageProfile} onApply={p=>{garageCommitted.current=p;setGarageProfile(p);}} onClose={()=>finishGarage(garageCommitted.current)} onDrive={()=>finishGarage(garageCommitted.current,true)}/>}
      {/* Travel overlay */}
        {travel && travel.phase !== "arriving" && !splash && (
          <div
            role="status"
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-gradient-to-b from-sky-200/70 via-sky-100/60 to-slate-100/70 backdrop-blur-sm"
            data-testid="travel-overlay"
          >
            <div className="text-center">
              <MapPinned className="mx-auto size-8 animate-bounce text-slate-800" />
              <p className="mt-3 font-mono text-[11px] tracking-[0.15em] text-slate-600 uppercase">
                {travel.phase === "leaving" ? "Décollage" : "Chargement des rues"}
              </p>
              <p className="mt-1 font-heading text-2xl font-semibold tracking-[-0.03em] text-slate-900" data-testid="travel-destination">
                {travel.label}
              </p>
            </div>
          </div>
        )}

      {/* Splash — RAUS LIVE MODEL */}
      <AnimatePresence>
        {splash && (
          <motion.div
            key="splash"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0 z-30 overflow-y-auto bg-[#05080f]"
            data-testid="splash-screen"
          >
            {/* Terre en 3D, en caractères ASCII, qui tourne derrière le logo */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className="absolute aspect-square w-[min(118vmin,1040px)] -translate-y-[4%]"
                style={{
                  maskImage: "radial-gradient(circle at center, #000 58%, transparent 82%)",
                  WebkitMaskImage: "radial-gradient(circle at center, #000 58%, transparent 82%)",
                }}
              >
                {!bridgeTarget&&<AsciiGlobe className="size-full" />}
              </div>
            </div>
            {/* Voile : assombrit seulement la colonne de texte, le globe reste lisible sur les côtés */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse 34% 46% at 50% 50%, rgba(5,8,15,0.86) 0%, rgba(5,8,15,0.62) 52%, rgba(5,8,15,0) 100%)",
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, #05080f 0%, rgba(5,8,15,0) 18%, rgba(5,8,15,0) 82%, #05080f 100%)",
              }}
            />
            <div className="relative flex min-h-full items-center justify-center p-6">
              <motion.div
                initial={bridgeTarget?false:{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={bridgeTarget?{duration:0}:{ type: "spring", stiffness: 280, damping: 24 }}
                className="w-full max-w-xl text-center"
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-950/50 px-3.5 py-1 font-mono text-[11px] tracking-[0.22em] text-emerald-300 uppercase">
                  <span className="size-2 animate-pulse rounded-full bg-emerald-400" />
                  LIVE MODEL
                </div>
                <img
                  src={`${import.meta.env.BASE_URL}niko-logo.svg`}
                  alt="NIKO — Earth Street"
                  className="mx-auto mt-5 h-20 w-auto max-w-full drop-shadow-[0_0_38px_rgba(34,224,106,0.55)] sm:h-28"
                />
                <p className="mt-4 font-heading text-sm tracking-[0.2em] text-emerald-200/80 uppercase">
                  EARTH STREET · STUDIO NIKO
                </p>
                <p className="world-tagline">{t("Le monde, à votre échelle.")}</p><div className="mt-3"><LanguageSelect/></div>
                <p className="mt-2 text-sm text-slate-400">
                  Monde 3D en temps réel · OpenStreetMap · Relief · Météo live
                </p>
                <div className="mt-8 text-left">
                  <SearchBar onGo={onSearch} autoFocus />
                  {bridgeTarget&&<section data-testid="niko-reality-bridge" className="mt-3 rounded-xl border border-emerald-500/60 bg-slate-950/90 p-3 text-white text-sm"><strong>Cible NIKO Reality · estimation cartographique</strong><p>{bridgeTarget.lat.toFixed(6)}, {bridgeTarget.lon.toFixed(6)}</p><p>Altitude DEM : {bridgeTarget.altitude===null?"inconnue":bridgeTarget.altitude.toFixed(1)+" m"} · Hauteur : {bridgeTarget.height===null?"inconnue":bridgeTarget.height.toFixed(1)+" m"}</p><p>Emprise : {bridgeTarget.area===null?"inconnue":bridgeTarget.area.toFixed(1)+" m²"} · données transmises non vérifiées, aucun maillage importé.</p><button type="button" className="mt-2 rounded-lg border px-3 py-2" onClick={()=>{const target=bridgeTarget;setBridgeTarget(null);history.replaceState(null,"",location.pathname+location.search);goTo(target.lat,target.lon,"Cible NIKO Reality");}}>Explorer la cible NIKO</button><button type="button" className="ml-2 mt-2 rounded-lg border px-3 py-2" onClick={()=>{setBridgeTarget(null);history.replaceState(null,"",location.pathname+location.search);}}>Ignorer</button></section>}
                  <button type="button" className="mt-3 rounded-xl border border-white/30 bg-slate-950/80 px-4 py-3 text-white" onClick={()=>goTo(47.559508,-1.401836,"La Meilleraye-de-Bretagne")}>{t("Explorer la zone pilote")}</button>
                </div>
                <button type="button" className="mt-3 rounded-xl border border-white/30 px-4 py-2 text-white" onClick={()=>setHelp(true)}>Mode d’emploi</button>
                <p className="mt-4 font-mono text-[11px] text-slate-500">
                  Saisissez une adresse, une ville ou un lieu partout dans le monde pour démarrer.
                </p>
                <p className="mt-6 font-mono text-[11px] tracking-[0.12em] text-emerald-200/50">
                  Basé sur RAUS ·{" "}
                  <a
                    href="https://www.lechasseur.art"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-emerald-400/30 underline-offset-2 transition-colors hover:text-emerald-300"
                  >
                    www.lechasseur.art
                  </a>
                </p>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <HelpDialog
        open={help}
        onOpenChange={setHelp}
        panneaux={panneaux}
        onToggle={(k) => setPanneaux((p) => ({ ...p, [k]: !p[k] }))}
        plan={plan}
        onPlan={() => setPlan((v) => !v)}
      />
      <div id="niko-media-tray" className="niko-media-tray" aria-label="Commandes multimédias"/>
      <Toaster richColors />
    </div>
  );
}
