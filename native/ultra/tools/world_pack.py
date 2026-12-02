"""Prepare a bounded contiguous pack in one local metric CRS.
Online mode makes a maximum of nine small Overpass requests; never crawl the globe.
"""
import argparse
import json
from pathlib import Path
from global_sector import build

def make_pack(out,lat,lon,size=600,step=10,radius=1,sampler=None,osm_data=None,drive_side=None):
    if radius not in (0,1):raise ValueError("radius must be 0 or 1")
    out.mkdir(parents=True,exist_ok=True)
    records=[]
    for z in range(-radius,radius+1):
        for x in range(-radius,radius+1):
            name=f"s_{x}_{z}"
            meta=build(out/name,lat,lon,size,step,14,sampler,osm_data,(x*size,-z*size),out/"tile-cache",drive_side=drive_side)
            records.append(dict(x=x,z=z,path=f"{name}/survey.glb",elevation=meta["origin_elevation"]))
    datum=next(r["elevation"] for r in records if r["x"]==0 and r["z"]==0)
    manifest=dict(version=1,sector_size=size,center_wgs84=dict(lat=lat,lon=lon),datum=datum,synthetic=sampler is not None,sectors=records)
    (out/"world.json").write_text(json.dumps(manifest,indent=2)+"\n")
    return manifest

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("out",type=Path);p.add_argument("--lat",type=float,required=True);p.add_argument("--lon",type=float,required=True)
    p.add_argument("--size",type=int,default=600);p.add_argument("--step",type=int,default=10)
    p.add_argument("--fixture",action="store_true",help="synthetic test only")
    p.add_argument("--drive-side",choices=("left","right"))
    a=p.parse_args()
    print(json.dumps(make_pack(a.out,a.lat,a.lon,a.size,a.step,sampler=(lambda lat,lon:100+lat*20+lon*10) if a.fixture else None,osm_data={"elements":[]} if a.fixture else None,drive_side=a.drive_side)))
