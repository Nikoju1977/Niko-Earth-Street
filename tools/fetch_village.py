"""Download the pinned public cadastral building inventory, with bounded decompression."""
import gzip, json, pathlib, sys, urllib.request, hashlib
URL = "https://cadastre.data.gouv.fr/data/etalab-cadastre/2026-09-01/geojson/communes/44/44095/cadastre-44095-batiments.json.gz"
out = pathlib.Path(sys.argv[1])
with urllib.request.urlopen(URL, timeout=30) as r:
    raw = r.read(12*1024*1024+1)
if len(raw)>12*1024*1024: raise ValueError("archive too large")
import io
with gzip.GzipFile(fileobj=io.BytesIO(raw)) as z:
    body=z.read(32*1024*1024+1)
if len(body)>32*1024*1024: raise ValueError("dataset too large")
doc=json.loads(body)
if doc.get("type")!="FeatureCollection" or not 1<=len(doc.get("features",[]))<=20000: raise ValueError("unexpected dataset")
out.mkdir(parents=True,exist_ok=True)
(out/"meilleraye-buildings.json").write_text(json.dumps(doc,separators=(",",":")),encoding="utf-8")
meta={"source":URL,"millesime":"2026-09-01","commune":"44095","features":len(doc["features"]),"sha256_source":hashlib.sha256(raw).hexdigest(),"license":"Licence Ouverte"}
(out/"meilleraye-source.json").write_text(json.dumps(meta,indent=2),encoding="utf-8")
print(json.dumps(meta))
