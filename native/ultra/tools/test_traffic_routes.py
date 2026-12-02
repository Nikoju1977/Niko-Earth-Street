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

    def test_two_way_explicit_driving_side(self):
        road={"geometry":{"type":"LineString","coordinates":[[-80,0],[80,0]]},"properties":{"highway":"residential","lanes":"2","oneway":"no","width":"6"}}
        def run(side=None):
            return traffic_routes({"features":[road]},100,10,[[5]*21 for _ in range(21)],5,drive_side=side)["routes"]
        self.assertEqual(run(),[])
        for side,sign in [("right",1),("left",-1)]:
            routes=run(side)
            self.assertEqual(len(routes),2)
            a,b=routes
            self.assertLess(a["points"][0][0],a["points"][-1][0])
            self.assertGreater(b["points"][0][0],b["points"][-1][0])
            self.assertAlmostEqual(a["points"][0][2],100+1.5*sign)
            self.assertAlmostEqual(b["points"][0][2],100-1.5*sign)
            self.assertTrue(a["estimated_lane_offset"])
        road["properties"]["lanes:both_ways"]="1"
        self.assertEqual(run("right"),[])
