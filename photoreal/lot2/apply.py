#!/usr/bin/env python3
import argparse, hashlib, pathlib, subprocess
HERE=pathlib.Path(__file__).resolve().parent
SHAS={'index.css':'1bf72d87a1efac39039cc4131aa857daa084cdeb','pages/Explorer.tsx':'c4f876045e511569f6a93d9d7e43ae751fc0dce2','components/hud/TouchPad.tsx':'abb851ef55d299adb294c5487bb0cb3538e30451','components/hud/SearchBar.tsx':'ec524314379684976553d33a2674a939cf6d63dd','viewer/materials.ts':'fcea219862b050324b751313a6b01ec0daf39301'}
def replace(s,a,b):
    if s.count(a)!=1: raise ValueError(f'Anchor not unique: {a[:90]}')
    return s.replace(a,b,1)
def changes(d):
    out=dict(d)
    e=d['pages/Explorer.tsx']
    e=replace(e,'  const [help, setHelp] = useState(false);','  const [help, setHelp] = useState(false);\n  const [immersive, setImmersive] = useState(false);')
    e=replace(e,'<div className="fixed inset-0 overflow-hidden bg-[#090D14] select-none" data-testid="france-3d-explorer-container">','<div className="raus-world fixed inset-0 overflow-hidden bg-[#090D14] select-none" data-immersive={immersive} data-testid="france-3d-explorer-container">')
    e=replace(e,'      {plan && hud && (\n        <div','      {plan && hud && (\n        <div data-testid="world-minimap"')
    e=replace(e,'      <SceneLabels engine={engine} />\n      <TownSign engine={engine} mode={mode} />','      {!immersive && <SceneLabels engine={engine} />}\n      {!immersive && <TownSign engine={engine} mode={mode} />}')
    e=replace(e,'<header className="pointer-events-auto absolute top-4 right-4 left-4','<header data-testid="world-header" className="pointer-events-auto absolute top-4 right-4 left-4')
    e=replace(e,'<div className="pointer-events-auto absolute right-4 bottom-4 flex flex-col items-end gap-3">','<div data-testid="world-radar" className="pointer-events-auto absolute right-4 bottom-4 flex flex-col items-end gap-3">')
    e=replace(e,'            <a href="https://openfreemap.org/"','            <a href="https://www.lechasseur.art" target="_blank" rel="noopener noreferrer" className="hover:underline">RAUS · lechasseur.art</a>{" · "}\n            <a href="https://openfreemap.org/"')
    e=replace(e,'      {/* Travel overlay */}', '''      {!splash && <>
        <button type="button" className="world-focus" data-testid="world-focus" aria-pressed={immersive}
          onClick={() => setImmersive(v => !v)}>{immersive ? "Afficher le HUD" : "Mode cinéma"}</button>
        {hud && <div className="world-status" aria-label="Télémétrie de déplacement">
          <div><span>VITESSE</span><strong>{Math.round(hud.speedKmh)}</strong> km/h</div>
          <div><span>CAP</span><strong>{Math.round(hud.heading)}°</strong></div>
          <div><span>HAUTEUR</span><strong>{Math.round(hud.altitude)}</strong> m</div>
        </div>}
      </>}

      {/* Travel overlay */}''')
    out['pages/Explorer.tsx']=e
    out['index.css']=d['index.css']+'\n'+(HERE/'immersive.css').read_text()
    out['components/hud/TouchPad.tsx']=(HERE/'TouchPad.tsx').read_text()
    s=d['components/hud/SearchBar.tsx']
    s=replace(s,'Math.min(a + 1, results.length - 1)','Math.max(0, Math.min(a + 1, results.length - 1))')
    s=replace(s,'placeholder="Rechercher une adresse, ville, lieu dans le monde…"','placeholder="Une adresse, une ville, un lieu…"')
    out['components/hud/SearchBar.tsx']=s
    m=d['viewer/materials.ts']
    m=replace(m,'  const facade = canvas(256, 256, (g) => {','  const facade = canvas(512, 512, (g) => {\n    g.scale(2, 2);')
    m=replace(m,'    g.fillRect(62, 202, 132, 7); // sill shadow','''    g.fillRect(62, 202, 132, 7); // sill shadow
    // Fine details in logical UV coordinates; unchanged building scale.
    g.fillStyle = "rgba(255,255,255,.25)";
    g.fillRect(76, 62, 104, 1.5);
    g.fillRect(76, 62, 1.5, 130);
    g.fillStyle = "rgba(15,24,32,.16)";
    g.fillRect(181, 60, 2, 135);
    g.fillRect(74, 194, 109, 2);
    g.fillStyle = "rgba(220,237,251,.10)";
    g.beginPath(); g.moveTo(76,64); g.lineTo(120,64); g.lineTo(76,111); g.closePath(); g.fill();
    g.fillStyle = "#d8d1c5";
    g.fillRect(60, 199, 136, 4);
    g.fillStyle = "rgba(80,65,48,.09)";
    for (let y = 16; y < 246; y += 16) {
      g.fillRect(0,y,60,.5); g.fillRect(196,y,60,.5);
    }''')
    out['viewer/materials.ts']=m
    return out

def main():
    p=argparse.ArgumentParser();p.add_argument('repo',type=pathlib.Path);p.add_argument('--apply',action='store_true');a=p.parse_args()
    root=a.repo.resolve(); base=root/'frontend/src'; d={}
    for name,expected in SHAS.items():
        data=(base/name).read_bytes().replace(b'\r\n',b'\n'); sha=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
        if sha!=expected: raise SystemExit(f'Base différente: {name} ({sha}). Aucun fichier écrit.')
        d[name]=data.decode()
    out=changes(d)
    if not a.apply: print('Dry-run OK: 5 fichiers vérifiés.'); return
    if subprocess.check_output(['git','-C',str(root),'status','--porcelain'],text=True).strip(): raise SystemExit('Arbre de travail non propre. Aucun fichier écrit.')
    for name,s in out.items(): (base/name).write_text(s,encoding='utf-8',newline='\n')
    print('5 fichiers modifiés. Exécuter typecheck, build et tests navigateur avant commit.')
if __name__=='__main__':main()
