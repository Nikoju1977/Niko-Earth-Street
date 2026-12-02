"""Pack an already reconstructed metric scene and its independent collision proxy.
No reconstruction is fabricated here. Input GLBs must be self-contained and aligned.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import shutil
import struct

LIMIT=100*1024*1024
def inspect(path,triangle_limit):
    if not 20<=path.stat().st_size<=LIMIT:raise ValueError("GLB size budget")
    raw=path.read_bytes()
    if struct.unpack_from("<4sII",raw)!=(b"glTF",2,len(raw)):raise ValueError("bad GLB header")
    size,kind=struct.unpack_from("<I4s",raw,12)
    if kind!=b"JSON" or size>len(raw)-20:raise ValueError("bad JSON chunk")
    g=json.loads(raw[20:20+size])
    if any("uri" in r for r in g.get("images",[])+g.get("buffers",[])):raise ValueError("external dependency")
    if g.get("extensionsRequired"):raise ValueError("normalize required extensions before import")
    if g.get("animations") or g.get("skins"):raise ValueError("static scan only")
    count=0
    for m in g.get("meshes",[]):
        for p in m["primitives"]:
            if p.get("mode",4)!=4:raise ValueError("triangle mesh required")
            a=g["accessors"][p["attributes"]["POSITION"]]
            if a["componentType"]!=5126 or a["type"]!="VEC3":raise ValueError("float XYZ required")
            count+=g["accessors"][p.get("indices",p["attributes"]["POSITION"])]["count"]//3
    if not 0<count<=triangle_limit:raise ValueError(f"triangle budget: {count}")
    return dict(sha256=hashlib.sha256(raw).hexdigest(),triangles=count,bytes=len(raw))

def prepare(visual,collision,out,source,license_id,spawn,synthetic=False,anchor=None):
    if not source.strip() or not license_id.strip():raise ValueError("source and license required")
    if len(spawn)!=3 or not all(math.isfinite(x) and abs(x)<10000 for x in spawn):raise ValueError("local metric spawn required")
    if anchor is not None and (len(anchor)!=2 or not all(map(math.isfinite,anchor)) or abs(anchor[0])>90 or abs(anchor[1])>180):raise ValueError("bad anchor")
    v=inspect(visual,1000000);c=inspect(collision,100000)
    if c["triangles"]>=v["triangles"]:raise ValueError("collision proxy must be simpler than visual")
    out.mkdir(parents=True,exist_ok=True)
    for p,name in [(visual,"visual.glb"),(collision,"collision.glb")]:
        dst=out/name
        if p.resolve()!=dst.resolve():shutil.copyfile(p,dst)
    manifest=dict(version=1,kind="synthetic_fixture" if synthetic else "user_declared_photogrammetry",
        source=source,license=license_id,axes="x east, y up, z south; local metres",
        spawn=list(spawn),anchor_wgs84=anchor,visual=v,collision=c,
        note="Source, scale, registration and rights are user declarations, not automatically verified.")
    (out/"scan.json").write_text(json.dumps(manifest,indent=2,allow_nan=False)+"\n")
    return manifest

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("visual",type=Path);p.add_argument("collision",type=Path);p.add_argument("out",type=Path)
    p.add_argument("--source",required=True);p.add_argument("--license",required=True);p.add_argument("--spawn",nargs=3,type=float,required=True)
    p.add_argument("--anchor",nargs=2,type=float);p.add_argument("--synthetic",action="store_true")
    a=p.parse_args();print(json.dumps(prepare(a.visual,a.collision,a.out,a.source,a.license,a.spawn,a.synthetic,a.anchor),indent=2))
