#!/usr/bin/env python3
import argparse,pathlib,subprocess
HERE=pathlib.Path(__file__).resolve().parent
BASE={'viewer/Engine.ts':'2a2488cc22f890506327e161d8c1c573279a8768','viewer/TileManager.ts':'a288fbae9886b5a1040c85565757d1035b148ab9','pages/Explorer.tsx':'c4f876045e511569f6a93d9d7e43ae751fc0dce2'}
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('Ancre non unique: '+a[:120])
    return s.replace(a,b,1)
def changes(d):
    o=dict(d);m=d['viewer/TileManager.ts']
    m=replace(m,'  private photoEnabled = false;','''  private photoEnabled = false;
  private hiddenSurveyKey: string | null = null;
  setSurveyHidden(key:string,hide:boolean) {
    if(hide){this.hiddenSurveyKey=key;}else if(this.hiddenSurveyKey===key){this.hiddenSurveyKey=null;}
    const group=this.tiles.get(key)?.group;if(group)group.visible=!hide;
  }''')
    m=replace(m,'    e.group = g;','    g.visible = this.hiddenSurveyKey !== e.key;\n    e.group = g;')
    m=replace(m,'  reset(origin: Origin) {','  reset(origin: Origin) {\n    this.hiddenSurveyKey = null;')
    o['viewer/TileManager.ts']=m
    e=d['viewer/Engine.ts'];e=replace(e,'import { nextQuality } from "./adaptiveQuality";','import { nextQuality } from "./adaptiveQuality";\nimport { SurveyLayer } from "./SurveyLayer";')
    e=replace(e,'  private tiles: TileManager;','  private tiles: TileManager;\n  private survey: SurveyLayer;')
    e=replace(e,'    this.tiles.onError = (m) => this.cb.onError(m);','    this.survey = new SurveyLayer(this.scene,(key,hide)=>this.tiles.setSurveyHidden(key,hide));\n    this.tiles.onError = (m) => this.cb.onError(m);')
    e=replace(e,'    this.tiles.dispose();','    this.survey.dispose();\n    this.tiles.dispose();')
    e=replace(e,'  photoSource?: string;','  photoSource?: string;\n  surveySource?: string;')
    e=replace(e,'  setPhotoTerrain(enabled:boolean)', '  setSurvey(enabled:boolean) { this.survey.setEnabled(enabled); this.publish(true); }\n\n  setPhotoTerrain(enabled:boolean)')
    e=replace(e,'      this.tiles.update(p, this.vel, this.agl, this.yaw, this.mode === "fly");','      this.tiles.update(p, this.vel, this.agl, this.yaw, this.mode === "fly");\n      const st=this.tiles.tileAt(p.x,p.z);this.survey.update(st.tx,st.ty,this.tiles.origin);')
    e=replace(e,'      photoSource: this.tiles.photoStatus(p.x,p.z),','      photoSource: this.tiles.photoStatus(p.x,p.z),\n      surveySource: this.survey.getStatus(),')
    o['viewer/Engine.ts']=e
    e=d['pages/Explorer.tsx'];e=replace(e,'  const [photo, setPhoto] = useState(false);','  const [photo, setPhoto] = useState(false);\n  const [survey,setSurvey] = useState(false);')
    e=replace(e,'          <div className="aaa-actions" aria-label="Rendu et navigation">','''          <div className="aaa-actions" aria-label="Rendu et navigation">
            <button type="button" aria-pressed={survey} onClick={()=>{const v=!survey;setSurvey(v);engine.current?.setSurvey(v);}} data-testid="survey-toggle">{survey?"Quitter relevé 3D":"Relevé 3D"}</button>
            {survey && <span role="status" className="text-xs text-white" data-testid="survey-status">{hud?.surveySource ?? "Recherche"} · Collisions RAUS indicatives</span>}''')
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
    if 'setPhotoTerrain' not in d['viewer/Engine.ts']:raise SystemExit('Lot 4 requis')
    for n in ('SurveyLayer.ts','surveyManifest.ts'):
        if (src/'viewer'/n).exists():raise SystemExit('Lot déjà présent')
    out=changes(d)
    if not a.apply: print('Dry-run OK');return
    for n,v in out.items():(src/n).write_text(v,encoding='utf-8',newline='\n')
    for n in ('SurveyLayer.ts','surveyManifest.ts'):(src/'viewer'/n).write_text((HERE/n).read_text(),encoding='utf-8',newline='\n')
    print('Lot 5 appliqué. Exécuter typecheck, build et tests réels.')
if __name__=='__main__':main()
