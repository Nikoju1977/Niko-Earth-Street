import json
from pathlib import Path
import struct
import tempfile
import unittest
from dem_to_glb import convert

def fixture(path, nodata=False):
    n=101
    values=[" ".join(str(-9999 if nodata and i==0 and j==0 else 100+j*.01+i*.02) for i in range(n)) for j in range(n)]
    path.write_text("ncols 101\nnrows 101\nxllcorner 350000\nyllcorner 6700000\ncellsize 2\nNODATA_value -9999\n"+"\n".join(values)+"\n")

class TestTerrain(unittest.TestCase):
    def test_glb_and_origin(self):
        with tempfile.TemporaryDirectory() as d:
            src=Path(d)/"test.asc"; dst=Path(d)/"survey.glb"
            fixture(src)
            m=convert(src,dst,"EPSG:2154","synthetic fixture","CC0",True)
            data=dst.read_bytes()
            self.assertEqual(struct.unpack_from("<4sII",data),(b"glTF",2,len(data)))
            length,kind=struct.unpack_from("<I4s",data,12)
            self.assertEqual(kind,b"JSON")
            g=json.loads(data[20:20+length])
            self.assertEqual(g["accessors"][0]["count"],10201)
            self.assertEqual(g["accessors"][3]["count"],60000)
            self.assertEqual(m["origin_east"],350001)
            self.assertEqual(m["origin_north"],6700201)
            self.assertEqual(g["nodes"][1]["name"],"VehicleSpawn")
            self.assertTrue(json.loads(dst.with_suffix(".source.json").read_text())["synthetic"])
    def test_nodata_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            src=Path(d)/"bad.asc"; fixture(src,True)
            with self.assertRaises(ValueError):
                convert(src,Path(d)/"bad.glb","EPSG:2154","fixture","CC0",True)
if __name__=="__main__":
    unittest.main()
