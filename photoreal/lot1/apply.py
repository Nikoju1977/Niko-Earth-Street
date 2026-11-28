#!/usr/bin/env python3
"""Apply narrowly scoped RAUS fusion to the inspected revision. No network, commit or push."""
import argparse, pathlib, hashlib, subprocess, sys
HERE = pathlib.Path(__file__).resolve().parent
P = pathlib.Path('frontend/src/viewer')
SHAS = {'Engine.ts':'2a2488cc22f890506327e161d8c1c573279a8768', 'TileManager.ts':'a288fbae9886b5a1040c85565757d1035b148ab9', 'buildTypes.ts':'8017ad20dbfbaad79807202a7fb3c272979484b5', 'tile.worker.ts':'ed9a14a3bf54ad593bb6cdf130bc60aeb8b71a9b'}
def replace(s, old, new):
    if s.count(old) != 1: raise ValueError(f'Expected unique anchor: {old[:100]!r}')
    return s.replace(old,new,1)
def make_changes(original):
    d=original.copy()
    d['buildTypes.ts']=replace(d['buildTypes.ts'], '  col: Float32Array;\n}', '  col: Float32Array;\n  index?: Uint16Array | Uint32Array;\n}')
    d['TileManager.ts']=replace(d['TileManager.ts'], '  g.computeBoundingSphere();\n  return g;', '  if (m.index) g.setIndex(new THREE.BufferAttribute(m.index, 1));\n  g.computeBoundingSphere();\n  return g;')
    w=d['tile.worker.ts']
    w=replace(w,'import { TILE_Z } from "./geo";', 'import { TILE_Z } from "./geo";\nimport { compactMesh } from "./compactMesh";')
    w=replace(w,'  const add = (m: MeshArrays) => list.push(m.pos.buffer, m.nor.buffer, m.uv.buffer, m.col.buffer);', '  const add = (m: MeshArrays) => {\n    list.push(m.pos.buffer, m.nor.buffer, m.uv.buffer, m.col.buffer);\n    if (m.index) list.push(m.index.buffer);\n  };')
    w=replace(w,'    const b = build(req, data, ter);', '''    const b = build(req, data, ter);
    // Leave terrain unindexed: RAUS stitches its borders using original vertex order.
    b.walls = compactMesh(b.walls);
    b.plainWalls = compactMesh(b.plainWalls);
    b.roofs = compactMesh(b.roofs);
    b.stationSigns = compactMesh(b.stationSigns);
    for (const g of b.groundWalls) g.arrays = compactMesh(g.arrays);
    for (const m of ROAD_MATS) b.roads[m] = compactMesh(b.roads[m]);''')
    d['tile.worker.ts']=w
    e=d['Engine.ts']
    e=replace(e,'import * as THREE from "three";', 'import * as THREE from "three";\nimport { nextQuality } from "./adaptiveQuality";')
    e=replace(e,'  private goodSeconds = 0;', '  private goodSeconds = 0;\n  private slowSeconds = 0;')
    e=replace(e,'''    if (this.fps < 24 && this.quality < 4) {
      this.quality++;
      this.goodSeconds = 0;
    } else if (this.fps > 55 && this.quality > 0) {
      if (++this.goodSeconds >= 4) {
        this.quality--;
        this.goodSeconds = 0;
      } else return;
    } else return;''','''    const q = nextQuality({ level: this.quality, slow: this.slowSeconds, fast: this.goodSeconds },
      this.fps, !this.busy && !document.hidden);
    this.goodSeconds = q.fast;
    this.slowSeconds = q.slow;
    if (q.level === this.quality) return;
    this.quality = q.level;''')
    d['Engine.ts']=e
    return d

def main():
    p=argparse.ArgumentParser();p.add_argument('repo',type=pathlib.Path);p.add_argument('--apply',action='store_true');p.add_argument('--allow-changed-base',action='store_true',help='Permit drift only if every exact anchor still matches; manual review required.');a=p.parse_args()
    root=a.repo.resolve(); viewer=root/P
    originals={}
    for name,expected in SHAS.items():
        data=(viewer/name).read_bytes(); actual=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
        # Git may normalize CRLF on Windows; use index-equivalent bytes if necessary.
        if actual!=expected:
            lf=data.replace(b'\r\n',b'\n'); actual=hashlib.sha1(b'blob '+str(len(lf)).encode()+b'\0'+lf).hexdigest()
        if actual!=expected and not a.allow_changed_base: raise SystemExit(f'Base changed: {name} ({actual}); no file written.')
        originals[name]=data.decode('utf-8').replace('\r\n','\n')
    changes=make_changes(originals)
    additions={viewer/n:(HERE/n).read_text() for n in ('compactMesh.ts','adaptiveQuality.ts')}
    additions[root/'OPEN-WORLD-NOTICE.md']=(HERE/'OPEN-WORLD-NOTICE.md').read_text()
    for path in additions:
        if path.exists(): raise SystemExit(f'Already exists: {path}; no file written.')
    if not a.apply: print('Dry-run OK: anchors and base checked. No files written. Use --apply to install.'); return
    status=subprocess.run(['git','-C',str(root),'status','--porcelain'],capture_output=True,text=True,check=True).stdout
    if status.strip(): raise SystemExit('Working tree not clean; no file written. Commit/stash existing changes first.')
    for name,content in changes.items(): (viewer/name).write_text(content,encoding='utf-8',newline='\n')
    for path,content in additions.items(): path.write_text(content,encoding='utf-8',newline='\n')
    print('Applied 4 source edits and 3 new files. Review git diff, typecheck and build. No commit/push performed.')
if __name__=='__main__': main()
