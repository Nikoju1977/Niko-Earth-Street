import json
from pathlib import Path
import tempfile
import unittest
from global_sector import build, projection, pixel, bbox_parts, clip

class GlobalSector(unittest.TestCase):
    def test_world_locations_offline(self):
        for lat,lon in [(47.56,-1.40),(25.76,-80.19),(-33.87,151.21),(35.68,139.76)]:
            with self.subTest(lat=lat,lon=lon), tempfile.TemporaryDirectory() as d:
                _,_,inv=projection(lat,lon)
                def point(x,y):
                    a,b=inv.transform(x,y);return dict(lon=a,lat=b)
                osm=dict(elements=[
                    dict(tags={"highway":"residential","width":6},geometry=[point(0,-110),point(0,110)]),
                    dict(tags={"building":"yes","height":8},geometry=[point(20,0),point(30,0),point(30,10),point(20,10),point(20,0)])])
                m=build(Path(d),lat,lon,200,10,14,lambda a,b:100.,osm)
                self.assertTrue(m["synthetic"])
                self.assertEqual(m["map_features"]["roads"],1)
                self.assertEqual(m["map_features"]["buildings"],1)
                self.assertEqual(m["center_wgs84"],dict(lat=lat,lon=lon))
                self.assertTrue((Path(d)/"survey.glb").exists())
    def test_bounds_and_wrap(self):
        _,_,inv=projection(0,179.999)
        self.assertEqual(len(bbox_parts(inv,1000)),2)
        self.assertEqual(pixel(0,180,14),pixel(0,-180,14))
        self.assertEqual(clip((-20,0),(20,0),10),[[-10.,0.],[10.,0.]])
        with self.assertRaises(ValueError):projection(90,0)
