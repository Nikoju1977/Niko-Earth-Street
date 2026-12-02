"""Offline preflight for a local, rights-cleared humanoid GLB (no photo upload).
Structural checks are not a substitute for Godot import or visual QA.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct

CLIPS = {"idle", "walk", "run", "jump", "fall"}
MAX_BYTES = 48 * 1024 * 1024
MAX_VERTICES = 100_000
MAX_TRIANGLES = 120_000
ALLOWED_LICENSES = {"CC0-1.0", "CC-BY-4.0", "original-authorized"}

def check_accessor_bounds(a, view):
    """Validate byte layout of supported, non-sparse glTF accessors."""
    sizes = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
    counts = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
    size = sizes.get(a.get("componentType"))
    components = counts.get(a.get("type"))
    if size is None or components is None:
        raise ValueError("unsupported accessor layout")
    element = size * components
    offset = a.get("byteOffset", 0)
    stride = view.get("byteStride", element)
    if type(offset) is not int or offset < 0 or offset % size or (view.get("byteOffset", 0) + offset) % size:
        raise ValueError("invalid accessor offset")
    if type(stride) is not int or stride < element or stride % size:
        raise ValueError("invalid accessor stride")
    if "byteStride" in view and (stride < 4 or stride > 252 or stride % 4):
        raise ValueError("invalid interleaved byte stride")
    if offset + (a["count"] - 1) * stride + element > view["byteLength"]:
        raise ValueError("accessor exceeds buffer view")


def inspect(path):
    if path.stat().st_size > MAX_BYTES:
        raise ValueError("GLB exceeds 48 MiB")
    raw = path.read_bytes()
    if len(raw) < 28 or struct.unpack_from("<4sII", raw) != (b"glTF", 2, len(raw)):
        raise ValueError("invalid GLB header")
    n, kind = struct.unpack_from("<I4s", raw, 12)
    if kind != b"JSON" or n % 4 or 20+n+8 > len(raw):
        raise ValueError("invalid JSON chunk")
    data = json.loads(raw[20:20+n], parse_constant=lambda x: (_ for _ in ()).throw(ValueError("nonfinite JSON")))
    bn, bk = struct.unpack_from("<I4s", raw, 20+n)
    if bk != b"BIN\x00" or bn % 4 or 28+n+bn != len(raw):
        raise ValueError("invalid BIN chunk")
    buffers = data.get("buffers", [])
    if len(buffers) != 1 or "uri" in buffers[0] or not 0 < buffers[0]["byteLength"] <= bn:
        raise ValueError("one embedded buffer required")
    if data.get("extensionsRequired"):
        raise ValueError("normalize required extensions before import")
    views = data.get("bufferViews", [])
    for view in views:
        if view.get("buffer") != 0 or view.get("byteOffset", 0) < 0 or view["byteLength"] <= 0 or view.get("byteOffset", 0)+view["byteLength"] > buffers[0]["byteLength"]:
            raise ValueError("invalid buffer view")
    for image in data.get("images", []):
        if "uri" in image or image.get("mimeType") not in {"image/png", "image/jpeg"} or not 0 <= image.get("bufferView",-1) < len(views):
            raise ValueError("embedded PNG/JPEG images only")
    acc = data.get("accessors", [])
    nodes = data.get("nodes", [])
    skins = data.get("skins", [])
    meshes = data.get("meshes", [])
    if not 1 <= len(skins) <= 8 or not nodes or not meshes:
        raise ValueError("missing humanoid skin or meshes")
    for skin in skins:
        joints = skin.get("joints", [])
        if not 15 <= len(joints) <= 256 or len(set(joints)) != len(joints) or any(not 0 <= j < len(nodes) for j in joints):
            raise ValueError("invalid skeleton joint budget")
    def accessor(index):
        if type(index) is not int or not 0 <= index < len(acc):
            raise ValueError("invalid accessor index")
        a = acc[index]
        if "sparse" in a or not 0 <= a.get("bufferView",-1) < len(views) or type(a.get("count")) is not int or a["count"] <= 0:
            raise ValueError("unsupported accessor")
        check_accessor_bounds(a, views[a["bufferView"]])
        return a
    # Also validate unused accessors before Godot parses the asset.
    for index in range(len(acc)):
        accessor(index)
    vertices = triangles = skinned = 0
    for node in nodes:
        if "mesh" not in node:
            continue
        mi = node["mesh"]
        if not 0 <= mi < len(meshes):
            raise ValueError("invalid mesh")
        for prim in meshes[mi]["primitives"]:
            attrs = prim["attributes"]
            pos = accessor(attrs["POSITION"])
            count = pos["count"]
            if prim.get("mode",4) != 4 or pos["componentType"] != 5126 or pos["type"] != "VEC3":
                raise ValueError("float triangle meshes only")
            if "skin" in node:
                if not 0 <= node["skin"] < len(skins):
                    raise ValueError("invalid skin")
                joints, weights = accessor(attrs["JOINTS_0"]), accessor(attrs["WEIGHTS_0"])
                if joints["type"] != "VEC4" or weights["type"] != "VEC4" or joints["count"] != count or weights["count"] != count:
                    raise ValueError("invalid skin attributes")
                skinned += 1
            index_count = accessor(prim["indices"])["count"] if "indices" in prim else count
            if index_count % 3:
                raise ValueError("triangle index count")
            vertices += count
            triangles += index_count//3
    if not skinned or not 0 < vertices <= MAX_VERTICES or not 0 < triangles <= MAX_TRIANGLES:
        raise ValueError("missing skinned geometry or mesh budget exceeded")
    animations = data.get("animations", [])
    names = [a.get("name") for a in animations]
    if not CLIPS.issubset(names) or len(set(names)) != len(names):
        raise ValueError("five distinct named clips required")
    for anim in animations:
        if anim.get("name") not in CLIPS:
            continue
        if not anim.get("channels") or not anim.get("samplers"):
            raise ValueError("empty animation")
        for ch in anim["channels"]:
            if not 0 <= ch["sampler"] < len(anim["samplers"]) or not 0 <= ch["target"].get("node",-1) < len(nodes):
                raise ValueError("invalid animation target")
        for sampler in anim["samplers"]:
            accessor(sampler["input"])
            accessor(sampler["output"])
    return dict(sha256=hashlib.sha256(raw).hexdigest(), bytes=len(raw), vertices=vertices, triangles=triangles, skinned_primitives=skinned, clips=sorted(CLIPS))

def manifest(path, source, license_id, attribution, synthetic=False):
    if not source.strip() or license_id not in ALLOWED_LICENSES or (license_id == "CC-BY-4.0" and not attribution.strip()):
        raise ValueError("declare compatible source, license and attribution")
    result = inspect(path)
    result.update(version=1, source=source, license=license_id, attribution=attribution, synthetic=bool(synthetic),
                  note="Structural preflight only. Height, in-place motion, likeness, rig quality and runtime performance require separate review.")
    return result

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("glb", type=Path)
    p.add_argument("--source", required=True)
    p.add_argument("--license", choices=sorted(ALLOWED_LICENSES), required=True)
    p.add_argument("--attribution", default="")
    args = p.parse_args()
    result = manifest(args.glb, args.source, args.license, args.attribution)
    target = args.glb.with_suffix(".source.json")
    target.write_text(json.dumps(result, indent=2)+"\n")
    print(json.dumps(result))
