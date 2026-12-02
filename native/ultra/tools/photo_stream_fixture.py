"""Create two explicitly synthetic locally registered captures for streaming tests."""
import json
import hashlib
from pathlib import Path
from splat_bundle import fixture as splat_fixture
from geo_splat_registration import register

def fixture(assets):
    root=assets/"photo_tiles";root.mkdir(parents=True,exist_ok=True)
    survey=assets/"survey.glb"
    rows=[]
    for name,x,z in [("near",100,50),("far",100,180)]:
        tile=root/name
        splat_fixture(tile)
        controls=[dict(capture_xyz=[a,b,c],survey_xyz=[x+a,4+b,z+c]) for a,b,c in [(0,0,0),(2,0,0),(0,0,3),(1,1,1)]]
        p=tile/"controls.json";p.write_text(json.dumps(controls))
        register(survey,tile,p,tile/"registration.json")
        rows.append(dict(id=name,radius_m=3))
    (root/"index.json").write_text(json.dumps(dict(version=1,synthetic=True,survey_sha256=hashlib.sha256(survey.read_bytes()).hexdigest(),tiles=rows)))
