#!/usr/bin/env python3
"""Bundle an explicitly versioned CC0 animated reference character."""
import hashlib, json, pathlib, struct, urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[1]/"frontend/public/avatars"
URL="https://tevy.dev/models/casual-walker/v1/lod0.glb"
MAX=16*1024*1024
def main():
    req=urllib.request.Request(URL,headers={"User-Agent":"StudioNiko-EarthStreet/1.0"})
    with urllib.request.urlopen(req,timeout=40) as response:
        data=response.read(MAX+1)
    if len(data)<20 or len(data)>MAX: raise ValueError("GLB size")
    magic,version,length,n,kind=struct.unpack_from("<5I",data)
    if (magic,version,length,kind)!=(0x46546c67,2,len(data),0x4e4f534a) or n>2*1024*1024 or 20+n>len(data): raise ValueError("GLB header")
    doc=json.loads(data[20:20+n])
    if not doc.get("skins") or not doc.get("animations"): raise ValueError("Rig and animations required")
    if any("uri" in entry for key in ("buffers","images") for entry in doc.get(key,[])): raise ValueError("External resource")
    ROOT.mkdir(parents=True,exist_ok=True)
    (ROOT/"casual-walker.glb").write_bytes(data)
    (ROOT/"manifest.json").write_text(json.dumps({"name":"Casual Walker","version":"v1","license":"CC0-1.0","source":URL,"sha256":hashlib.sha256(data).hexdigest()},indent=2))
if __name__=="__main__":main()
