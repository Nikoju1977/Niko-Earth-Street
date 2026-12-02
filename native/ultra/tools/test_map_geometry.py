import json
from pathlib import Path
import struct
import tempfile
import unittest
from dem_to_glb import convert
from test_dem_to_glb import fixture
from roof_geometry import gabled_roof
from map_geometry import build_features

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
    def test_gabled_roof(self):
        for poly in [[(0,0),(10,0),(10,6),(0,6)],[(0,6),(10,6),(10,0),(0,0)]]:
            g=gabled_roof(poly,8,2)
            self.assertEqual(g["eave"],6)
            self.assertEqual(len(g["roof"]),4)
            self.assertEqual(len(g["gables"]),2)
            self.assertEqual(max(v[1] for t in g["roof"] for v in t),8)
            for a,b,c in g["roof"]:
                self.assertGreater((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),0)
        self.assertIsNone(gabled_roof([(0,0),(10,0),(5,5),(0,6)],8,2))
    def test_mapped_roof_geometry(self):
        polygon=[[20,80],[40,80],[40,70],[20,70],[20,80]]
        data={"type":"FeatureCollection","features":[{"geometry":{"type":"Polygon","coordinates":[polygon]},"properties":{"building":"house","height":8,"roof:shape":"gabled","roof:height":2}}]}
        groups,counts=build_features(data,11,11,10,0,100,[[0]*11 for _ in range(11)],0)
        self.assertEqual(counts["gabled_roofs"],1)
        self.assertEqual(counts["estimated_roof_heights"],0)
        self.assertEqual(len(groups["BuildingRoofs"]),4)
        self.assertEqual(len(groups["BuildingWalls"]),10)
        self.assertEqual(max(p[1] for t in groups["BuildingRoofs"] for p in t),8)
    def test_facade_geometry(self):
        polygon=[[20,80],[40,80],[40,70],[20,70],[20,80]]
        data={"type":"FeatureCollection","features":[{"geometry":{"type":"Polygon","coordinates":[polygon]},"properties":{"building":"house","height":8,"building:levels":2,"roof:shape":"gabled","roof:height":2}}]}
        groups,counts=build_features(data,11,11,10,0,100,[[0]*11 for _ in range(11)],0)
        self.assertGreater(counts["estimated_windows"],0)
        self.assertEqual(counts["estimated_doors"],1)
        self.assertEqual(len(groups["FacadeGlazing"]),2*counts["estimated_windows"])
        self.assertEqual(len(groups["FacadeDoors"]),2)
        for key in ("FacadeFrames","FacadeGlazing","FacadeDoors"):
            for tri in groups[key]:
                for x,y,z in tri:
                    self.assertTrue(0<y<6)
                    self.assertTrue(x<20 or x>40 or z<20 or z>30)
    def test_road_spawn(self):
        data={"type":"FeatureCollection","features":[{"geometry":{"type":"LineString","coordinates":[[20,80],[80,80]]},"properties":{"highway":"residential","width":6}}]}
        groups,counts=build_features(data,11,11,10,0,100,[[0]*11 for _ in range(11)],0)
        candidate=counts["road_spawn"]
        self.assertAlmostEqual(candidate["position"][0],25)
        self.assertAlmostEqual(candidate["position"][2],20)
        self.assertAlmostEqual(candidate["yaw"],1.57079632679)
        self.assertEqual(candidate["segment_m"],60)
    def test_centered_spawn_prefers_nearby_road(self):
        def way(y, a, b):
            return {"geometry":{"type":"LineString","coordinates":[[a,y],[b,y]]},
                    "properties":{"highway":"residential","width":6}}
        data={"type":"FeatureCollection","features":[way(95,5,95),way(55,40,90)]}
        args=(data,11,11,10,0,100,[[0]*11 for _ in range(11)],0)
        self.assertEqual(build_features(*args)[1]["road_spawn"]["position"][2],5)
        self.assertEqual(build_features(*args,spawn_center=True)[1]["road_spawn"]["position"][2],45)
    def test_explicit_center_markings(self):
        tags={"highway":"residential","width":6,"lanes":"2","lane_markings":"yes","oneway":"no"}
        feature={"geometry":{"type":"LineString","coordinates":[[10,50],[90,50]]},"properties":tags}
        data={"type":"FeatureCollection","features":[feature]}
        args=(data,11,11,10,0,100,[[0]*11 for _ in range(11)],0)
        groups,counts=build_features(*args)
        self.assertEqual(counts["illustrative_marking_segments"],1)
        self.assertTrue(groups["RoadMarkings"])
        for tri in groups["RoadMarkings"]:
            for x,y,z in tri:
                self.assertTrue(15<=x<=85 and abs(z-50)<=.061)
                self.assertAlmostEqual(y,.085)
        for override in [{"lane_markings":"no"},{"lanes":"1"},{"oneway":"yes"},{"surface":"gravel"},{"junction":"roundabout"}]:
            feature["properties"]=dict(tags,**override)
            groups,counts=build_features(*args)
            self.assertNotIn("RoadMarkings",groups)
        feature["properties"]={"highway":"residential","width":6}
        groups,counts=build_features(*args)
        self.assertNotIn("RoadMarkings",groups)
    def test_markings_seam(self):
        from road_markings import center_marks
        tags={"highway":"primary","lanes":"2","lane_markings":"yes"}
        a,b=(-29.,50.),(431.,50.)
        left=center_marks(a,b,6,tags,10,200,200,lambda x,z:0.)
        right=center_marks((a[0]-200,a[1]),(b[0]-200,b[1]),6,tags,10,200,200,lambda x,z:0.)
        self.assertTrue(left and right)
        def boundary(tris,x):
            return sorted({(round(p[1],6),round(p[2],6)) for tri in tris for p in tri if abs(p[0]-x)<1e-8})
        self.assertTrue(boundary(left,200))
        self.assertEqual(boundary(left,200),boundary(right,0))
    def test_surface_and_shared_node_junction(self):
        def road(points,ids,surface="asphalt",**extra):
            return {"geometry":{"type":"LineString","coordinates":points},"node_ids":ids,"properties":dict({"highway":"residential","width":6,"surface":surface},**extra)}
        a=road([[10,50],[50,50]],[1,2])
        b=road([[50,50],[50,90]],[2,3])
        gravel=road([[10,20],[90,20]],[4,5],"gravel")
        data={"type":"FeatureCollection","features":[a,b,gravel]}
        args=(data,11,11,10,0,100,[[0]*11 for _ in range(11)],0)
        groups,counts=build_features(*args)
        self.assertEqual(counts["junction_fills"],1)
        self.assertEqual(counts["surface_counts"],{"Roads":2,"RoadGravel":1})
        self.assertTrue(groups["RoadGravel"])
        b["node_ids"]=[20,3]
        self.assertEqual(build_features(*args)[1]["junction_fills"],0)
        b["node_ids"]=[2,3]
        b["properties"]["layer"]="1"
        self.assertEqual(build_features(*args)[1]["junction_fills"],0)
        b["properties"]["layer"]="0"
        b["properties"]["surface"]="concrete"
        self.assertEqual(build_features(*args)[1]["junction_fills"],0)
        self.assertTrue(build_features(*args)[0]["RoadConcrete"])
    def test_explicit_sidewalks(self):
        from sidewalk_geometry import sidewalks
        a,b=(10.,50.),(90.,50.)
        tags={"highway":"residential","sidewalk":"both","sidewalk:left:width":"2","sidewalk:width":"1.5","kerb:height":".1"}
        tops,curbs,n,estimated=sidewalks(a,b,6,tags,10,100,100,lambda x,z:0.)
        self.assertEqual((n,estimated),(2,0))
        self.assertTrue(tops and curbs)
        zs=[v[2] for tri in tops for v in tri]
        self.assertAlmostEqual(min(zs),45.)
        self.assertAlmostEqual(max(zs),54.5)
        self.assertTrue(all(abs(v[1]-.16)<1e-8 for tri in tops for v in tri))
        self.assertTrue(all(abs(v[2]-47.)<1e-8 or abs(v[2]-53.)<1e-8 for tri in curbs for v in tri))
        self.assertAlmostEqual(min(v[1] for tri in curbs for v in tri),.06)
        for tag in ("no","separate",None):
            result=sidewalks(a,b,6,{"highway":"residential","sidewalk":tag},10,100,100,lambda x,z:0.)
            self.assertEqual(result,([],[],0,0))
        result=sidewalks(a,b,6,{"highway":"residential","sidewalk":"left"},10,100,100,lambda x,z:0.)
        self.assertEqual(result[2:],(1,1))
    def test_sidewalk_seam(self):
        from sidewalk_geometry import sidewalks
        a,b=(-30.,50.),(430.,50.)
        tags={"highway":"residential","sidewalk":"both"}
        left=sidewalks(a,b,6,tags,10,200,200,lambda x,z:0.)
        right=sidewalks((a[0]-200,a[1]),(b[0]-200,b[1]),6,tags,10,200,200,lambda x,z:0.)
        for k in (0,1):
            def edge(tris,x):
                return sorted({(round(p[1],6),round(p[2],6)) for tri in tris for p in tri if abs(p[0]-x)<1e-8})
            self.assertTrue(edge(left[k],200))
            self.assertEqual(edge(left[k],200),edge(right[k],0))
if __name__=="__main__":
    unittest.main()
