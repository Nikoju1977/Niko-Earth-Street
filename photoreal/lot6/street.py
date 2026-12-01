#!/usr/bin/env python3
"""Bounded acquisition, perspective preparation, COLMAP orchestration, metric GLB export."""
import argparse, io, json, math, hashlib, subprocess, time, urllib.parse
from pathlib import Path
import numpy as np
import requests
from PIL import Image, ImageOps
import trimesh
Image.MAX_IMAGE_PIXELS=40_000_000
API='https://api.panoramax.xyz/api/search'
MAX_BYTES=25*1024*1024
OPEN={'cc0-1.0','cc-by-4.0','cc-by-sa-4.0','etalab-2.0','lo-2.0'}

def jsonwrite(p,v):
    p=Path(p); tmp=p.with_suffix(p.suffix+'.tmp'); tmp.write_text(json.dumps(v,indent=2,ensure_ascii=False),encoding='utf-8');tmp.replace(p)

def https(url):
    u=urllib.parse.urlparse(url)
    if u.scheme!='https' or not u.hostname or u.username or u.password:raise ValueError('URL HTTPS publique requise')
    return url

def candidates(feature,bbox):
    p=feature.get('properties') or {}; g=feature.get('geometry') or {}
    if g.get('type')!='Point':return None
    c=g.get('coordinates') or []
    if len(c)<2 or not (bbox[0]<=c[0]<=bbox[2] and bbox[1]<=c[1]<=bbox[3]):return None
    lic=str(p.get('license') or feature.get('license') or '').lower()
    if lic not in OPEN:return None # fail closed: resolve collection licenses manually before adding records
    assets=feature.get('assets') or {}; a=assets.get('hd') or assets.get('sd') or {}
    url=a.get('href'); fid=str(feature.get('id') or '')
    if not url or not fid:return None
    return {'id':fid,'url':https(url),'lon':c[0],'lat':c[1],'license':lic,'properties':p,'feature':feature}

def acquire(out,bbox,limit=60,download=False):
    if not (-180<=bbox[0]<bbox[2]<=180 and -85<=bbox[1]<bbox[3]<=85 and 1<=limit<=300):raise ValueError('Zone ou limite invalide')
    out.mkdir(parents=True,exist_ok=True); s=requests.Session();s.headers['User-Agent']='RAUS-Photoreal/6 (small research batch)'
    url=API;params={'bbox':','.join(map(str,bbox)),'limit':min(100,limit)};selected=[];seen=set();pages=set();scanned=0
    for _ in range(10):
        if url in pages and params is None:break
        pages.add(url);r=s.get(https(url),params=params,timeout=(10,45));r.raise_for_status();d=r.json();params=None
        for f in d.get('features',[]):
            scanned+=1
            try:c=candidates(f,bbox)
            except (TypeError,ValueError):continue
            if c and c['id'] not in seen:seen.add(c['id']);selected.append(c)
            if len(selected)>=limit:break
        if len(selected)>=limit:break
        nxt=next((x.get('href') for x in d.get('links',[]) if x.get('rel')=='next' and x.get('method','GET')=='GET'),None)
        if not nxt:break
        url=urllib.parse.urljoin(r.url,nxt);time.sleep(.5)
    report={'bbox':bbox,'scanned':scanned,'selected':selected,'downloaded':[],'errors':[]};jsonwrite(out/'inventory.json',report)
    if download:
        raw=out/'raw';raw.mkdir(exist_ok=True)
        for c in selected:
            name=hashlib.sha256(c['id'].encode()).hexdigest()[:24]+'.jpg'
            try:
                with s.get(c['url'],stream=True,timeout=(10,45)) as r:
                    r.raise_for_status();https(r.url);buf=bytearray()
                    for block in r.iter_content(65536):
                        buf.extend(block)
                        if len(buf)>MAX_BYTES:raise ValueError('Image trop lourde')
                with Image.open(io.BytesIO(buf)) as im:
                    if im.width*im.height>40_000_000:raise ValueError('Image trop grande')
                    ImageOps.exif_transpose(im).convert('RGB').save(raw/name,quality=95)
                report['downloaded'].append({'file':name,'id':c['id'],'license':c['license'],'lat':c['lat'],'lon':c['lon'],'properties':c['properties']})
            except (requests.RequestException,ValueError,OSError) as exc:report['errors'].append({'id':c['id'],'error':str(exc)})
            jsonwrite(out/'inventory.json',report);time.sleep(.5)
    return report

