import unittest
from street_furniture import mapped_furniture
class TestFurniture(unittest.TestCase):
    def test_nodes_boundary_and_estimates(self):
        class Identity:
            def transform(self,x,y):return x,y
        def node(i,x,y,kind,**tags):
            return dict(type="node",id=i,lon=x,lat=y,tags=dict(highway=kind,**tags))
        data={"elements":[node(1,-100,100,"street_lamp",height="8"),node(2,0,0,"traffic_signals"),node(3,100,0,"street_lamp"),node(1,-100,100,"street_lamp"),node(4,0,0,"stop")]}
        result=mapped_furniture(data,Identity(),100,10,[[5]*21 for _ in range(21)],5)
        self.assertEqual(result["mapped_count"],2)
        a,b=result["objects"]
        self.assertEqual((a["x"],a["y"],a["z"],a["height_m"]),(0,0,0,8))
        self.assertFalse(a["estimated_height"])
        self.assertTrue(b["estimated_height"])
