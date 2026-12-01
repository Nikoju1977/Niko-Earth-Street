import tempfile, pathlib, unittest
import numpy as np, rasterio, trimesh
from rasterio.transform import from_bounds
from survey import bounds, tile_at, generate
class TestSurvey(unittest.TestCase):
    def test_roundtrip(self):
        x,y=tile_at(47.559508,-1.401836); b=bounds(x,y);d=100
        with tempfile.TemporaryDirectory() as td:
            p=pathlib.Path(td);t=from_bounds(b[0]-d,b[1]-d,b[2]+d,b[3]+d,64,64)
            with rasterio.open(p/'dsm.tif','w',driver='GTiff',width=64,height=64,count=1,dtype='float32',crs='EPSG:3857',transform=t,nodata=-9999) as f:f.write(np.full((1,64,64),80,np.float32))
            with rasterio.open(p/'rgb.tif','w',driver='GTiff',width=64,height=64,count=3,dtype='uint8',crs='EPSG:3857',transform=t) as f:f.write(np.full((3,64,64),128,np.uint8))
            m=generate(p/'dsm.tif',p/'rgb.tif',x,y,p/'out',129,512,'TEST SYNTHÉTIQUE','TEST')
            model=trimesh.load(p/'out'/m['model'],force='scene'); mesh=next(iter(model.geometry.values()))
            self.assertEqual(len(mesh.faces),2*128*128);self.assertAlmostEqual(mesh.bounds[0,1],80);self.assertAlmostEqual(mesh.bounds[1,1],80);self.assertGreater(mesh.face_normals[:,1].min(),.99)
            self.assertAlmostEqual(mesh.bounds[1,0]-mesh.bounds[0,0],m['scale'],places=3)
            self.assertTrue(m['complete']);self.assertIsNotNone(mesh.visual.material.baseColorTexture)
            with rasterio.open(p/'dsm.tif','r+') as f:f.write(np.full((1,64,64),-9999,np.float32))
            with self.assertRaisesRegex(ValueError,'nodata'):generate(p/'dsm.tif',p/'rgb.tif',x,y,p/'bad',129,512,'TEST','TEST')
            self.assertFalse((p/'bad').exists())
if __name__=='__main__':unittest.main()
