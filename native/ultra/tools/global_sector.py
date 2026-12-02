"""Build a bounded real-world GLB anywhere in Web Mercator coverage.
No API key. Public endpoints are best-effort; do not bulk download.
"""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError, URLError
import time
from datetime import datetime, timezone
from pyproj import CRS, Transformer
from PIL import Image
from dem_to_glb import convert
from vegetation import mapped_trees
from street_furniture import mapped_furniture
from traffic_routes import traffic_routes
from osm_extract import read_extract

TERRAIN="https://s3.amazonaws.com/elevation-tiles-prod/terrarium"
ATTR="https://github.com/tilezen/joerd/blob/master/docs/attribution.md"
OVERPASS="https://overpass-api.de/api/interpreter"
OVERPASS_ENDPOINTS=(OVERPASS,"https://overpass.private.coffee/api/interpreter")
ROADS={"motorway","trunk","primary","secondary","tertiary","unclassified","residential","living_street","service","track"}

def fetch(url,data=None,max_bytes=16_000_000):
    req=Request(url,data=data,headers={"User-Agent":"NIKO-Earth-Street/1.0 (https://github.com/Nikoju1977/Niko-Earth-Street)"})
    with urlopen(req,timeout=90) as r:
        raw=r.read(max_bytes+1)
    if len(raw)>max_bytes: raise ValueError("oversized response")
    return raw

def fetch_osm(query,cache,request=None):
    """Bounded read-only requests, never retry a rate-limited/forbidden request."""
    request=request or fetch
    key=hashlib.sha256(query.encode()).hexdigest()
    directory=cache/"osm"
    payload=directory/(key+".json")
    provenance=directory/(key+".source.json")
    def validate(raw):
        data=json.loads(raw)
        if not isinstance(data,dict) or not isinstance(data.get("elements"),list) or data.get("remark"):
            raise ValueError("incomplete Overpass response")
        return data
    if payload.exists() and provenance.exists() and time.time()-payload.stat().st_mtime<86400:
        raw=payload.read_bytes()
        source=json.loads(provenance.read_text())
        if source.get("endpoint") in OVERPASS_ENDPOINTS and source.get("sha256")==hashlib.sha256(raw).hexdigest():
            return raw,validate(raw),source["endpoint"],True
    errors=[]
    for endpoint in OVERPASS_ENDPOINTS:
        try:
            raw=request(endpoint+"?"+urlencode({"data":query}))
            data=validate(raw)
        except HTTPError as exc:
            if exc.code not in (500,502,503,504):raise
            errors.append(f"{endpoint}: HTTP {exc.code}")
            continue
        except (URLError,TimeoutError,ValueError) as exc:
            errors.append(f"{endpoint}: {exc}")
            continue
        directory.mkdir(parents=True,exist_ok=True)
        payload.write_bytes(raw)
        provenance.write_text(json.dumps({"endpoint":endpoint,"sha256":hashlib.sha256(raw).hexdigest()}))
        return raw,data,endpoint,False
    raise RuntimeError("No complete real OSM data: "+"; ".join(errors))

def projection(lat,lon):
    if not (math.isfinite(lat) and math.isfinite(lon) and abs(lat)<84.9 and -180<=lon<=180):
        raise ValueError("centre outside supported Mercator region")
    crs=f"+proj=aeqd +lat_0={lat:.9f} +lon_0={lon:.9f} +datum=WGS84 +units=m +no_defs +type=crs"
    return crs,Transformer.from_crs(4326,CRS.from_user_input(crs),always_xy=True),Transformer.from_crs(CRS.from_user_input(crs),4326,always_xy=True)

def pixel(lat,lon,zoom):
    if not abs(lat)<85.05112878: raise ValueError("sample outside Mercator")
    n=256*(2**zoom)
    x=((lon+180)/360*n)%n
    y=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)*n/2
    return int(x),min(n-1,max(0,int(y)))

