import unittest
from traffic_routes import traffic_routes
class TestTraffic(unittest.TestCase):
    def test_explicit_direction_and_access(self):
        def road(**tags):
            return {"geometry":{"type":"LineString","coordinates":[[-80,0],[80,0]]},"properties":dict({"highway":"residential","lanes":"1","oneway":"yes"},**tags)}
        def run(f):return traffic_routes({"features":[f]},100,10,[[5]*21 for _ in range(21)],5)["routes"]
        a=run(road(maxspeed="10"))
        self.assertEqual(len(a),1)
        self.assertAlmostEqual(a[0]["speed_mps"],10/3.6)
        self.assertLess(a[0]["points"][0][0],a[0]["points"][-1][0])
        b=run(road(oneway="-1"))
        self.assertGreater(b[0]["points"][0][0],b[0]["points"][-1][0])
        for tags in ({"oneway":"no"},{"lanes":"2"},{"bridge":"yes"},{"access":"private"},{"junction":"roundabout"}):
            self.assertEqual(run(road(**tags)),[])
