from pathlib import Path
import tempfile
import unittest
from dem_to_glb import convert
from test_dem_to_glb import fixture as terrain_fixture
from scan_bundle import prepare

def fixture(out):
    with tempfile.TemporaryDirectory() as d:
        root=Path(d);dense=root/"dense.asc";coarse=root/"coarse.asc"
        terrain_fixture(dense)
        n=21
        coarse.write_text("ncols 21\nnrows 21\nxllcenter 350001\nyllcenter 6700001\ncellsize 10\nNODATA_value -9999\n"+"\n".join(" ".join(str(100+j*.05+i*.1) for i in range(n)) for j in range(n))+"\n")
        v,c=root/"v.glb",root/"c.glb"
        convert(dense,v,"EPSG:2154","fixture","CC0",True)
        convert(coarse,c,"EPSG:2154","fixture","CC0",True)
        return prepare(v,c,out,"synthetic mesh fixture","CC0",[100,2.4,50],True)

class ScanBundle(unittest.TestCase):
    def test_separate_proxy(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);m=fixture(root)
            self.assertEqual(m["kind"],"synthetic_fixture")
            self.assertEqual(m["visual"]["triangles"],20000)
            self.assertEqual(m["collision"]["triangles"],800)
            self.assertTrue((root/"scan.json").exists())
            with self.assertRaises(ValueError):
                prepare(root/"visual.glb",root/"visual.glb",root,"fixture","CC0",[0,0,0],True)
    def test_invalid_file(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);m=fixture(root)
            (root/"bad.glb").write_bytes(b"not a model")
            with self.assertRaises(ValueError):
                prepare(root/"bad.glb",root/"collision.glb",root,"fixture","CC0",[0,0,0],True)
