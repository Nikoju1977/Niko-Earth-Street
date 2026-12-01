#!/usr/bin/env python3
"""Apply after committed lots 1 + 2. Dry run by default; no remote writes."""
import argparse, pathlib, subprocess, hashlib
HERE=pathlib.Path(__file__).resolve().parent
BASE={'pages/Explorer.tsx':'c4f876045e511569f6a93d9d7e43ae751fc0dce2','index.css':'1bf72d87a1efac39039cc4131aa857daa084cdeb','viewer/Engine.ts':'2a2488cc22f890506327e161d8c1c573279a8768','viewer/materials.ts':'fcea219862b050324b751313a6b01ec0daf39301'}
def replace(s,a,b):
    if s.count(a)!=1: raise ValueError(f'Ancre non unique: {a[:110]}')
    return s.replace(a,b,1)
def changes(d):
    o=dict(d); e=d['viewer/Engine.ts']
    e=replace(e,'import { nextQuality } from "./adaptiveQuality";','import { nextQuality } from "./adaptiveQuality";\nimport { WORLD_LOOKS, type WorldLook } from "./worldLook";')
    e=replace(e,'  private timeMode: TimeOfDay = "live";', '''  private timeMode: TimeOfDay = "live";
  private worldLook: WorldLook = "cinema";
  private lastSky: { preset: SkyPreset; showSun: boolean } | null = null;

  setWorldLook(look: WorldLook) {
    this.worldLook = look;
    if (this.lastSky) this.applySkyPreset(this.lastSky.preset, this.lastSky.showSun);
  }''')
    e=replace(e,'  private applySkyPreset(c: SkyPreset, showSun = c.elev > -2) {','''  private applySkyPreset(c: SkyPreset, showSun = c.elev > -2) {
    this.lastSky = { preset: c, showSun };
    const grade = WORLD_LOOKS[this.worldLook];
    // Grade scene light only, not the HUD or textures; preserve weather and sun direction.
    const tint = (hex: string) => "#" + new THREE.Color(hex).lerp(new THREE.Color(grade.tint), grade.tintMix).getHexString();
    c = { ...c, exposure: c.exposure * grade.exposure, sunI: c.sunI * grade.sun,
      hemiI: c.hemiI * grade.ambient, sky: tint(c.sky), top: tint(c.top), horizon: tint(c.horizon) };''')
    o['viewer/Engine.ts']=e
    m=d['viewer/materials.ts']
    m=replace(m,'  const groundTex = tGrass.clone();','''  // Shared height texture: shallow frame relief and recessed glass, no added geometry.
  const facadeHeight = tex(canvas(256, 256, (g) => {
    g.fillStyle = "#888888"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#aaaaaa"; g.fillRect(66, 52, 124, 150);
    g.fillStyle = "#555555"; g.fillRect(74, 60, 108, 134);
    g.fillStyle = "#aaaaaa"; g.fillRect(125, 60, 6, 134); g.fillRect(74, 112, 108, 5);
    g.fillStyle = "#b0b0b0"; g.fillRect(60, 199, 136, 4);
  }), aniso, false);
  textures.push(facadeHeight);
  const groundTex = tGrass.clone();''')
    m=replace(m,'walls: new THREE.MeshStandardMaterial({ map: tFacade, vertexColors: true, roughness: 0.88 })','walls: new THREE.MeshStandardMaterial({ map: tFacade, bumpMap: facadeHeight, bumpScale: 0.035, vertexColors: true, roughness: 0.82, metalness: 0 })')
    o['viewer/materials.ts']=m
    e=d['pages/Explorer.tsx']
    e=replace(e,'import { cn } from "@/lib/utils";','''import { cn } from "@/lib/utils";
import { WORLD_LOOKS, type WorldLook } from "@/viewer/worldLook";
import { fetchWorldRoute } from "@/viewer/worldRoute";''')
    e=replace(e,'  const [immersive, setImmersive] = useState(false);','''  const [immersive, setImmersive] = useState(false);
  const [look, setLook] = useState<WorldLook>("cinema");
  const [routeMode, setRouteMode] = useState(false);
  const [route, setRoute] = useState<{label:string; distance?:number; duration?:number; error?:string} | null>(null);
  const routeRequest = useRef<AbortController | null>(null);
  const routeHandle = useRef<{remove:()=>void} | null>(null);
  const clearRoute = useCallback(() => {
    routeRequest.current?.abort(); routeRequest.current = null;
    routeHandle.current?.remove(); routeHandle.current = null;
    setRoute(null);
  }, []);
  useEffect(() => () => { routeRequest.current?.abort(); routeHandle.current?.remove(); }, []);''')
    e=replace(e,'  const onSearch = (r: GeoResult) => goTo(r.lat, r.lon, r.label);','''  const onSearch = (r: GeoResult) => {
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
  };''')
    e=replace(e,'          <ControlsBar mode={mode} onMode={onMode} time={time} onTime={onTime} weatherLabel={hud?.weatherLabel} onHelp={() => setHelp(true)} />','''          <ControlsBar mode={mode} onMode={onMode} time={time} onTime={onTime} weatherLabel={hud?.weatherLabel} onHelp={() => setHelp(true)} />
          <div className="aaa-actions" aria-label="Rendu et navigation">
            <select aria-label="Profil graphique" value={look} onChange={(ev) => {const v = ev.target.value as WorldLook; setLook(v); engine.current?.setWorldLook(v);}}>
              {Object.entries(WORLD_LOOKS).map(([id, profile]) => <option value={id} key={id}>{profile.label}</option>)}
            </select>
            <button type="button" aria-pressed={routeMode} disabled={!hud} onClick={() => {setRouteMode(v=>!v);clearRoute();}}>{routeMode ? "Destination GPS" : "Tracer un trajet"}</button>
          </div>''')
    e=replace(e,'      {/* Travel overlay */}', '''      {!splash && !immersive && (routeMode || route) && <aside className="aaa-route" aria-live="polite" data-testid="world-route">
        <strong>{route?.label ?? "Itinéraire routier"}</strong>
        <p>{!route ? "Rechercher une destination pour calculer un trajet, sans téléportation." : route.error ?? (route.distance === undefined ? "Calcul en cours…" : `${(route.distance / 1000).toFixed(1)} km · ${Math.round((route.duration ?? 0) / 60)} min estimées`)}</p>
        <p>OSRM / OpenStreetMap · tracé indicatif, pas de guidage vocal.</p>
        <button type="button" onClick={() => {clearRoute();setRouteMode(false);}}>Fermer</button>
      </aside>}
      {/* Travel overlay */}''')
    e=replace(e,'                <p className="mt-2 text-sm text-slate-400">','                <p className="world-tagline">Le monde, à votre échelle.</p>\n                <p className="mt-2 text-sm text-slate-400">')
    # Avoid accidental duplicate route overlay and preserve data attribution in cinema.
    o['pages/Explorer.tsx']=e
    o['index.css']=d['index.css']+'\n'+(HERE/'aaa.css').read_text()+'\n.raus-world[data-immersive="true"] .aaa-actions { display:none !important; }\n'
    return o

