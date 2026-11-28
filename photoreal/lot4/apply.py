#!/usr/bin/env python3
"""Lot 4, after committed lots 1–3. Dry run by default."""
import argparse,pathlib,subprocess
HERE=pathlib.Path(__file__).resolve().parent
BASE={'viewer/TileManager.ts':'a288fbae9886b5a1040c85565757d1035b148ab9','viewer/Engine.ts':'2a2488cc22f890506327e161d8c1c573279a8768','pages/Explorer.tsx':'c4f876045e511569f6a93d9d7e43ae751fc0dce2'}
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('Ancre non unique: '+a[:120])
    return s.replace(a,b,1)
def changes(d):
    o=dict(d); m=d['viewer/TileManager.ts']
    m=replace(m,'import { sampleGrid } from "./terrain";','import { sampleGrid } from "./terrain";\nimport { inPilot, loadOrtho } from "./ignOrtho";\nimport { globalToLonLat } from "./geo";')
    m=replace(m,'  private inflight = 0;', '''  private inflight = 0;
  private photoEnabled = false;
  private photoJob: {entry:Entry; group:THREE.Group; ctrl:AbortController} | null = null;
  private photoMaps = new Map<Entry,{material:THREE.MeshStandardMaterial; original:THREE.Texture|null; photo:THREE.Texture; color:THREE.Color}>();
  private photoRetry = new Map<Entry,number>();
  setPhotoTerrain(enabled:boolean) {
    this.photoEnabled=enabled;
    if(!enabled) {this.photoJob?.ctrl.abort();for(const e of [...this.photoMaps.keys()])this.restorePhoto(e);this.photoRetry.clear();}
  }
  photoStatus(x:number,z:number) {
    const {tx,ty}=this.tileAt(x,z), e=this.tiles.get(tileKey(tx,ty));
    if(!this.photoEnabled) return "Synthétique";
    if(!inPilot(this.origin.lat,this.origin.lon) || !inPilot(globalToLonLat(tx+.5,ty+.5).lat,globalToLonLat(tx+.5,ty+.5).lon)) return "Hors zone pilote";
    if(e && this.photoMaps.has(e)) return "Orthophoto IGN";
    if(e && (this.photoRetry.get(e)??0)>performance.now()) return "Synthétique (IGN indisponible)";
    return "Synthétique (chargement)";
  }
  private restorePhoto(e:Entry) {
    const p=this.photoMaps.get(e); if(!p)return;
    p.material.map=p.original;p.material.color.copy(p.color);p.material.needsUpdate=true;p.photo.dispose();
    this.photoMaps.delete(e);
  }
  private updatePhoto(tx:number,ty:number) {
    if(!this.photoEnabled)return;
    const ll=globalToLonLat(tx+.5,ty+.5);
    const e=this.tiles.get(tileKey(tx,ty));
    if(!inPilot(this.origin.lat,this.origin.lon)||!inPilot(ll.lat,ll.lon)) {this.photoJob?.ctrl.abort();for(const old of [...this.photoMaps.keys()])this.restorePhoto(old);return;}
    if(this.photoJob){if(this.photoJob.entry!==e||this.photoJob.group!==e?.group)this.photoJob.ctrl.abort();return;}
    if(!e||!e.group||e.status!=="ready"||this.photoMaps.has(e)||(this.photoRetry.get(e)??0)>performance.now())return;
    const mesh=e.group.getObjectByName("terrain") as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
    if(!mesh)return;
    const job={entry:e,group:e.group,ctrl:new AbortController()};this.photoJob=job;
    void loadOrtho(e.x,e.y,job.ctrl.signal).then(canvas=>{
      if(job.ctrl.signal.aborted||!this.photoEnabled||e.group!==job.group)return;
      // 4 resident phototextures max; preserve the procedural texture for instant fallback.
      while(this.photoMaps.size>=4){const old=this.photoMaps.keys().next().value;if(!old)break;this.restorePhoto(old);}
      const p=new THREE.CanvasTexture(canvas);p.flipY=false;p.colorSpace=THREE.SRGBColorSpace;p.anisotropy=Math.min(this.aniso,8);p.needsUpdate=true;
      const m=mesh.material;this.photoMaps.set(e,{material:m,original:m.map,photo:p,color:m.color.clone()});m.map=p;m.color.set(0xffffff);m.needsUpdate=true;
      this.photoRetry.delete(e);
    }).catch(()=>{if(!job.ctrl.signal.aborted&&e.group===job.group)this.photoRetry.set(e,performance.now()+60000);}).finally(()=>{if(this.photoJob===job)this.photoJob=null;});
  }''')
    m=replace(m,'    const { tx, ty } = this.tileAt(pos.x, pos.z);','    const { tx, ty } = this.tileAt(pos.x, pos.z);\n    this.updatePhoto(tx,ty);')
    m=replace(m,'  private unload(e: Entry) {','  private unload(e: Entry) {\n    if(this.photoJob?.entry===e)this.photoJob.ctrl.abort();\n    this.restorePhoto(e);this.photoRetry.delete(e);')
    o['viewer/TileManager.ts']=m
    e=d['viewer/Engine.ts'];e=replace(e,'  weatherLabel: string | null;','  weatherLabel: string | null;\n  photoSource?: string;')
    e=replace(e,'  setVirtualKey(code: string, down: boolean) {','  setPhotoTerrain(enabled:boolean) { this.tiles.setPhotoTerrain(enabled); this.publish(true); }\n\n  setVirtualKey(code: string, down: boolean) {')
    e=replace(e,'      tile: tileKey(tx, ty),','      tile: tileKey(tx, ty),\n      photoSource: this.tiles.photoStatus(p.x,p.z),')
    o['viewer/Engine.ts']=e
    e=d['pages/Explorer.tsx'];e=replace(e,'  const [look, setLook] = useState<WorldLook>("cinema");','  const [look, setLook] = useState<WorldLook>("cinema");\n  const [photo, setPhoto] = useState(false);')
    e=replace(e,'          <div className="aaa-actions" aria-label="Rendu et navigation">','''          <div className="aaa-actions" aria-label="Rendu et navigation">
            <button type="button" aria-pressed={photo} onClick={()=>{const v=!photo;setPhoto(v);engine.current?.setPhotoTerrain(v);}} data-testid="ign-photo-toggle">{photo?"IGN : activé":"Photos IGN (pilote)"}</button>
            <span role="status" className="text-xs text-white" data-testid="ign-photo-source">{hud?.photoSource ?? "Synthétique"}</span>''')
    e=replace(e,'            <a href="https://openfreemap.org/"','            <a href="https://cartes.gouv.fr/" target="_blank" rel="noopener noreferrer" className="hover:underline">© IGN · BD ORTHO</a>{" · "}\n            <a href="https://openfreemap.org/"')
    e=replace(e,'                  <SearchBar onGo={onSearch} autoFocus />','''                  <SearchBar onGo={onSearch} autoFocus />
                  <button type="button" className="mt-3 rounded-xl border border-white/30 bg-slate-950/80 px-4 py-3 text-white" onClick={()=>goTo(47.559508,-1.401836,"La Meilleraye-de-Bretagne")}>Explorer la zone pilote</button>''')
    o['pages/Explorer.tsx']=e
    return o

