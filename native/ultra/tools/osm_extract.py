"""Read a bounded, reference-complete OSM XML extract, without network.
Crop a regional PBF with osmium extract before using this module.
"""
import hashlib
import math
import xml.etree.ElementTree as ET
from street_furniture import kind

MAX_BYTES=32*1024*1024
MAX_OBJECTS=200000
def read_extract(path):
    if path.stat().st_size>MAX_BYTES:raise ValueError("OSM extract exceeds 32 MiB; crop locally first")
    raw=path.read_bytes()
    if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper():raise ValueError("XML declarations not supported")
    root=ET.fromstring(raw)
    if root.tag!="osm" or root.get("version")!="0.6":raise ValueError("OSM XML 0.6 required")
    if len(root)>MAX_OBJECTS:raise ValueError("OSM object limit")
    nodes={};elements=[];ways=set()
    for obj in root:
        if obj.tag!="node":continue
        identifier=int(obj.attrib["id"])
        lat,lon=float(obj.attrib["lat"]),float(obj.attrib["lon"])
        if identifier in nodes or not (math.isfinite(lat) and math.isfinite(lon) and -90<=lat<=90 and -180<=lon<=180):raise ValueError("duplicate or invalid OSM node")
        nodes[identifier]={"lat":lat,"lon":lon}
        tags={t.attrib["k"]:t.attrib["v"] for t in obj.findall("tag")}
        if tags.get("natural")=="tree" or kind(tags):elements.append(dict(type="node",id=identifier,tags=tags,lat=lat,lon=lon))
    for obj in root:
        if obj.tag!="way":continue
        identifier=int(obj.attrib["id"])
        if identifier in ways:raise ValueError("duplicate OSM way")
        ways.add(identifier)
        tags={t.attrib["k"]:t.attrib["v"] for t in obj.findall("tag")}
        if not (tags.get("highway") or tags.get("building")):continue
        refs=[int(n.attrib["ref"]) for n in obj.findall("nd")]
        if len(refs)<2 or len(refs)>10000:raise ValueError("unsupported way size")
        if any(ref not in nodes for ref in refs):raise ValueError("incomplete OSM way: use osmium complete_ways")
        elements.append(dict(type="way",id=identifier,tags=tags,nodes=refs,geometry=[nodes[r] for r in refs]))
    return {"elements":elements},hashlib.sha256(raw).hexdigest()
