"""Convert a local metric ESRI ASCII elevation grid to a georeferenced GLB.
No network, no dependencies. Does not infer roads, buildings or missing samples.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
from map_geometry import build_features, mesh_data

def read_grid(path):
    with path.open(encoding="utf-8") as f:
        header = {}
        for _ in range(6):
            key, value = f.readline().split()
            header[key.lower()] = float(value)
        nx, ny = int(header["ncols"]), int(header["nrows"])
        step = header["cellsize"]
        if not (2 <= nx <= 512 and 2 <= ny <= 512 and math.isfinite(step) and step > 0):
            raise ValueError("grid must be 2..512 cells each axis with positive metric spacing")
        if "xllcorner" in header and "yllcorner" in header:
            east, north = header["xllcorner"]+step/2, header["yllcorner"]+(ny-.5)*step
        elif "xllcenter" in header and "yllcenter" in header:
            east, north = header["xllcenter"], header["yllcenter"]+(ny-1)*step
        else:
            raise ValueError("invalid origin")
        rows = [list(map(float, f.readline().split())) for _ in range(ny)]
        if f.read().strip() or any(len(row)!=nx for row in rows):
            raise ValueError("grid dimensions mismatch")
        if not all(math.isfinite(v) and v != header["nodata_value"] for row in rows for v in row):
            raise ValueError("NoData/nonfinite samples: crop or fill explicitly upstream")
        if not all(map(math.isfinite,(east,north))):
            raise ValueError("invalid coordinates")
        return nx,ny,step,east,north,rows

def convert(source, output, crs, provenance, license_id, synthetic=False, features=None, feature_source=None, feature_license=None,road_spawn=False,spawn_center=False):
    if crs != "EPSG:2154" and not (crs.startswith("+proj=aeqd ") and "+units=m" in crs and "+datum=WGS84" in crs):
        raise ValueError("requires metric Lambert-93 or local WGS84 azimuthal equidistant CRS")
    if not provenance.strip() or not license_id.strip():
        raise ValueError("provenance and license required")
    nx,ny,d,east,north,rows=read_grid(source)
    base=min(map(min,rows))
    vertices=[]; normals=[]; uv=[]; indices=[]
    for j in range(ny):
        for i in range(nx):
            vertices.append((i*d,rows[j][i]-base,j*d))
            il,ir=max(0,i-1),min(nx-1,i+1)
            jt,jb=max(0,j-1),min(ny-1,j+1)
            dx=(rows[j][ir]-rows[j][il])/((ir-il)*d)
            dz=(rows[jb][i]-rows[jt][i])/((jb-jt)*d)
            norm=math.sqrt(dx*dx+1+dz*dz)
            normals.append((-dx/norm,1/norm,-dz/norm))
            uv.append((i/(nx-1),j/(ny-1)))
            if i<nx-1 and j<ny-1:
                a=j*nx+i; b=a+1; c=a+nx; e=c+1
                indices.extend((a,c,b,b,c,e))
    blob=bytearray(); views=[]; accessors=[]
    def add(data,fmt,typ,component,target):
        offset=len(blob)
        for v in data:
            blob.extend(struct.pack("<"+fmt,*(v if isinstance(v,tuple) else (v,))))
        length=len(blob)-offset
        while len(blob)%4: blob.append(0)
        views.append(dict(buffer=0,byteOffset=offset,byteLength=length,target=target))
        a=dict(bufferView=len(views)-1,componentType=component,count=len(data),type=typ)
        if typ=="VEC3" and target==34962 and (len(accessors)==0 or len(accessors)%4==0):
            a.update(min=[min(v[k] for v in data) for k in range(3)],max=[max(v[k] for v in data) for k in range(3)])
        accessors.append(a)
        return len(accessors)-1
    pos=add(vertices,"fff","VEC3",5126,34962)
    nor=add(normals,"fff","VEC3",5126,34962)
    tex=add(uv,"ff","VEC2",5126,34962)
    idx=add(indices,"I","SCALAR",5125,34963)
    i,j=nx//2,ny//4
    meta=dict(crs=crs,origin_east=east,origin_north=north,origin_elevation=base,
              cellsize_m=d,columns=nx,rows=ny,axis="x east, y up, z south",
              source=provenance,license=license_id,synthetic=synthetic,
              input_sha256=hashlib.sha256(source.read_bytes()).hexdigest())
    gltf=dict(asset=dict(version="2.0",generator="NIKO Ultra DEM"),scene=0,
              scenes=[dict(nodes=[0,1])],nodes=[dict(name="Terrain",mesh=0),
              dict(name="VehicleSpawn",translation=[i*d,rows[j][i]-base+0.9,j*d])],
              meshes=[dict(primitives=[dict(attributes=dict(POSITION=pos,NORMAL=nor,TEXCOORD_0=tex),indices=idx,material=0)])],
              materials=[dict(pbrMetallicRoughness=dict(baseColorFactor=[.19,.25,.13,1],metallicFactor=0,roughnessFactor=.94))],
              buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=accessors,extras=meta)
    if features is not None:
        if not feature_source or not feature_license:
            raise ValueError("feature source and license required")
        data=json.loads(features.read_text(encoding="utf-8"))
        groups,counts=build_features(data,nx,ny,d,east,north,rows,base,spawn_center=spawn_center)
        meta["map_features"]=dict(counts,source=feature_source,license=feature_license,
                                  input_sha256=hashlib.sha256(features.read_bytes()).hexdigest())
        if road_spawn and counts.get("road_spawn") is not None:
            candidate=counts["road_spawn"]
            yaw=candidate["yaw"]
            gltf["nodes"][1]["translation"]=candidate["position"]
            gltf["nodes"][1]["rotation"]=[0,math.sin(yaw/2),0,math.cos(yaw/2)]
            meta["spawn_kind"]="mapped_road"
            meta["spawn_preference"]="center" if spawn_center else "longest_segment"
        else:meta["spawn_kind"]="terrain_default"
        colors={"Sidewalks":[.42,.41,.38,1],"Kerbs":[.5,.49,.46,1],"RoadConcrete":[.38,.36,.33,1],"RoadPaving":[.30,.26,.23,1],"RoadGravel":[.39,.34,.27,1],"RoadEarth":[.28,.19,.12,1],"RoadMarkings":[.82,.82,.78,1],"Roads":[.075,.078,.082,1],"BuildingWalls":[.57,.51,.43,1],"BuildingRoofs":[.24,.15,.12,1],"FacadeFrames":[.72,.69,.62,1],"FacadeGlazing":[.065,.13,.19,1],"FacadeDoors":[.16,.09,.055,1]}
        for name,tris in groups.items():
            pos_data,nor_data,uv_data=mesh_data(tris)
            if not pos_data: continue
            p=add(pos_data,"fff","VEC3",5126,34962)
            n=add(nor_data,"fff","VEC3",5126,34962)
            t=add(uv_data,"ff","VEC2",5126,34962)
            k=add(list(range(len(pos_data))),"I","SCALAR",5125,34963)
            mat=len(gltf["materials"])
            gltf["materials"].append(dict(doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=colors[name],metallicFactor=.15 if name=="FacadeGlazing" else 0,roughnessFactor=.18 if name=="FacadeGlazing" else .9)))
            mesh=len(gltf["meshes"])
            gltf["meshes"].append(dict(primitives=[dict(attributes=dict(POSITION=p,NORMAL=n,TEXCOORD_0=t),indices=k,material=mat)]))
            gltf["scenes"][0]["nodes"].append(len(gltf["nodes"]))
            gltf["nodes"].append(dict(name=name,mesh=mesh))
        gltf["buffers"][0]["byteLength"]=len(blob)
    raw=json.dumps(gltf,separators=(",",":"),allow_nan=False).encode()
    raw+=b" "*((-len(raw))%4)
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_bytes(struct.pack("<4sII",b"glTF",2,12+8+len(raw)+8+len(blob))+
        struct.pack("<I4s",len(raw),b"JSON")+raw+struct.pack("<I4s",len(blob),b"BIN\0")+blob)
    output.with_suffix(".source.json").write_text(json.dumps(meta,indent=2)+"\n")
    return meta

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("source",type=Path); p.add_argument("output",type=Path)
    p.add_argument("--crs",required=True); p.add_argument("--source-url",required=True)
    p.add_argument("--license",required=True); p.add_argument("--synthetic",action="store_true")
    p.add_argument("--features",type=Path); p.add_argument("--feature-source"); p.add_argument("--feature-license")
    args=p.parse_args()
    print(json.dumps(convert(args.source,args.output,args.crs,args.source_url,args.license,args.synthetic,args.features,args.feature_source,args.feature_license)))
if __name__=="__main__":
    main()
