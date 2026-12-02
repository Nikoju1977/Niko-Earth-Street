"""Synthetic nine-sector geography + two registered captures in adjacent sectors."""
import hashlib
import json
from pathlib import Path
from world_pack import make_pack
from splat_bundle import fixture as splat_fixture
from geo_splat_registration import register

def fixture(assets):
    world=assets/"world"
    make_pack(world,47.56,-1.4,200,10,sampler=lambda lat,lon:100+lat*20+lon*10,osm_data={"elements":[]})
    root=assets/"photo_tiles";root.mkdir(parents=True,exist_ok=True)
    rows=[]
    for name,z,local_z in [("pack_center",0,175),("pack_south",1,25)]:
        tile=root/name
        splat_fixture(tile)
        pairs=[dict(capture_xyz=[a,b,c],survey_xyz=[100+a,4+b,local_z+c]) for a,b,c in [(0,0,0),(2,0,0),(0,0,3),(1,1,1)]]
        p=tile/"controls.json";p.write_text(json.dumps(pairs))
        register(world/f"s_0_{z}"/"survey.glb",tile,p,tile/"registration.json")
        rows.append(dict(id=name,radius_m=3,sector=[0,z]))
    (root/"pack-index.json").write_text(json.dumps(dict(version=1,synthetic=True,world_sha256=hashlib.sha256((world/"world.json").read_bytes()).hexdigest(),tiles=rows)))