def perspective(img,yaw,size=1024,fov=90):
    """Equirectangular image, yaw in degrees from image centre, no assumed world heading."""
    from scipy.ndimage import map_coordinates
    if not 256<=size<=1600 or not 45<=fov<=110 or abs(img.width/img.height-2)>.03:raise ValueError('Panorama 2:1, taille ou FOV invalide')
    a=np.asarray(img.convert('RGB')); h,w=a.shape[:2]; t=(np.arange(size)+.5-size/2)/(size/2)*math.tan(math.radians(fov/2)); xx,yy=np.meshgrid(t,-t)
    rad=math.radians(yaw); X=xx*math.cos(rad)+math.sin(rad);Z=-xx*math.sin(rad)+math.cos(rad)
    u=(np.arctan2(X,Z)/(2*math.pi)+.5)*w-.5;v=(.5-np.arctan2(yy,np.hypot(X,Z))/math.pi)*h-.5
    # wrap x only; clamp latitude at poles
    padded=np.concatenate([a[:,-1:],a,a[:,:1]],axis=1);u=np.mod(u+.5,w)+.5
    return Image.fromarray(np.stack([map_coordinates(padded[:,:,i],[np.clip(v,0,h-1),u],order=1,mode='nearest') for i in range(3)],axis=-1).astype('uint8'))

def prepare(out,size=1024):
    inv=json.loads((out/'inventory.json').read_text()); images=out/'images';images.mkdir(exist_ok=True); records=[]
    if any(images.iterdir()):raise ValueError('images/ non vide; utiliser un dossier neuf')
    for r in inv['downloaded']:
        with Image.open(out/'raw'/Path(r['file']).name) as im:
            p=r['properties']; orientation=p.get('pers:interior_orientation') or {}; projection=str(orientation.get('projection_type') or p.get('proj:type') or '').lower();is_pano=projection in ('equirectangular','spherical') or p.get('panoramax:is_360') is True
            if is_pano:
                if abs(im.width/im.height-2)>.03:continue # no cropped sphere assumptions
                for yaw in (-135,-45,45,135):
                    name=Path(r['file']).stem+f'_yaw{yaw:+d}.jpg';perspective(im,yaw,size).save(images/name,quality=94);records.append({**r,'image':name,'yaw_relative':yaw,'fov':90,'width':size})
            elif projection not in ('equirectangular','spherical') and abs(im.width/im.height-2)>.03:
                name=Path(r['file']).name;im.convert('RGB').save(images/name,quality=95);records.append({**r,'image':name,'yaw_relative':None})
    jsonwrite(out/'views.json',records);return records

def run_colmap(out,gpu=False,dense=False,exe='colmap'):
    images=out/'images';sparse=out/'sparse';db=out/'database.db';workspace=out/'dense'
    views=json.loads((out/'views.json').read_text());ids={x['id'] for x in views}
    if len(ids)<8 or len({(round(x['lat'],5),round(x['lon'],5)) for x in views})<5:raise ValueError('Au moins 8 prises et 5 positions distinctes nécessaires (pas une garantie de reconstruction)')
    if db.exists() or sparse.exists():raise ValueError('Reconstruction déjà présente; utiliser un dossier neuf')
    sparse.mkdir(); log=out/'colmap.log'
    def run(command,*args):
        with log.open('a') as f:subprocess.run([exe,command,*map(str,args)],stdout=f,stderr=subprocess.STDOUT,check=True)
    def flag(command,modern,legacy):
        helptext=subprocess.run([exe,command,'-h'],capture_output=True,text=True,check=True).stdout
        if modern in helptext:return modern
        if legacy in helptext:return legacy
        raise ValueError(f'Option GPU non reconnue: {command}')
    exflag=flag('feature_extractor','--FeatureExtraction.use_gpu','--SiftExtraction.use_gpu');maflag=flag('exhaustive_matcher','--FeatureMatching.use_gpu','--SiftMatching.use_gpu')
    run('feature_extractor','--database_path',db,'--image_path',images,exflag,int(gpu))
    run('exhaustive_matcher','--database_path',db,maflag,int(gpu))
    run('mapper','--database_path',db,'--image_path',images,'--output_path',sparse)
    models=[p for p in sparse.iterdir() if (p/'images.bin').exists()]
    if not models:raise ValueError('Aucune reconstruction COLMAP')
    def count(p):
        with (p/'images.bin').open('rb') as f:return int.from_bytes(f.read(8),'little')
    model=max(models,key=count);n=count(model);minimum=max(8,math.ceil(len(views)*.5))
    if n<minimum:raise ValueError(f'Reconstruction insuffisante: {n}/{len(views)} images')
    result={'registered':n,'views':len(views),'model':str(model),'dense':False}
    if dense:
        if not gpu:raise ValueError('MVS dense: GPU compatible et build COLMAP MVS requis pour cette recette')
        run('image_undistorter','--image_path',images,'--input_path',model,'--output_path',workspace,'--output_type','COLMAP','--max_image_size',1600)
        run('patch_match_stereo','--workspace_path',workspace,'--workspace_format','COLMAP','--PatchMatchStereo.geom_consistency','true')
        run('stereo_fusion','--workspace_path',workspace,'--workspace_format','COLMAP','--input_type','geometric','--output_path',workspace/'fused.ply')
        run('poisson_mesher','--input_path',workspace/'fused.ply','--output_path',workspace/'mesh.ply');result['dense']=True
    jsonwrite(out/'reconstruction.json',result);return result