def main():
    p=argparse.ArgumentParser();p.add_argument('repo',type=pathlib.Path);p.add_argument('--base-ref',required=True);p.add_argument('--apply',action='store_true');a=p.parse_args();root=a.repo.resolve();src=root/'frontend/src'
    def git(*args):return subprocess.check_output(['git','-C',str(root),*args],text=True).strip()
    if git('status','--porcelain'):raise SystemExit('Arbre de travail non propre.')
    subprocess.run(['git','-C',str(root),'merge-base','--is-ancestor',a.base_ref,'HEAD'],check=True)
    d={}
    for name,sha in BASE.items():
        if git('rev-parse',f'{a.base_ref}:frontend/src/{name}')!=sha:raise SystemExit('Base différente: '+name)
        d[name]=(src/name).read_text()
    if 'setWorldLook' not in d['viewer/Engine.ts']:raise SystemExit('Lot 3 requis')
    target=src/'viewer/ignOrtho.ts'
    if target.exists():raise SystemExit('Lot déjà présent')
    out=changes(d)
    if not a.apply: print('Dry-run OK');return
    for n,v in out.items():(src/n).write_text(v,encoding='utf-8',newline='\n')
    target.write_text((HERE/'ignOrtho.ts').read_text(),encoding='utf-8',newline='\n')
    print('Lot 4 appliqué. Exécuter typecheck, build et tests réels.')
if __name__=='__main__':main()
