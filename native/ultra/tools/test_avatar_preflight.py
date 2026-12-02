import json
import struct
import tempfile
import unittest
from pathlib import Path
from avatar_preflight import manifest, check_accessor_bounds

def fixture(path, bad=None):
    # Minimal structural fixture only, not a renderable production character.
    buf = bytes(1024)
    data = {"asset":{"version":"2.0"},"buffers":[{"byteLength":len(buf)}],
            "bufferViews":[{"buffer":0,"byteLength":len(buf)}],
            "accessors":[{"bufferView":0,"componentType":5126,"count":3,"type":"VEC3"},
                         {"bufferView":0,"componentType":5123,"count":3,"type":"VEC4"},
                         {"bufferView":0,"componentType":5126,"count":3,"type":"VEC4"},
                         {"bufferView":0,"componentType":5126,"count":2,"type":"SCALAR"}],
            "nodes":[{"mesh":0,"skin":0}]+[{} for _ in range(15)],
            "skins":[{"joints":list(range(1,16))}],
            "meshes":[{"primitives":[{"attributes":{"POSITION":0,"JOINTS_0":1,"WEIGHTS_0":2}}]}],
            "animations":[{"name":name,"channels":[{"sampler":0,"target":{"node":1,"path":"rotation"}}],
                           "samplers":[{"input":3,"output":2}]} for name in ("idle","walk","run","jump","fall")]}
    if bad == "external":data["images"]=[{"uri":"https://example.invalid/a.png"}]
    if bad == "no_skin":data["nodes"][0].pop("skin")
    if bad == "no_clip":data["animations"].pop()
    if bad == "budget":data["accessors"][0]["count"]=100001
    if bad == "overflow":data["accessors"][0]["byteOffset"]=1000
    if bad == "misaligned":data["accessors"][0]["byteOffset"]=1
    if bad == "stride":data["bufferViews"][0]["byteStride"]=8
    if bad == "unused":data["accessors"].append({"bufferView":0,"componentType":5126,"count":2000,"type":"VEC3"})
    text=json.dumps(data).encode()
    text+=b" "*(-len(text)%4)
    raw=struct.pack("<I4s",len(text),b"JSON")+text+struct.pack("<I4s",len(buf),b"BIN\x00")+buf
    path.write_bytes(struct.pack("<4sII",b"glTF",2,12+len(raw))+raw)

class AvatarPreflight(unittest.TestCase):
    def test_structure(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"avatar.glb"
            fixture(p)
            m=manifest(p,"synthetic test","CC0-1.0","",True)
            self.assertEqual(m["triangles"],1)
            self.assertEqual(m["skinned_primitives"],1)
            self.assertTrue(m["synthetic"])
            self.assertEqual(len(m["sha256"]),64)
            for bad in ("external","no_skin","no_clip","budget"):
                fixture(p,bad)
                with self.assertRaises((ValueError,KeyError)):manifest(p,"fixture","CC0-1.0","")
            fixture(p)
            with self.assertRaises(ValueError):manifest(p,"fixture","CC-BY-4.0","")
            p.write_bytes(b"bad")
            with self.assertRaises(ValueError):manifest(p,"fixture","CC0-1.0","")

    def test_corrupted_accessors(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"avatar.glb"
            for bad in ("overflow", "misaligned", "stride", "unused"):
                with self.subTest(bad=bad):
                    fixture(p,bad)
                    with self.assertRaises(ValueError):manifest(p,"fixture","CC0-1.0","")

    def test_interleaved_valid_boundary(self):
        a={"componentType":5126,"type":"VEC3","count":3,"byteOffset":4}
        view={"byteOffset":0,"byteLength":48,"byteStride":16}
        check_accessor_bounds(a,view)
        with self.assertRaises(ValueError):check_accessor_bounds(a,{**view,"byteLength":47})
