#!/usr/bin/env python3
"""NIKO photo-to-GLB CLI. Runs an existing local TripoSR installation."""
import argparse
import json
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile

MAX_BYTES = 16 * 1024 * 1024

def inspect_glb(path):
    path = Path(path)
    if not path.is_file() or not 28 <= path.stat().st_size <= MAX_BYTES:
        raise ValueError("GLB absent ou hors limite 16 Mio")
    data = path.read_bytes()
    magic, version, total, n, kind = struct.unpack_from("<5I", data)
    if (magic, version, total, kind) != (0x46546C67, 2, len(data), 0x4E4F534A) or n < 2 or n % 4 or n > 2*1024*1024 or n > len(data)-28:
        raise ValueError("En-tete GLB invalide")
    doc = json.loads(data[20:20+n])
    bin_size, bin_kind = struct.unpack_from("<2I", data, 20+n)
    if bin_kind != 0x004E4942 or bin_size % 4 or 28+n+bin_size != len(data):
        raise ValueError("Buffer GLB invalide")
    buffers = doc.get("buffers", [])
    if doc.get("asset", {}).get("version") != "2.0" or len(buffers) != 1 or not 0 <= bin_size-buffers[0].get("byteLength", -1) <= 3:
        raise ValueError("GLB autonome requis")
    if any("uri" in entry for entry in buffers + doc.get("images", [])):
        raise ValueError("Ressources externes interdites")
    if set(doc.get("extensionsUsed", [])) & {"KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_texture_basisu", "EXT_mesh_gpu_instancing"}:
        raise ValueError("Compression ou instanciation non prise en charge")
    accessors = doc.get("accessors", [])
    nodes = doc.get("nodes", [])
    if len(nodes)>300 or len(doc.get("images", []))>8 or len(accessors)>500 or len(doc.get("bufferViews", []))>500:
        raise ValueError("Modele trop complexe")
    counts = [a.get("count") for a in accessors]
    if any(type(c) is not int or not 1<=c<=300000 for c in counts) or sum(counts)>1600000:
        raise ValueError("Accesseurs trop denses")
    triangles = meshes = 0
    for node in nodes:
        if "mesh" not in node:
            continue
        for primitive in doc["meshes"][node["mesh"]]["primitives"]:
            index = primitive.get("indices", primitive.get("attributes", {}).get("POSITION"))
            if primitive.get("mode", 4) != 4 or type(index) is not int or not 0<=index<len(counts) or counts[index]%3:
                raise ValueError("Triangles invalides")
            triangles += counts[index]//3
            meshes += 1
    if not 1<=triangles<=100000 or meshes>150:
        raise ValueError("Maximum 100000 triangles / 150 maillages")
    return triangles

def build_command(python, engine, image, out, resolution, device):
    return [str(python), str(engine/"run.py"), str(image), "--output-dir", str(out),
            "--model-save-format", "glb", "--mc-resolution", str(resolution),
            "--chunk-size", "4096", "--device", device]

def generate(engine, image, target, python, device="cuda:0", resolution=96):
    engine, image, target = [Path(p).expanduser().resolve() for p in (engine,image,target)]
    if not (engine/"run.py").is_file():
        raise ValueError("Installation TripoSR introuvable")
    if not image.is_file() or image.suffix.lower() not in {".jpg",".jpeg",".png",".webp"} or image.stat().st_size>12*1024*1024:
        raise ValueError("Photo JPG/PNG/WebP de 12 Mio maximum requise")
    if target.suffix.lower() != ".glb" or target.exists():
        raise ValueError("Choisir un nouveau fichier .glb")
    if not 32<=resolution<=128 or device not in {"cpu","cuda:0"}:
        raise ValueError("Resolution ou appareil non pris en charge")
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="niko-tripo-") as tmp:
        out=Path(tmp)
        for res in dict.fromkeys((resolution, min(resolution,64),32)):
            attempt=out/str(res)
            subprocess.run(build_command(python,engine,image,attempt,res,device),cwd=engine,check=True,timeout=1800)
            model=attempt/"0"/"mesh.glb"
            try:
                triangles=inspect_glb(model)
            except ValueError as exc:
                print(f"Resolution {res}: {exc}",file=sys.stderr)
                continue
            with target.open("xb") as dest:
                with model.open("rb") as source:
                    shutil.copyfileobj(source,dest)
            return triangles
    raise ValueError("Aucune sortie GLB compatible : simplifier le modele dans Blender")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--triposr",required=True,type=Path)
    parser.add_argument("--image",required=True,type=Path)
    parser.add_argument("--output",required=True,type=Path)
    parser.add_argument("--python",default=sys.executable)
    parser.add_argument("--device",choices=["cpu","cuda:0"],default="cuda:0")
    parser.add_argument("--resolution",type=int,default=96)
    args=parser.parse_args()
    try:
        n=generate(args.triposr,args.image,args.output,args.python,args.device,args.resolution)
        print(f"GLB compatible : {n} triangles — {args.output}")
    except (OSError,ValueError,KeyError,IndexError,TypeError,subprocess.SubprocessError) as exc:
        parser.exit(1,f"Erreur : {exc}\n")

if __name__=="__main__":
    main()
