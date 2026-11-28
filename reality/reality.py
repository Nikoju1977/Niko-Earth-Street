"""Local-only sparse COLMAP reconstruction and measured room coordinate export."""
import argparse, csv, json, math, os, shutil, subprocess
from pathlib import Path

def run(args):
    subprocess.run([str(x) for x in args],check=True)
def help_text(exe,cmd):
    p=subprocess.run([exe,cmd,"-h"],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,check=False)
    return p.stdout
def option(h,*names):
    return next((n for n in names if n in h),None)
def reconstruct(images,work,exe):
    files=sorted(p for p in images.iterdir() if p.is_file() and p.suffix.lower() in {".jpg",".jpeg",".png"})
    if not 8<=len(files)<=36: raise ValueError("8 à 36 images JPG/PNG, même objectif, vues recouvrantes")
    if work.exists(): raise ValueError("Choisir un nouveau répertoire de travail")
    work.mkdir(parents=True)
    src=work/"images";src.mkdir()
    for i,p in enumerate(files): shutil.copyfile(p,src/("%03d"%i+p.suffix.lower()))
    db=work/"features.db";sparse=work/"sparse";sparse.mkdir()
    h=help_text(exe,"feature_extractor")
    gpu=option(h,"--FeatureExtraction.use_gpu","--SiftExtraction.use_gpu")
    if not gpu: raise ValueError("Version COLMAP incompatible : option CPU inconnue")
    args=[exe,"feature_extractor","--database_path",db,"--image_path",src,"--ImageReader.camera_model","SIMPLE_RADIAL","--ImageReader.single_camera","1",gpu,"0"]
    for names,val in [(("--FeatureExtraction.max_image_size","--SiftExtraction.max_image_size"),"1280"),(("--FeatureExtraction.num_threads","--SiftExtraction.num_threads"),"2"),(("--SiftExtraction.max_num_features",),"4096")]:
        n=option(h,*names)
        if n:args.extend([n,val])
    run(args)
    h=help_text(exe,"exhaustive_matcher");gpu=option(h,"--FeatureMatching.use_gpu","--SiftMatching.use_gpu")
    if not gpu:raise ValueError("Version COLMAP incompatible : matching CPU inconnu")
    args=[exe,"exhaustive_matcher","--database_path",db,gpu,"0"]
    n=option(h,"--FeatureMatching.num_threads","--SiftMatching.num_threads")
    if n:args.extend([n,"2"])
    run(args)
    h=help_text(exe,"mapper");args=[exe,"mapper","--database_path",db,"--image_path",src,"--output_path",sparse]
    n=option(h,"--Mapper.num_threads")
    if n:args.extend([n,"2"])
    run(args)
    candidates=[]
    for p in sorted(sparse.iterdir()):
        if not p.is_dir() or not (p/"points3D.bin").exists():continue
        txt=work/("txt_"+p.name);txt.mkdir()
        run([exe,"model_converter","--input_path",p,"--output_path",txt,"--output_type","TXT"])
        rows=read_points(txt/"points3D.txt")
        n_images=count_images(txt/"images.txt")
        candidates.append((n_images,len(rows),txt,rows))
    if not candidates:raise ValueError("Aucune reconstruction : recouvrement/texture insuffisants")
    n,_,txt,rows=max(candidates,key=lambda x:(x[0],x[1]))
    if n<max(6,math.ceil(len(files)*.6)) or len(rows)<50:raise ValueError(f"Qualité insuffisante : {n}/{len(files)} images, {len(rows)} points")
    with (work/"points.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.writer(f);w.writerow(["id","x","y","z","r","g","b","error","observations"])
        for pid,(xyz,rgb,err,obs) in rows.items():w.writerow([pid,*xyz,*rgb,err,obs])
    print(f"Modèle local : {txt} ; {n}/{len(files)} vues ; {len(rows)} points filtrés.")
    print("Ouvrir le modèle sparse dans COLMAP GUI, choisir 3 points repères au sol et mesurer AB.")
    print("points.csv contient les ID et coordonnées. A = origine, B = direction +X, C = direction +Z.")
    return txt
def count_images(path):
    # COLMAP TXT contains one metadata row then one observation row (may be empty).
    lines=[x for x in path.read_text(encoding="utf-8").splitlines() if not x.startswith("#")]
    return len(lines)//2
def read_points(path):
    out={}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):continue
        v=line.split()
        if len(v)<12 or (len(v)-8)%2:continue
        pid=int(v[0]);xyz=tuple(map(float,v[1:4]));rgb=tuple(map(int,v[4:7]));err=float(v[7]);obs=(len(v)-8)//2
        if all(map(math.isfinite,xyz)) and math.isfinite(err) and err<=3 and obs>=2:out[pid]=(xyz,rgb,err,obs)
    return out
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def norm(a):return math.sqrt(dot(a,a))
def unit(a):
    n=norm(a)
    if n<1e-8:raise ValueError("Repères confondus")
    return tuple(x/n for x in a)
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def align(rows,a,b,c,meters,width,depth,height,ax,az):
    if not all(map(math.isfinite,[meters,width,depth,height,ax,az])) or meters<=0 or not 2<=width<=30 or not 2<=depth<=30 or not 2.2<=height<=6:raise ValueError("Dimensions invalides")
    if len({a,b,c})!=3 or not all(i in rows for i in [a,b,c]):raise ValueError("Trois ID distincts dans points.csv requis")
    A,B,C=[rows[i][0] for i in [a,b,c]]
    x=unit(sub(B,A));v=sub(C,A);z0=tuple(t-dot(v,x)*u for t,u in zip(v,x))
    if norm(z0)<norm(v)*.15:raise ValueError("Repères presque colinéaires")
    z=unit(z0);y=unit(cross(z,x));scale=meters/norm(sub(B,A))
    # A and B on floor; C should lie in positive room-Z direction. +Y follows right-handed X/Y/Z.
    def transform(p):
        d=sub(p,A)
        return [round(dot(d,x)*scale+ax,3),round(dot(d,y)*scale,3),round(dot(d,z)*scale+az,3)]
    result=[]
    for xyz,rgb,err,obs in rows.values():
        p=transform(xyz)
        if abs(p[0])<=width/2+.5 and -.2<=p[1]<=height+.5 and abs(p[2])<=depth/2+.5:result.append(p)
    if len(result)<50:raise ValueError("Moins de 50 points dans la pièce : contrôler orientation, échelle et origine")
    stride=math.ceil(len(result)/1500)
    return {"source":"colmap-sparse-measured","unit":"m","width":width,"depth":depth,"height":height,"points":result[::stride]}
def main():
    p=argparse.ArgumentParser(description=__doc__);commands=p.add_subparsers(dest="action",required=True)
    a=commands.add_parser("reconstruct");a.add_argument("images",type=Path);a.add_argument("work",type=Path);a.add_argument("--colmap",default="colmap")
    a=commands.add_parser("export");a.add_argument("points",type=Path);a.add_argument("output",type=Path)
    for name in ["a","b","c"]:a.add_argument("--"+name,type=int,required=True)
    for name in ["meters","width","depth","height","ax","az"]:a.add_argument("--"+name,type=float,required=True)
    args=p.parse_args()
    if args.action=="reconstruct":reconstruct(args.images,args.work,args.colmap)
    else:
        data=align(read_points(args.points),args.a,args.b,args.c,args.meters,args.width,args.depth,args.height,args.ax,args.az)
        args.output.write_text(json.dumps(data,separators=(",",":")),encoding="utf-8")
        print(f"{len(data['points'])} points exportés ; vérification visuelle indispensable.")
if __name__=="__main__":main()