def fit_similarity(src,dst):
    src=np.asarray(src,float);dst=np.asarray(dst,float)
    if src.shape!=dst.shape or src.ndim!=2 or src.shape[1]!=3 or len(src)<4 or not np.isfinite(src).all() or not np.isfinite(dst).all():raise ValueError('4 points 3D minimum')
    a=src-src.mean(0);b=dst-dst.mean(0);sing=np.linalg.svd(a,compute_uv=False)
    if sing[1]<sing[0]*.05 or sing[0]<.001:raise ValueError('Points quasi colinéaires')
    u,s,v=np.linalg.svd(b.T@a/len(a));d=np.eye(3);d[-1,-1]=np.sign(np.linalg.det(u@v));R=u@d@v;scale=np.sum(s*np.diag(d))/np.mean(np.sum(a*a,axis=1));t=dst.mean(0)-scale*R@src.mean(0)
    if not np.isfinite(scale) or scale<=0:raise ValueError('Échelle invalide')
    return scale,R,t

def export_mesh(meshfile,control,out,max_error=1.):
    c=json.loads(Path(control).read_text());a=np.array(c['fit_src']);b=np.array(c['fit_dst']);h=np.array(c['check_src'],float);j=np.array(c['check_dst'],float)
    if h.shape!=j.shape or h.ndim!=2 or h.shape[1]!=3 or len(h)<3 or not np.isfinite(h).all() or not np.isfinite(j).all():raise ValueError('3 points de contrôle indépendants requis')
    if any(np.linalg.norm(hh-aa)<1e-6 for hh in h for aa in a) or len(np.unique(h,axis=0))!=len(h):raise ValueError('Contrôles non indépendants')
    scale,R,t=fit_similarity(a,b);error=np.linalg.norm(scale*h@R.T+t-j,axis=1);fit_error=np.linalg.norm(scale*a@R.T+t-b,axis=1)
    if max(error.max(),fit_error.max())>max_error:raise ValueError(f'Recalage refusé, erreur maximale {max(error.max(),fit_error.max()):.3f} m')
    lat=float(c['lat']);lon=float(c['lon']);datum=str(c['datum']).strip();source=str(c['source']).strip()
    if not (-85<lat<85 and -180<=lon<180 and datum and source):raise ValueError('Ancrage ou provenance invalide')
    mesh=trimesh.load(meshfile,force='scene',process=False)
    if not mesh.geometry or any(not isinstance(g,trimesh.Trimesh) or not len(g.faces) for g in mesh.geometry.values()):raise ValueError('Maillage triangulé requis')
    M=np.eye(4);M[:3,:3]=scale*R;M[:3,3]=t;mesh.apply_transform(M)
    if not np.isfinite(mesh.bounds).all() or np.max(np.abs(mesh.bounds[:,[0,2]]))>2000:raise ValueError('Emprise locale invalide')
    blob=mesh.export(file_type='glb');
    if len(blob)>40*1024*1024:raise ValueError('GLB trop lourd (40 MiB max)')
    out.mkdir(parents=True,exist_ok=True);name='street.glb';(out/name).write_bytes(blob)
    m={'version':1,'kind':'street-photogrammetry','model':name,'lat':lat,'lon':lon,'source':source,'datum':datum,'checkMaxM':float(error.max()),'fitMaxM':float(fit_error.max()),'checkCount':len(h),'triangles':sum(len(g.faces) for g in mesh.geometry.values()),'sha256':hashlib.sha256(blob).hexdigest(),'status':'calibrated-preview'};jsonwrite(out/'street.json',m);return m

def main():
    p=argparse.ArgumentParser();sub=p.add_subparsers(dest='cmd',required=True)
    a=sub.add_parser('acquire');a.add_argument('out',type=Path);a.add_argument('--bbox',nargs=4,type=float,default=[-1.43,47.54,-1.37,47.58]);a.add_argument('--limit',type=int,default=60);a.add_argument('--download',action='store_true')
    a=sub.add_parser('prepare');a.add_argument('out',type=Path);a.add_argument('--size',type=int,default=1024)
    a=sub.add_parser('reconstruct');a.add_argument('out',type=Path);a.add_argument('--gpu',action='store_true');a.add_argument('--dense',action='store_true');a.add_argument('--exe',default='colmap')
    a=sub.add_parser('export');a.add_argument('mesh',type=Path);a.add_argument('control',type=Path);a.add_argument('out',type=Path);a.add_argument('--max-error',type=float,default=1.)
    a=p.parse_args()
    if a.cmd=='acquire':r=acquire(a.out,a.bbox,a.limit,a.download);r={k:len(v) if isinstance(v,list) else v for k,v in r.items()}
    elif a.cmd=='prepare':r={'views':len(prepare(a.out,a.size))}
    elif a.cmd=='reconstruct':r=run_colmap(a.out,a.gpu,a.dense,a.exe)
    else:
        if not 0<a.max_error<=2:raise ValueError('Seuil maximal autorisé: 2 m')
        r=export_mesh(a.mesh,a.control,a.out,a.max_error)
    print(json.dumps(r,indent=2,ensure_ascii=False))
if __name__=='__main__':main()
