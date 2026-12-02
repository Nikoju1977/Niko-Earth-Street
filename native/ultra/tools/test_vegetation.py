from pathlib import Path
import tempfile
import unittest
from global_sector import projection
from world_pack import make_pack
from vegetation import mapped_trees
import json

def fixture_data(lat,lon):
    _,_,inv=projection(lat,lon)
    def node(i,x,y,tags):
        lng,phi=inv.transform(x,y)
        return dict(type="node",id=i,lon=lng,lat=phi,tags=dict(natural="tree",**tags))
    return dict(elements=[
        node(1,35,-65,{"leaf_type":"needleleaved","height":"12"}),
        node(2,45,-145,{"leaf_type":"broadleaved"}),
        node(3,3500,3500,{})])

def fixture(out):
    return make_pack(out,35.68,139.76,200,10,sampler=lambda lat,lon:100.,osm_data=fixture_data(35.68,139.76))

class TestVegetation(unittest.TestCase):
    def test_positions_and_estimates(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);fixture(root)
            a=json.loads((root/"s_0_0/vegetation.json").read_text())
            b=json.loads((root/"s_0_1/vegetation.json").read_text())
            self.assertEqual(len(a["trees"]),1)
            self.assertEqual(len(b["trees"]),1)
            self.assertAlmostEqual(a["trees"][0]["x"],135)
            self.assertAlmostEqual(a["trees"][0]["z"],165)
            self.assertAlmostEqual(a["trees"][0]["y"],0)
            self.assertFalse(a["trees"][0]["estimated_height"])
            self.assertTrue(b["trees"][0]["estimated_height"])
            self.assertTrue(a["synthetic"])
    def test_boundary_dedup(self):
        class Identity:
            def transform(self,x,y):return x,y
        nodes=[dict(type="node",id=1,lon=-100,lat=100,tags={"natural":"tree"}),
               dict(type="node",id=2,lon=100,lat=0,tags={"natural":"tree"})]
        data=mapped_trees({"elements":nodes},Identity(),100,10,[[0]*21 for _ in range(21)],0)
        self.assertEqual([x["osm_id"] for x in data["trees"]],[1])
