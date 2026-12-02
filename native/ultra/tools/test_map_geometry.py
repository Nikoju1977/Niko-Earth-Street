import json
from pathlib import Path
import struct
import tempfile
import unittest
from dem_to_glb import convert
from test_dem_to_glb import fixture

def map_fixture(path):
    def feature(kind,coords,props):
        return dict(type="Feature",geometry=dict(type=kind,coordinates=coords),properties=props)
    data=dict(type="FeatureCollection",features=[
        feature("LineString",[[350101,6700190],[350101,6700020]],{"highway":"residential","width":6}),
        feature("Polygon",[[[350125,6700150],[350135,6700150],[350135,6700140],[350125,6700140],[350125,6700150]]],{"building":"yes","height":7}),
        feature("LineString",[[350010,6700190],[350010,6700020]],{"highway":"residential","bridge":"yes"})])
    path.write_text(json.dumps(data))

class TestMap(unittest.TestCase):
    def test_map_geometry(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);src=root/"fixture.asc";features=root/"map.json";out=root/"survey.glb"
            fixture(src);map_fixture(features)
            meta=convert(src,out,"EPSG:2154","fixture","CC0",True,features,"fixture","CC0")
            self.assertEqual(meta["map_features"]["roads"],1)
            self.assertEqual(meta["map_features"]["buildings"],1)
            self.assertEqual(meta["map_features"]["skipped"],1)
            self.assertEqual(meta["map_features"]["estimated_heights"],0)
            b=out.read_bytes();l=struct.unpack_from("<I",b,12)[0];g=json.loads(b[20:20+l])
            self.assertEqual([x["name"] for x in g["nodes"]],["Terrain","VehicleSpawn","Roads","BuildingWalls","BuildingRoofs"])
            self.assertEqual(g["buffers"][0]["byteLength"],len(b)-28-l)
            for mesh in g["meshes"]:
                p=mesh["primitives"][0]["attributes"]["POSITION"]
                self.assertIn("min",g["accessors"][p])
                self.assertIn("max",g["accessors"][p])
if __name__=="__main__":
    unittest.main()
