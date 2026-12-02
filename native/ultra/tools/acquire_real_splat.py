"""Acquire one openly licensed real Scaniverse capture, not a georeferenced scene.
Keep source provenance, reduce deterministically only when necessary; no retraining.
"""
import hashlib
import json
import math
from pathlib import Path
import tempfile
import struct
from urllib.request import Request,urlopen
from splat_bundle import prepare, REQUIRED

URL="https://www.wakufactory.jp/wxr/splats/data/sakura1.ply"
LICENSE_PAGE="https://www.wakufactory.jp/wxr/splats/sample.html"
LIMIT=160*1024*1024
BUDGET=100000

def reduce(source,target):
    with source.open("rb") as f:
        header=[]
        while True:
            line=f.readline(16384)
            if not line:raise ValueError("truncated header")
            header.append(line.decode("ascii").strip())
            if sum(map(len,header))>16384:raise ValueError("header exceeds budget")
            if header[-1]=="end_header":break
        if header[:2]!=["ply","format binary_little_endian 1.0"]:raise ValueError("unsupported PLY format")
        index=None;count=0;fields=[]
        for i,line in enumerate(header[2:-1],2):
            p=line.split()
            if not p or p[0] in ("comment","obj_info"):continue
            if len(p)==3 and p[:2]==["element","vertex"] and index is None:
                index=i;count=int(p[2])
            elif len(p)==3 and p[:2]==["property","float"] and index is not None:
                fields.append(p[2])
            else:raise ValueError("unsupported vertex property")
        if not 0<count or not 1<=len(fields)<=62:raise ValueError("invalid point count")
        stride=4*len(fields);offset=f.tell()
        if source.stat().st_size-offset!=count*stride:raise ValueError("PLY byte count mismatch")
        if not REQUIRED<=set(fields) or len(set(fields))!=len(fields):
            raise ValueError("missing or duplicate Gaussian fields")
        # GDGS does not use normals. Scaniverse can export NaN in those slots.
        keep_fields=[k for k in fields if k in REQUIRED or k.startswith("f_rest_")]
        indices=[fields.index(k) for k in keep_fields]
        scale_indices=[keep_fields.index(f"scale_{i}") for i in range(3)]
        rotation_indices=[keep_fields.index(f"rot_{i}") for i in range(4)]
        candidates=min(BUDGET,count)
        valid=bytearray();rejected=0
        unpack=struct.Struct("<"+"f"*len(fields))
        pack=struct.Struct("<"+"f"*len(keep_fields))
        for j in range(candidates):
            i=j*count//candidates
            f.seek(offset+i*stride)
            row=unpack.unpack(f.read(stride))
            selected=[row[k] for k in indices]
            if (not all(math.isfinite(v) for v in selected)
                or any(abs(selected[k])>30 for k in scale_indices)
                or sum(selected[k]**2 for k in rotation_indices)<1e-12):
                rejected+=1;continue
            valid.extend(pack.pack(*selected))
        kept=candidates-rejected
        if kept<1:raise ValueError("no valid sampled Gaussians")
        new_header=["ply","format binary_little_endian 1.0",f"element vertex {kept}"]+["property float "+k for k in keep_fields]+["end_header"]
        target.write_bytes(("\n".join(new_header)+"\n").encode()+valid)
    return count,kept,rejected

def main():
    out=Path(__file__).resolve().parents[1]/"assets/splat"
    with tempfile.TemporaryDirectory() as d:
        raw=Path(d)/"source.ply";reduced=Path(d)/"reduced.ply"
        req=Request(URL,headers={"User-Agent":"StudioNiko-EarthStreet/1.0 (bounded CC0 integration test)"})
        digest=hashlib.sha256();size=0
        with urlopen(req,timeout=60) as response,raw.open("wb") as file:
            while chunk:=response.read(1024*1024):
                size+=len(chunk)
                if size>LIMIT:raise ValueError("source exceeds bounded download")
                digest.update(chunk);file.write(chunk)
        original,kept,rejected=reduce(raw,reduced)
        meta=prepare(reduced,out,[0,0,0],[0,0,180],1.,"Wakufactory Scaniverse sakura(trimmed): "+URL,"CC0-1.0",False)
        meta.update(source_url=URL,license_url=LICENSE_PAGE,source_sha256=digest.hexdigest(),source_bytes=size,original_points=original,reduction="uniform index sampling and invalid-record filtering",sampled_invalid=rejected,unused_attributes_removed=True,georeferenced=False)
        (out/"splat.json").write_text(json.dumps(meta,indent=2,allow_nan=False)+"\n")
        print("ULTRA_REAL_CAPTURE original=",original," kept=",kept," rejected=",rejected," source_sha256=",digest.hexdigest())
if __name__=="__main__":main()
