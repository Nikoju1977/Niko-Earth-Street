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
