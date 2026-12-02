"""Fit a metric yaw/scale/translation between imported GDGS coordinates and a survey.
Control points refer to the imported, centered capture AFTER the GDGS Z=180° correction.
Target coordinates are local survey metres (X east, Y up, Z south).
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

def fit(pairs,max_rmse=.5):
    if not 3<=len(pairs)<=100 or not 0<max_rmse<=2:raise ValueError("control point budget or tolerance")
    src=[p["capture_xyz"] for p in pairs];dst=[p["survey_xyz"] for p in pairs]
    if any(len(p)!=3 or not all(math.isfinite(v) and abs(v)<100000 for v in p) for p in src+dst):raise ValueError("invalid control coordinates")
    def mean(points):return [sum(p[k] for p in points)/len(points) for k in range(3)]
    a,b=mean(src),mean(dst)
    u=[[p[k]-a[k] for k in range(3)] for p in src];v=[[p[k]-b[k] for k in range(3)] for p in dst]
    xx=sum(p[0]**2 for p in u);zz=sum(p[2]**2 for p in u);xz=sum(p[0]*p[2] for p in u)
    denom=xx+zz
    if denom<1e-8 or xx*zz-xz*xz<1e-6*denom**2:raise ValueError("control points must span a horizontal area")
    dot=sum(p[0]*q[0]+p[2]*q[2] for p,q in zip(u,v))
    cross=sum(p[2]*q[0]-p[0]*q[2] for p,q in zip(u,v))
    scale=math.hypot(dot,cross)/denom
    if not .001<=scale<=1000:raise ValueError("invalid fit scale")
    yaw=math.atan2(cross,dot);co,si=math.cos(yaw),math.sin(yaw)
    def rotate(p):return [scale*(co*p[0]+si*p[2]),scale*p[1],scale*(-si*p[0]+co*p[2])]
    shift=[q-r for q,r in zip(b,rotate(a))]
    def transform(p):return [q+r for q,r in zip(shift,rotate(p))]
    errors=[math.dist(transform(p),q) for p,q in zip(src,dst)]
    rmse=math.sqrt(sum(e*e for e in errors)/len(errors))
    if rmse>max_rmse or max(errors)>max_rmse*2:raise ValueError(f"registration residual too high: {rmse:.4f} m")
    return dict(position=shift,yaw_degrees=math.degrees(yaw),scale=scale,rmse_m=rmse,max_error_m=max(errors),control_count=len(pairs),controls=pairs)

def register(survey,splat,controls,out,max_rmse=.5):
    sm=json.loads(survey.with_suffix(".source.json").read_text())
    gm=json.loads((splat/"splat.json").read_text())
    if not isinstance(sm.get("synthetic"),bool) or not isinstance(gm.get("synthetic"),bool) or sm["synthetic"]!=gm["synthetic"]:raise ValueError("synthetic and real sources must not be mixed")
    pairs=json.loads(controls.read_text())
    result=fit(pairs,max_rmse)
    digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
    result.update(version=1,synthetic=sm["synthetic"],survey_sha256=digest(survey),capture_sha256=digest(splat/"capture.ply"),survey_metadata_sha256=digest(survey.with_suffix(".source.json")),capture_metadata_sha256=digest(splat/"splat.json"),coordinate_contract="centered GDGS after Z180 to local survey XYZ",source="user-provided control correspondences",tolerance_m=max_rmse)
    if result["capture_sha256"]!=gm["sha256"]:raise ValueError("capture digest mismatch")
    out.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
    return result

def fixture(assets):
    from test_dem_to_glb import fixture as terrain_fixture
    from test_map_geometry import map_fixture
    from dem_to_glb import convert
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        src=Path(d)/"terrain.asc";maps=Path(d)/"map.json"
        terrain_fixture(src);map_fixture(maps)
        convert(src,assets/"survey.glb","EPSG:2154","synthetic fixture","CC0",True,maps,"synthetic map","CC0")
    co,si=math.cos(.3),math.sin(.3)
    pairs=[]
    for x,y,z in [(0,0,0),(2,0,0),(0,0,3),(1,1,1)]:
        pairs.append(dict(capture_xyz=[x,y,z],survey_xyz=[105+1.5*(co*x+si*z),4+1.5*y,65+1.5*(-si*x+co*z)]))
    controls=assets/"registration-controls.json";controls.write_text(json.dumps(pairs))
    return register(assets/"survey.glb",assets/"splat",controls,assets/"registration.json")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("survey",type=Path);p.add_argument("splat",type=Path);p.add_argument("controls",type=Path);p.add_argument("out",type=Path);p.add_argument("--max-rmse",type=float,default=.5)
    a=p.parse_args();print(json.dumps(register(a.survey,a.splat,a.controls,a.out,a.max_rmse),indent=2))