def main():
    p=argparse.ArgumentParser();p.add_argument('repo',type=pathlib.Path);p.add_argument('--apply',action='store_true');p.add_argument('--base-ref',required=True,help='Commit original RAUS avant lots 1 et 2');a=p.parse_args()
    root=a.repo.resolve(); src=root/'frontend/src'
    def git(*args):return subprocess.check_output(['git','-C',str(root),*args],text=True).strip()
    if git('status','--porcelain'):raise SystemExit('Arbre de travail non propre.')
    subprocess.run(['git','-C',str(root),'merge-base','--is-ancestor',a.base_ref,'HEAD'],check=True)
    d={}
    for name,sha in BASE.items():
        if git('rev-parse',f'{a.base_ref}:frontend/src/{name}')!=sha: raise SystemExit(f'Base inattendue : {name}')
        d[name]=(src/name).read_text()
    if 'compactMesh' not in (src/'viewer/tile.worker.ts').read_text() or '.world-focus' not in d['index.css']:raise SystemExit('Lots 1 et 2 requis.')
    out=changes(d)
    additions={src/'viewer'/n:(HERE/n).read_text() for n in ('worldLook.ts','worldRoute.ts')}
    additions[root/'OPEN-WORLD-ROUTING-NOTICE.md']=(HERE/'OPEN-WORLD-ROUTING-NOTICE.md').read_text()
    if any(p.exists() for p in additions):raise SystemExit('Fichier de destination déjà présent.')
    if not a.apply: print('Dry-run OK : base, ancres et 4 fichiers vérifiés.');return
    for n,v in out.items():(src/n).write_text(v,encoding='utf-8',newline='\n')
    for p,v in additions.items():p.write_text(v,encoding='utf-8',newline='\n')
    print('Lot 3 appliqué. Build, lint et tests navigateur nécessaires avant commit.')
if __name__=='__main__':main()