class Elevation:
    def __init__(self,cache,zoom=14,offline=False):
        self.cache=cache; self.zoom=zoom; self.tiles={}; self.sources={}; self.offline=offline
    def sample(self,lat,lon):
        x,y=pixel(lat,lon,self.zoom); key=(x//256,y//256)
        if key not in self.tiles:
            if len(self.tiles)>=64: raise ValueError("tile request budget exceeded")
            url=f"{TERRAIN}/{self.zoom}/{key[0]}/{key[1]}.png"
            p=self.cache/f"{self.zoom}-{key[0]}-{key[1]}.png"
            if p.exists(): raw=p.read_bytes()
            elif self.offline:raise ValueError(f"offline elevation tile missing: {p.name}")
            else: raw=fetch(url,max_bytes=2_000_000)
            with Image.open(io.BytesIO(raw)) as im:
                if im.size!=(256,256): raise ValueError("invalid tile size")
                self.tiles[key]=im.convert("RGB")
            if not p.exists(): p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(raw)
            self.sources[url]=hashlib.sha256(raw).hexdigest()
        r,g,b=self.tiles[key].getpixel((x%256,y%256))
        return r*256+g+b/256-32768

def bbox_parts(inv,half):
    # Unwrap longitudes about the centre, then split at the antimeridian.
    center=inv.transform(0,0)[0]
    points=[inv.transform(x,y) for x in (-half,0,half) for y in (-half,0,half)]
    lons=[center+(p[0]-center+180)%360-180 for p in points]
    s,n=min(p[1] for p in points),max(p[1] for p in points)
    w,e=min(lons),max(lons)
    if w < -180: return [(s,w+360,n,180),(s,-180,n,e)]
    if e > 180: return [(s,w,n,180),(s,-180,n,e-360)]
    return [(s,w,n,e)]

def clip(a,b,half):
    dx,dy=b[0]-a[0],b[1]-a[1];lo,hi=0.,1.
    for p,q in [(-dx,a[0]+half),(dx,half-a[0]),(-dy,a[1]+half),(dy,half-a[1])]:
        if abs(p)<1e-10:
            if q<0:return None
        elif p<0: lo=max(lo,q/p)
        else: hi=min(hi,q/p)
        if lo>hi:return None
    return [[a[0]+t*dx,a[1]+t*dy] for t in (lo,hi)]

def map_features(data,fwd,half):
    if "remark" in data: raise ValueError("Overpass response contains warning/error")
    features=[]
    def emit(kind,c,t,node_ids=None):
        f=dict(type="Feature",geometry=dict(type=kind,coordinates=c),properties=t)
        if node_ids is not None:f["node_ids"]=node_ids
        features.append(f)
    for way in data["elements"]:
        tags=way.get("tags",{})
        pts=[list(fwd.transform(p["lon"],p["lat"])) for p in way.get("geometry",[])]
        if len(pts)<2:continue
        if tags.get("building") not in (None,"no") and pts[0]==pts[-1] and all(abs(x)<=half and abs(y)<=half for x,y in pts):
            emit("Polygon",[pts],tags)
        elif tags.get("highway") in ROADS:
            for i,(a,b) in enumerate(zip(pts,pts[1:])):
                seg=clip(a,b,half+16)
                if seg and math.dist(*seg)>.1:
                    ids=way.get("nodes",[])
                    emit("LineString",[a,b],tags,ids[i:i+2] if len(ids)==len(pts) else None)
    return dict(type="FeatureCollection",features=features)

def build(out,lat,lon,size=600,step=10,zoom=14,sampler=None,osm_data=None,offset=(0,0),cache=None,osm_extract=None,osm_provenance=None,offline=False,drive_side=None,spawn_center=False):
    if not (200<=size<=2000 and 5<=step<=50 and size%step==0 and 10<=zoom<=15):
        raise ValueError("size 200..2000m; step 5..50m dividing size; zoom 10..15")
    synthetic=sampler is not None
    if synthetic!=(osm_data is not None):raise ValueError("offline fixtures must provide both sources")
    if osm_extract is not None and (synthetic or not osm_provenance or not osm_provenance.strip()):raise ValueError("local extract needs declared provenance and no fixture")
    if offline and not synthetic and osm_extract is None:raise ValueError("offline mode requires a local OSM extract")
    out.mkdir(parents=True,exist_ok=True)
    crs,fwd,inv=projection(lat,lon)
    class Shift:
        def __init__(self, transformer, inverse):
            self.transformer=transformer; self.inverse=inverse
        def transform(self,x,y):
            if self.inverse:return self.transformer.transform(x+offset[0],y+offset[1])
            a,b=self.transformer.transform(x,y)
            return a-offset[0],b-offset[1]
    fwd,inv=Shift(fwd,False),Shift(inv,True)
    half=size/2; n=size//step+1
    elevation=Elevation(cache or out/"tile-cache",zoom,offline)
    sample=sampler or elevation.sample
    rows=[]
    for j in range(n):
        row=[]
        for i in range(n):
            lng,phi=inv.transform(-half+i*step,half-j*step)
            value=sample(phi,lng)
            if not math.isfinite(value):raise ValueError("nonfinite elevation")
            row.append(value)
        rows.append(row)
    dem=out/"terrain.asc"
    dem.write_text(f"ncols {n}\nnrows {n}\nxllcenter {-half}\nyllcenter {-half}\ncellsize {step}\nNODATA_value -99999\n"+"\n".join(" ".join(map(str,row)) for row in rows)+"\n")
    osm_endpoint="synthetic fixture"; osm_cached=False; extract_sha=None
    if osm_extract is not None:
        osm_data,extract_sha=read_extract(osm_extract)
        raw=json.dumps(osm_data,allow_nan=False).encode()
        osm_endpoint=osm_provenance
    elif osm_data is None:
        boxes=bbox_parts(inv,half+16)
        query="[out:json][timeout:35];("+"".join(f'way["highway"]({s},{w},{n},{e});way["building"]({s},{w},{n},{e});node["natural"="tree"]({s},{w},{n},{e});node["highway"="street_lamp"]({s},{w},{n},{e});node["highway"="traffic_signals"]({s},{w},{n},{e});' for s,w,n,e in boxes)+");out geom;"
        raw,osm_data,osm_endpoint,osm_cached=fetch_osm(query,cache or out/"tile-cache")
    else:raw=json.dumps(osm_data).encode()
    (out/"osm.json").write_bytes(raw)
    features=map_features(osm_data,fwd,half)
    fmap=out/"map.json";fmap.write_text(json.dumps(features))
    target=out/"survey.glb"
    meta=convert(dem,target,crs,"synthetic fixture" if synthetic else TERRAIN,"CC0" if synthetic else ATTR,synthetic,fmap,osm_endpoint,"CC0" if synthetic else "ODbL-1.0",road_spawn=not synthetic,spawn_center=spawn_center)
    vegetation=mapped_trees(osm_data,fwd,half,step,rows,meta["origin_elevation"])
    vegetation["synthetic"]=synthetic
    vegetation["license"]="CC0" if synthetic else "ODbL-1.0"
    (out/"vegetation.json").write_text(json.dumps(vegetation,allow_nan=False)+"\n")
    meta["vegetation"]={k:v for k,v in vegetation.items() if k!="trees"}
    meta["vegetation"]["sha256"]=hashlib.sha256((out/"vegetation.json").read_bytes()).hexdigest()
    furniture=mapped_furniture(osm_data,fwd,half,step,rows,meta["origin_elevation"])
    furniture.update(synthetic=synthetic,license="CC0" if synthetic else "ODbL-1.0")
    fp=out/"furniture.json";fp.write_text(json.dumps(furniture,allow_nan=False)+"\n")
    meta["furniture"]={k:v for k,v in furniture.items() if k!="objects"}
    meta["furniture"]["sha256"]=hashlib.sha256(fp.read_bytes()).hexdigest()
    traffic=traffic_routes(features,half,step,rows,meta["origin_elevation"],drive_side=drive_side)
    traffic.update(driving_side=drive_side,synthetic=synthetic,license="CC0" if synthetic else "ODbL-1.0")
    tp=out/"traffic.json";tp.write_text(json.dumps(traffic,allow_nan=False)+"\n")
    meta["traffic"]={"route_count":len(traffic["routes"]),"sha256":hashlib.sha256(tp.read_bytes()).hexdigest()}
    center_lon,center_lat=(lon,lat) if offset==(0,0) else inv.transform(0,0)
    meta.update(center_wgs84={"lat":center_lat,"lon":center_lon},frame_wgs84={"lat":lat,"lon":lon},frame_offset_m=list(offset),extent_m=[size,size],sample_grid_m=step,terrain_zoom=zoom,
                tile_sha256=elevation.sources,osm_endpoint=osm_endpoint,osm_cached=osm_cached,osm_extract_sha256=extract_sha,offline=offline,osm_raw_sha256=hashlib.sha256(raw).hexdigest(),
                generated_utc=datetime.now(timezone.utc).isoformat(),
                note="DEM sample spacing is not native source accuracy; geometry and estimates are not photographic; roads may be absent.")
    target.with_suffix(".source.json").write_text(json.dumps(meta,indent=2)+"\n")
    return meta

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("out",type=Path);p.add_argument("--lat",required=True,type=float);p.add_argument("--lon",required=True,type=float)
    p.add_argument("--size",type=int,default=600);p.add_argument("--step",type=int,default=10);p.add_argument("--zoom",type=int,default=14)
    p.add_argument("--osm-extract",type=Path);p.add_argument("--osm-source");p.add_argument("--cache",type=Path);p.add_argument("--offline",action="store_true")
    p.add_argument("--spawn-center",action="store_true",help="prefer a drivable segment near the map centre")
    p.add_argument("--drive-side",choices=("left","right"))
    a=p.parse_args();print(json.dumps(build(a.out,a.lat,a.lon,a.size,a.step,a.zoom,cache=a.cache,osm_extract=a.osm_extract,osm_provenance=a.osm_source,offline=a.offline,drive_side=a.drive_side,spawn_center=a.spawn_center),indent=2))
