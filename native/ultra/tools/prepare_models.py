"""Versioned CC0 model acquisition, bounded and validated before Godot import."""
import hashlib
import json
from pathlib import Path
import struct
from urllib.request import Request,urlopen

ROOT=Path(__file__).resolve().parents[1]/"assets/models"
ASSETS={"muscle-car":(0,60000,{"wheel_FL","wheel_FR","wheel_RL","wheel_RR"}),
        "plane-tree":(2,6000,set()),"scots-pine":(2,3000,set())}
LIMIT=10*1024*1024

def inspect(raw,limit,required):
    magic,version,length=struct.unpack_from("<4sII",raw)
    if (magic,version,length)!=(b"glTF",2,len(raw)):raise ValueError("invalid GLB header")
    size,kind=struct.unpack_from("<I4s",raw,12)
    if kind!=b"JSON" or size>len(raw)-20:raise ValueError("missing JSON chunk")
    g=json.loads(raw[20:20+size])
    for item in g.get("images",[])+g.get("buffers",[]):
        if "uri" in item:raise ValueError("external dependency in model")
    nodes={n.get("name") for n in g["nodes"]}
    if not required<=nodes:raise ValueError("missing wheel nodes")
    count=0
    for m in g["meshes"]:
        for p in m["primitives"]:
            if p.get("mode",4)!=4:raise ValueError("nontriangular mesh")
            idx=p.get("indices",p["attributes"]["POSITION"])
            count+=g["accessors"][idx]["count"]//3
    if not 0<count<=limit:raise ValueError(f"triangle budget exceeded: {count}")
    return count, g.get("extensionsRequired",[])

def main():
    ROOT.mkdir(parents=True,exist_ok=True)
    records=[]
    for slug,(lod,budget,required) in ASSETS.items():
        url=f"https://tevy.dev/models/{slug}/v1/lod{lod}.glb"
        req=Request(url,headers={"User-Agent":"StudioNiko-EarthStreet/1.0"})
        with urlopen(req,timeout=60) as r:
            raw=r.read(LIMIT+1)
        if len(raw)>LIMIT:raise ValueError("file too large")
        tris,extensions=inspect(raw,budget,required)
        path=ROOT/f"{slug}.glb";path.write_bytes(raw)
        records.append(dict(file=path.name,url=url,source=f"https://tevy.dev/models/{slug}",license="CC0-1.0",lod=lod,sha256=hashlib.sha256(raw).hexdigest(),triangles=tris,extensions=extensions))
        print("ULTRA_ASSET",slug,tris,extensions)
    (ROOT/"manifest.json").write_text(json.dumps(records,indent=2)+"\n")
if __name__=="__main__":main()
