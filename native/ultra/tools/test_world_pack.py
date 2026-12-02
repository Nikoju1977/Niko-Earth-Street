from pathlib import Path
import tempfile
import unittest
from world_pack import make_pack
from dem_to_glb import read_grid

class WorldPack(unittest.TestCase):
    def test_shared_edges_and_elevation(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            m=make_pack(root,35.68,139.76,200,10,sampler=lambda lat,lon:100+lat*20+lon*10,osm_data={"elements":[]})
            self.assertEqual(len(m["sectors"]),9)
            center=read_grid(root/"s_0_0/terrain.asc")[-1]
            east=read_grid(root/"s_1_0/terrain.asc")[-1]
            south=read_grid(root/"s_0_1/terrain.asc")[-1]
            self.assertEqual([r[-1] for r in center],[r[0] for r in east])
            self.assertEqual(center[-1],south[0])
            self.assertEqual(m["datum"],min(map(min,center)))

    def test_road_seam_diagonal(self):
        from road_seam import road_strip
        # Identical original segment expressed in neighboring local frames.
        a,b=(-30.,30.),(430.,170.)
        left=road_strip(a,b,6.,10.,200.,200.,lambda x,z:10+.02*x+.01*z)
        right=road_strip((a[0]-200,a[1]),(b[0]-200,b[1]),6.,10.,200.,200.,lambda x,z:14+.02*x+.01*z)
        self.assertTrue(left and right)
        def boundary(tris,x):
            return sorted({(round(p[1],6),round(p[2],6)) for tri in tris for p in tri if abs(p[0]-x)<1e-7})
        edge=boundary(left,200.)
        self.assertGreaterEqual(len(edge),2)
        self.assertEqual(edge,boundary(right,0.))
        for mesh in (left,right):
            self.assertTrue(all(0<=p[0]<=200 and 0<=p[2]<=200 for tri in mesh for p in tri))
    def test_road_parallel_to_boundary(self):
        from road_seam import road_strip
        left=road_strip((201.,20.),(201.,180.),6.,10.,200.,200.,lambda x,z:0.)
        right=road_strip((1.,20.),(1.,180.),6.,10.,200.,200.,lambda x,z:0.)
        self.assertTrue(left and right)
        self.assertAlmostEqual(min(p[0] for tri in left for p in tri),198.)
        self.assertAlmostEqual(max(p[0] for tri in right for p in tri),4.)
        self.assertTrue(any(p[0]==200 for tri in left for p in tri))
        self.assertTrue(any(p[0]==0 for tri in right for p in tri))
    def test_original_segment_preserved(self):
        from global_sector import map_features
        class Local:
            def transform(self,x,y):return x,y
        raw={"elements":[{"tags":{"highway":"residential"},"geometry":[{"lon":-150,"lat":10},{"lon":150,"lat":20}]}]}
        result=map_features(raw,Local(),100)
        self.assertEqual(result["features"][0]["geometry"]["coordinates"],[[-150,10],[150,20]])
