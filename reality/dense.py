"""Optional GPU COLMAP dense pipeline and local metric mesh export (no uploads)."""
import argparse,json,math,shutil
from pathlib import Path
from reality import run,help_text,option,read_points,sub,dot,norm,unit,cross

def dense(images,model,workspace,exe):
    if workspace.exists():raise ValueError("Le dossier de sortie doit être nouveau")
    if not (model/"points3D.bin").exists():raise ValueError("Modèle COLMAP binaire sparse requis")
    run([exe,"image_undistorter","--image_path",images,"--input_path",model,"--output_path",workspace,"--output_type","COLMAP","--max_image_size","1024"])
    # Requires an accelerator supported by the installed COLMAP build. No CPU fallback claimed.
    run([exe,"patch_match_stereo","--workspace_path",workspace,"--workspace_format","COLMAP","--PatchMatchStereo.geom_consistency","true","--PatchMatchStereo.max_image_size","1024"])
    fused=workspace/"fused.ply"
    run([exe,"stereo_fusion","--workspace_path",workspace,"--workspace_format","COLMAP","--input_type","geometric","--output_path",fused])
    mesh=workspace/"meshed-poisson.ply"
    args=[exe,"poisson_mesher","--input_path",fused,"--output_path",mesh]
    h=help_text(exe,"poisson_mesher")
    if option(h,"--PoissonMeshing.depth"):args+=["--PoissonMeshing.depth","8"]
    run(args)
    if not mesh.exists() or mesh.stat().st_size==0:raise ValueError("Maillage absent")
    print("Maillage local:",mesh)

def basis(rows,a,b,c,meters,ax,az):
    if len({a,b,c})!=3 or not all(i in rows for i in [a,b,c]) or not all(map(math.isfinite,[meters,ax,az])) or meters<=0:raise ValueError("Repères invalides")
    A,B,C=[rows[i][0] for i in [a,b,c]]
    x=unit(sub(B,A));v=sub(C,A);z0=tuple(t-dot(v,x)*u for t,u in zip(v,x))
    if norm(z0)<norm(v)*.15:raise ValueError("Repères presque colinéaires")
    z=unit(z0);y=unit(cross(z,x));scale=meters/norm(sub(B,A))
    return A,x,y,z,scale,ax,az

def export_mesh(ply,rows,a,b,c,meters,width,depth,height,ax,az):
    import numpy as np
    import trimesh
    if not all(map(math.isfinite,[width,depth,height])) or not 2<=width<=30 or not 2<=depth<=30 or not 2.2<=height<=6:raise ValueError("Dimensions invalides")
    if ply.stat().st_size>150*1024*1024:raise ValueError("Fichier PLY >150 Mio : réduire le maillage hors ligne")
    A,x,y,z,scale,ax,az=basis(rows,a,b,c,meters,ax,az)
    m=trimesh.load(ply,force="mesh",process=False)
    if not isinstance(m,trimesh.Trimesh) or len(m.faces)==0:raise ValueError("PLY triangulé requis")
    pos=(np.asarray(m.vertices)-np.asarray(A))@np.asarray([x,y,z]).T*scale+np.asarray([ax,0,az])
    mask=np.isfinite(pos).all(axis=1)&(np.abs(pos[:,0])<=width/2+.5)&(pos[:,1]>=-.2)&(pos[:,1]<=height+.5)&(np.abs(pos[:,2])<=depth/2+.5)
    faces=np.asarray(m.faces);keep=mask[faces].all(axis=1);m.update_faces(keep);m.remove_unreferenced_vertices()
    if len(m.faces)<20:raise ValueError("Trop peu de surfaces dans les limites déclarées")
    # Keep colors during simplification only if source color transfer is supported; otherwise refuse large meshes.
    if len(m.vertices)>30000 or len(m.faces)>60000:raise ValueError("Réduire le PLY à 30 000 sommets et 60 000 triangles dans MeshLab avant export")
    pos=(np.asarray(m.vertices)-np.asarray(A))@np.asarray([x,y,z]).T*scale+np.asarray([ax,0,az])
    payload={"vertices":np.round(pos,3).tolist(),"faces":np.asarray(m.faces,dtype=int).tolist()}
    if m.visual.kind=="vertex":payload["colors"]=np.asarray(m.visual.vertex_colors,dtype=int)[:,:3].tolist()
    return {"source":"colmap-dense-measured","unit":"m","width":width,"depth":depth,"height":height,"mesh":payload}

def main():
    p=argparse.ArgumentParser(description=__doc__);subp=p.add_subparsers(dest="action",required=True)
    s=subp.add_parser("dense");s.add_argument("images",type=Path);s.add_argument("model",type=Path);s.add_argument("workspace",type=Path);s.add_argument("--colmap",default="colmap")
    s=subp.add_parser("export");s.add_argument("ply",type=Path);s.add_argument("points",type=Path);s.add_argument("output",type=Path)
    for k in ["a","b","c"]:s.add_argument("--"+k,type=int,required=True)
    for k in ["meters","width","depth","height","ax","az"]:s.add_argument("--"+k,type=float,required=True)
    a=p.parse_args()
    if a.action=="dense":dense(a.images,a.model,a.workspace,a.colmap)
    else:
        data=export_mesh(a.ply,read_points(a.points),a.a,a.b,a.c,a.meters,a.width,a.depth,a.height,a.ax,a.az)
        a.output.write_text(json.dumps(data,separators=(",",":"),allow_nan=False),encoding="utf-8")
        print(len(data["mesh"]["faces"]),"triangles dans le fichier local")
if __name__=="__main__":main()
