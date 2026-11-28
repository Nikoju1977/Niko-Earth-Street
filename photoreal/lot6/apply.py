#!/usr/bin/env python3
import argparse,pathlib,subprocess
HERE=pathlib.Path(__file__).resolve().parent
BASE={'viewer/Engine.ts':'2a2488cc22f890506327e161d8c1c573279a8768','pages/Explorer.tsx':'c4f876045e511569f6a93d9d7e43ae751fc0dce2'}
def replace(s,a,b):
 if s.count(a)!=1:raise ValueError('Ancre non unique: '+a[:100])
 return s.replace(a,b,1)
def changes(d):
 e=d['viewer/Engine.ts'];e=replace(e,'import { SurveyLayer } from "./SurveyLayer";','import { SurveyLayer } from "./SurveyLayer";\nimport { StreetLayer } from "./StreetLayer";');e=replace(e,'  private survey: SurveyLayer;','  private survey: SurveyLayer;\n  private streetMesh: StreetLayer;');e=replace(e,'    this.tiles.onError = (m) => this.cb.onError(m);','    this.streetMesh = new StreetLayer(this.scene);\n    this.tiles.onError = (m) => this.cb.onError(m);');e=replace(e,'    this.survey.dispose();','    this.streetMesh.dispose();\n    this.survey.dispose();');e=replace(e,'  surveySource?: string;','  surveySource?: string;\n  streetSource?: string;');e=replace(e,'  setSurvey(enabled:boolean)', '  setStreetMesh(enabled:boolean) { this.streetMesh.setEnabled(enabled); this.publish(true); }\n\n  setSurvey(enabled:boolean)');e=replace(e,'this.survey.update(st.tx,st.ty,this.tiles.origin);','this.survey.update(st.tx,st.ty,this.tiles.origin);\n      this.streetMesh.update(this.tiles.origin,p.x,p.z);');e=replace(e,'      surveySource: this.survey.getStatus(),','      surveySource: this.survey.getStatus(),\n      streetSource: this.streetMesh.getStatus(),')
 p=d['pages/Explorer.tsx'];p=replace(p,'  const [survey,setSurvey] = useState(false);','  const [survey,setSurvey] = useState(false);\n  const [streetMesh,setStreetMesh] = useState(false);');p=replace(p,'          <div className="aaa-actions" aria-label="Rendu et navigation">','''          <div className="aaa-actions" aria-label="Rendu et navigation">
            <button type="button" aria-pressed={streetMesh} onClick={()=>{const v=!streetMesh;setStreetMesh(v);engine.current?.setStreetMesh(v);}} data-testid="street-preview-toggle">{streetMesh?"Quitter aperçu":"Aperçu façades 3D"}</button>
            {streetMesh && <span role="status" className="text-xs text-white">{hud?.streetSource ?? "Recherche"} · Superposition de contrôle</span>}''');return {'viewer/Engine.ts':e,'pages/Explorer.tsx':p}
def main():
 p=argparse.ArgumentParser();p.add_argument('repo',type=pathlib.Path);p.add_argument('--base-ref',required=True);p.add_argument('--apply',action='store_true');a=p.parse_args();root=a.repo.resolve();src=root/'frontend/src'
 def git(*args):return subprocess.check_output(['git','-C',str(root),*args],text=True).strip()
 if git('status','--porcelain'):raise SystemExit('Arbre de travail non propre')
 subprocess.run(['git','-C',str(root),'merge-base','--is-ancestor',a.base_ref,'HEAD'],check=True)
 d={}
 for n,sha in BASE.items():
  if git('rev-parse',f'{a.base_ref}:frontend/src/{n}')!=sha:raise SystemExit('Base différente: '+n)
  d[n]=(src/n).read_text()
 target=src/'viewer/StreetLayer.ts'
 if target.exists():raise SystemExit('Lot déjà présent')
 out=changes(d)
 if not a.apply:print('Dry-run OK');return
 for n,v in out.items():(src/n).write_text(v,encoding='utf-8',newline='\n')
 target.write_text((HERE/'StreetLayer.ts').read_text(),encoding='utf-8',newline='\n');print('Lot 6 appliqué; typecheck/build/tests navigateur requis')
if __name__=='__main__':main()
