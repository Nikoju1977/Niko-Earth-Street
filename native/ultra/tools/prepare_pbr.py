"""Reuse Studio Niko's curated Poly Haven CC0 downloader and verify the bundle.
Fixture mode generates tiny synthetic maps for CI; never labels them photographs.
"""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]/"assets/pbr"
ROAD_ASSETS={"concrete":"concrete_floor_01","paving":"cobblestone_01","gravel":"gravel_floor","earth":"dirt_floor"}
LABELS=("asphalt","plaster","path",*ROAD_ASSETS)
KINDS=("color","normal","roughness")

def validate(root, synthetic=False):
    data=json.loads((root/"manifest.json").read_text())
    if data["license"]!="CC0" or bool(data.get("synthetic",False))!=synthetic:
        raise ValueError("unexpected license or fixture flag")
    records={r["file"]:r for r in data["files"]}
    for label in LABELS:
        for kind in KINDS:
            name=f"{label}-{kind}.jpg"
            file=root/name
            if hashlib.sha256(file.read_bytes()).hexdigest()!=records[name]["sha256"]:
                raise ValueError("hash mismatch: "+name)
            with Image.open(file) as im:
                if im.format!="JPEG" or im.size!=((16,16) if synthetic else (1024,1024)):
                    raise ValueError("invalid texture: "+name)
                im.verify()
    return len(LABELS)*len(KINDS)

def fixture(root):
    root.mkdir(parents=True,exist_ok=True)
    records=[]
    for label in LABELS:
        for kind in KINDS:
            p=root/f"{label}-{kind}.jpg"
            rgb={"color":(90,110,85),"normal":(128,128,255),"roughness":(190,190,190)}[kind]
            Image.new("RGB",(16,16),rgb).save(p,quality=95)
            records.append(dict(file=p.name,source="synthetic test fixture",sha256=hashlib.sha256(p.read_bytes()).hexdigest()))
    (root/"manifest.json").write_text(json.dumps(dict(license="CC0",synthetic=True,files=records)))

def acquire(root):
    original=Path(__file__).resolve().parents[3]/"photoreal/fetch_pbr.py"
    spec=importlib.util.spec_from_file_location("studio_pbr",original)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    mod.ROOT=root
    mod.ASSETS={k:v for k,v in mod.ASSETS.items() if k in LABELS}
    mod.ASSETS.update(ROAD_ASSETS)
    if set(mod.ASSETS)!=set(LABELS):raise ValueError("incomplete texture catalogue")
    mod.main()

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--out",type=Path,default=ROOT)
    p.add_argument("--fixture",action="store_true")
    args=p.parse_args()
    (fixture if args.fixture else acquire)(args.out)
    print("ULTRA_PBR validated=",validate(args.out,args.fixture)," synthetic=",args.fixture)
