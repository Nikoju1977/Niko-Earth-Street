import unittest,tempfile,json
from pathlib import Path
import numpy as np
from PIL import Image
import trimesh
from street import perspective,fit_similarity,export_mesh,candidates
class Street(unittest.TestCase):
 def test_projection(self):
  a=np.zeros((256,512,3),np.uint8);a[:,:256,0]=255;a[:,256:,1]=255
  im=Image.fromarray(a)
  self.assertGreater(np.asarray(perspective(im,-90,256))[128,128,0],240)
  self.assertGreater(np.asarray(perspective(im,90,256))[128,128,1],240)
 def test_license(self):
  f={'id':'p','geometry':{'type':'Point','coordinates':[-1.4,47.55]},'properties':{'license':'CC-BY-SA-4.0'},'assets':{'hd':{'href':'https://example.org/a.jpg'}}}
  self.assertIsNotNone(candidates(f,[-2,47,-1,48]));f['properties']['license']='proprietary';self.assertIsNone(candidates(f,[-2,47,-1,48]))
 def test_export(self):
  a=np.array([[0,0,0],[4,0,0],[0,3,0],[0,0,2]],float);h=np.array([[1,1,1],[2,1,1],[1,2,1]],float);R=np.array([[0,0,1],[0,1,0],[-1,0,0]]); t=np.array([5,90,10]);b=lambda v:(2*v@R.T+t).tolist()
  scale,r,tt=fit_similarity(a,b(a));np.testing.assert_allclose(scale,2);np.testing.assert_allclose(r,R,atol=1e-10)
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);trimesh.creation.box().export(p/'mesh.ply');c={'fit_src':a.tolist(),'fit_dst':b(a),'check_src':h.tolist(),'check_dst':b(h),'lat':47.55,'lon':-1.4,'source':'TEST SYNTHETIQUE','datum':'TEST'};(p/'c.json').write_text(json.dumps(c));m=export_mesh(p/'mesh.ply',p/'c.json',p);self.assertLess(m['checkMaxM'],1e-9);self.assertTrue((p/'street.glb').exists());self.assertEqual(m['triangles'],12)
   c['check_dst'][0][0]+=3;(p/'c.json').write_text(json.dumps(c));self.assertRaises(ValueError,export_mesh,p/'mesh.ply',p/'c.json',p)
 def test_collinear(self):
  a=np.array([[0,0,0],[1,0,0],[2,0,0],[3,0,0]]);self.assertRaises(ValueError,fit_similarity,a,a)
if __name__=='__main__':unittest.main()
