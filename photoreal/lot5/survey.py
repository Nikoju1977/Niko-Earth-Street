#!/usr/bin/env python3
"""Convert a complete Web Mercator z14 tile from georeferenced DSM + RGB orthophoto into a GLB.
No fabricated fill: nodata aborts. Source rasters must share a verified vertical datum with RAUS.
"""
import argparse, json, math, pathlib
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds
from PIL import Image
import trimesh
R=20037508.343
N=2**14

def bounds(x,y):
    if not (0<=x<N and 0<=y<N): raise ValueError('Invalid tile')
    d=2*R/N
    return (-R+x*d,R-(y+1)*d,-R+(x+1)*d,R-y*d)

def center_scale(y):
    lat=math.atan(math.sinh(math.pi*(1-2*(y+.5)/N)))
    return 2*R/N*math.cos(lat)

def tile_at(lat,lon):
    if not (-85.05112878<lat<85.05112878 and -180<=lon<180):raise ValueError('Invalid coordinates')
    return math.floor((lon+180)/360*N), math.floor((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*N)

def read_grid(file,box,n,bands,resampling):
    with rasterio.open(file) as src:
        if src.crs is None: raise ValueError('Missing source CRS')
        dst=np.full((len(bands),n,n),np.nan,dtype=np.float32)
        for i,b in enumerate(bands):
            data=src.read(b,masked=True).astype('float32').filled(np.nan)
            reproject(data,dst[i],src_transform=src.transform,src_crs=src.crs,src_nodata=np.nan,dst_transform=from_bounds(*box,n,n),dst_crs='EPSG:3857',dst_nodata=np.nan,resampling=resampling)
    if not np.isfinite(dst).all():raise ValueError(f'Incomplete coverage or nodata: {file}')
    return dst

def mesh_from_grid(h,rgb,scale):
    n=h.shape[0]
    if h.shape!=(n,n) or n<2 or not np.isfinite(h).all():raise ValueError('Invalid grid')
    v=np.linspace(0,1,n)
    u,w=np.meshgrid(v,v)
    vertices=np.column_stack(((u.ravel()-.5)*scale,h.ravel(),(w.ravel()-.5)*scale))
    a=(np.arange(n-1)[:,None]*n+np.arange(n-1)[None,:]).ravel()
    faces=np.stack([np.column_stack((a,a+n,a+1)),np.column_stack((a+1,a+n,a+n+1))],axis=1).reshape(-1,3)
    uv=np.column_stack((u.ravel(),1-w.ravel()))
    material=trimesh.visual.material.PBRMaterial(baseColorTexture=Image.fromarray(rgb),roughnessFactor=1.,metallicFactor=0.)
    return trimesh.Trimesh(vertices=vertices,faces=faces,visual=trimesh.visual.TextureVisuals(uv=uv,material=material),process=False)

def generate(dsm,ortho,x,y,out,n=257,tex=2048,source='',datum=''):
    if n not in (129,257,513,1025) or tex not in (512,1024,2048,4096):raise ValueError('Unsupported grid or texture size')
    if not source.strip() or not datum.strip():raise ValueError('Source and verified vertical datum required')
    box=bounds(x,y);d=(box[2]-box[0])/(n-1)/2
    h=read_grid(dsm,(box[0]-d,box[1]-d,box[2]+d,box[3]+d),n,[1],Resampling.bilinear)[0]
    rgb=read_grid(ortho,box,tex,[1,2,3],Resampling.bilinear).transpose(1,2,0)
    if rgb.min()<0 or rgb.max()>255:raise ValueError('Orthophoto must use RGB 8-bit values')
    mesh=mesh_from_grid(h,np.rint(rgb).astype(np.uint8),center_scale(y))
    out.mkdir(parents=True,exist_ok=True)
    name=f'{x}-{y}.glb';blob=trimesh.exchange.gltf.export_glb(mesh.scene(),include_normals=True)
    if len(blob)>40*1024*1024:raise ValueError('GLB exceeds 40 MiB; use smaller grid/texture')
    manifest={'version':1,'z':14,'x':x,'y':y,'model':name,'source':source,'datum':datum,'grid':n,'texture':tex,'kind':'lidar-dsm-ortho','scale':center_scale(y),'complete':True}
    (out/name).write_bytes(blob);(out/f'{x}-{y}.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    return manifest

def main():
    p=argparse.ArgumentParser();p.add_argument('--dsm',required=True);p.add_argument('--ortho',required=True);p.add_argument('--lat',type=float,required=True);p.add_argument('--lon',type=float,required=True);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--grid',type=int,default=257);p.add_argument('--texture',type=int,default=2048);p.add_argument('--source',required=True);p.add_argument('--datum',required=True);a=p.parse_args();x,y=tile_at(a.lat,a.lon);print(json.dumps(generate(a.dsm,a.ortho,x,y,a.out,a.grid,a.texture,a.source,a.datum),indent=2))
if __name__=='__main__':main()
