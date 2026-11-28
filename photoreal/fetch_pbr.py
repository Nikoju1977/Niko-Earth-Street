#!/usr/bin/env python3
"""Build-time acquisition of a small, curated CC0 PBR pack; no runtime API requests."""
import hashlib, json, pathlib, urllib.request, urllib.parse
ROOT = pathlib.Path(__file__).resolve().parents[1] / "frontend/public/pbr"
ASSETS = {"asphalt": "asphalt_02", "plaster": "plastered_wall"}
LIMIT = 5 * 1024 * 1024
def fetch(url, limit):
    req = urllib.request.Request(url, headers={"User-Agent":"StudioNiko-EarthStreet/1.0 (build-time texture acquisition)"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = resp.read(limit+1)
    if len(data)>limit: raise ValueError("File exceeds budget")
    return data
def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    records = []
    for label, asset in ASSETS.items():
        meta = json.loads(fetch("https://api.polyhaven.com/files/"+asset, LIMIT))
        staged = []
        for kind, prop in [("color","diff"),("normal","nor_gl"),("roughness","rough")]:
            item = meta[prop]["1k"]["jpg"]
            url = item["url"]
            parsed = urllib.parse.urlparse(url)
            if parsed.scheme!="https" or parsed.hostname!="dl.polyhaven.org": raise ValueError("Unexpected asset host")
            data = fetch(url, LIMIT)
            if not data.startswith(b"\xff\xd8") or not data.endswith(b"\xff\xd9"): raise ValueError("Not a JPEG")
            if item.get("md5") and hashlib.md5(data).hexdigest()!=item["md5"]: raise ValueError("Checksum mismatch")
            filename = label+"-"+kind+".jpg"
            staged.append((filename,data,{"file":filename,"source":url,"sha256":hashlib.sha256(data).hexdigest()}))
        for filename,data,record in staged:
            (ROOT/filename).write_bytes(data)
            records.append(record)
    (ROOT/"manifest.json").write_text(json.dumps({"license":"CC0","provider":"Poly Haven","files":records},indent=2))
if __name__=="__main__": main()
