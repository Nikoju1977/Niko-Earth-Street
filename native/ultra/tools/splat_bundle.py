"""Validate bounded uncompressed degree-0..3 Gaussian PLY before Godot import.
Only standard little-endian float Gaussian vertex rows are accepted.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import shutil
import struct

MAX_POINTS=250000
MAX_BYTES=80*1024*1024
REQUIRED={"x","y","z","f_dc_0","f_dc_1","f_dc_2","opacity","scale_0","scale_1","scale_2","rot_0","rot_1","rot_2","rot_3"}

def inspect(path):
    if path.stat().st_size>MAX_BYTES:raise ValueError("PLY file budget")
    raw=path.read_bytes()
    marker=b"end_header\n"
    end=raw.find(marker,0,16384)
    if end<0:raise ValueError("PLY header")
    lines=raw[:end].decode("ascii").splitlines()
    if lines[:2]!=["ply","format binary_little_endian 1.0"]:raise ValueError("binary little-endian PLY required")
    names=[];count=0
    for line in lines[2:]:
        p=line.split()
        if not p or p[0] in ("comment","obj_info"):continue
        if p[:2]==["element","vertex"] and not count:count=int(p[2])
        elif p[:2]==["property","float"] and count:names.append(p[2])
        else:raise ValueError("unsupported PLY element/property")
    if not 0<count<=MAX_POINTS or not REQUIRED<=set(names) or len(names)!=len(set(names)) or len(names)>62:raise ValueError("point or attribute budget")
    rest={n for n in names if n.startswith("f_rest_")}
    if len(rest) not in (0,9,24,45) or rest!={f"f_rest_{i}" for i in range(len(rest))}:raise ValueError("invalid SH layout")
    start=end+len(marker)
    stride=len(names)*4
    if len(raw)-start!=count*stride:raise ValueError("PLY length mismatch")
    for row in struct.iter_unpack("<"+"f"*len(names),raw[start:]):
        if not all(math.isfinite(x) for x in row):raise ValueError("nonfinite Gaussian")
    return dict(points=count,sha256=hashlib.sha256(raw).hexdigest(),bytes=len(raw))

def prepare(source,out,position,rotation,scale,provenance,license_id,synthetic=False):
    if not provenance.strip() or not license_id.strip():raise ValueError("source/license")
    if not all(math.isfinite(v) for v in [*position,*rotation,scale]) or not .001<=scale<=1000:raise ValueError("transform")
    meta=inspect(source)
    out.mkdir(parents=True,exist_ok=True)
    dst=out/"capture.ply"
    if source.resolve()!=dst.resolve():shutil.copyfile(source,dst)
    meta.update(version=1,position=position,rotation_degrees=rotation,scale=scale,source=provenance,license=license_id,synthetic=synthetic)
    (out/"splat.json").write_text(json.dumps(meta,indent=2,allow_nan=False)+"\n")
    return meta

def fixture(out):
    out.mkdir(parents=True,exist_ok=True)
    p=out/"fixture.ply"
    fields=["x","y","z","nx","ny","nz","f_dc_0","f_dc_1","f_dc_2","opacity","scale_0","scale_1","scale_2","rot_0","rot_1","rot_2","rot_3"]
    rows=[(i*.2,j*.2,0.,0.,0.,1.,.6,-.3,-.4,3.,-2.,-2.,-2.,1.,0.,0.,0.) for i in range(10) for j in range(10)]
    p.write_bytes(("ply\nformat binary_little_endian 1.0\nelement vertex 100\n"+"".join("property float "+k+"\n" for k in fields)+"end_header\n").encode()+b"".join(struct.pack("<"+"f"*len(fields),*r) for r in rows))
    result=prepare(p,out,[105,4,65],[0,0,180],1.,"synthetic Gaussian fixture","CC0",True)
    p.unlink()
    return result

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("source",type=Path);p.add_argument("out",type=Path)
    p.add_argument("--position",nargs=3,type=float,required=True);p.add_argument("--rotation",nargs=3,type=float,required=True);p.add_argument("--scale",type=float,required=True)
    p.add_argument("--source",dest="provenance",required=True);p.add_argument("--license",required=True)
    a=p.parse_args();print(json.dumps(prepare(a.source,a.out,a.position,a.rotation,a.scale,a.provenance,a.license)))
