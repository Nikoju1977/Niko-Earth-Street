"""Convert a measured aerial E57 to a bounded, colored terrain mesh (not a watertight stadium scan)."""
import argparse,json,hashlib
from pathlib import Path
import numpy as np
import pye57
import trimesh
from scipy.spatial import Delaunay

def convert(source, output):
    e=pye57.E57(str(source))
    chunks=[]; colors=[]
    for i in range(e.scan_count):
        try:
            d=e.read_scan(i,colors=True,ignore_missing_fields=True)
        except Exception:
            d=e.read_scan(i,ignore_missing_fields=True)
        p=np.column_stack([d[k] for k in ("cartesianX","cartesianY","cartesianZ")]).astype(np.float64)
        c=np.column_stack([d[k] for k in ("colorRed","colorGreen","colorBlue")]) if all(k in d for k in ("colorRed","colorGreen","colorBlue")) else None
        if c is None:
            c=np.tile([160,160,160],(len(p),1))
        elif np.max(c,initial=0)>255:
            c=c.astype(float)/257
        valid=np.isfinite(p).all(axis=1)
        chunks.append(p[valid]);colors.append(np.clip(c[valid],0,255).astype(np.uint8))
    if not chunks: raise ValueError("No scans")
    p=np.concatenate(chunks); c=np.concatenate(colors)
    if len(p)<1000 or len(p)>8000000: raise ValueError("Unexpected point count")
    source_count=len(p)
    # E57 aerial coordinates are Z-up. Do not invent coverage outside observations.
    centre=np.median(p[:,:2],axis=0);p[:,:2]-=centre
    base=float(np.percentile(p[:,2],5));p[:,2]-=base
    # Retain one upper measured sample per cell; widen cells only to bound GPU use.
    spacing=.5
    while True:
        keys=np.floor(p[:,:2]/spacing).astype(np.int64)
        order=np.argsort(p[:,2])[::-1]
        _,keep=np.unique(keys[order],axis=0,return_index=True)
        ids=order[keep]
        if len(ids)<=100000: break
        spacing*=1.35
    p=p[ids];c=c[ids]
    if len(p)<1000: raise ValueError("Insufficient independent samples")
    tri=Delaunay(p[:,:2]).simplices
    q=p[tri]
    edges=np.linalg.norm(q-np.roll(q,1,axis=1),axis=2)
    horizontal=np.linalg.norm(q[:,:,:2]-np.roll(q[:,:,:2],1,axis=1),axis=2)
    valid=(horizontal.max(axis=1)<=spacing*3.2)&(edges.max(axis=1)<=max(4,spacing*5))
    tri=tri[valid]
    if len(tri)<1000: raise ValueError("Insufficient measured surface")
    # East, elevation, south: converting Z-up to glTF Y-up preserves winding.
    verts=np.column_stack([p[:,0],p[:,2],-p[:,1]])
    mesh=trimesh.Trimesh(vertices=verts,faces=tri,vertex_colors=np.column_stack([c,np.full(len(c),255,dtype=np.uint8)]),process=False)
    mesh.remove_unreferenced_vertices()
    output.parent.mkdir(parents=True,exist_ok=True)
    mesh.export(str(output))
    report={"source":"USGS 3DEP CA_LosAngeles_1_B23; colors USDA NAIP; Innerscene E57 distribution","source_sha256":hashlib.sha256(source.read_bytes()).hexdigest(),"glb_sha256":hashlib.sha256(output.read_bytes()).hexdigest(),"input_points":source_count,"vertices":len(mesh.vertices),"triangles":len(mesh.faces),"grid_m":spacing,"bounds_m":mesh.extents.tolist(),"limitations":"Aerial upper-surface triangulation, no inferred walls, no interior survey, not Berlin."}
    output.with_suffix(".json").write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))
    if output.stat().st_size>64*1024*1024: raise ValueError("GLB too large")
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("source",type=Path);a.add_argument("output",type=Path);v=a.parse_args();convert(v.source,v.output)
