import unittest, tempfile
from pathlib import Path
from reality import align,read_points,count_images
class RealityTests(unittest.TestCase):
 def test_calibration(self):
    rows={1:((0,0,0),(0,0,0),1,3),2:((2,0,0),(0,0,0),1,3),3:((0,0,1),(0,0,0),1,3)}
    for i in range(4,104):rows[i]=(((i%10)*.1,1,(i//10)*.1),(0,0,0),1,3)
    r=align(rows,1,2,3,4,8,8,4,0,0)
    self.assertEqual(r["points"][:3],[[0,0,0],[4,0,0],[0,0,2]])
    self.assertTrue(all(p[1]>=0 for p in r["points"]))
    self.assertLessEqual(len(r["points"]),1500)
    with self.assertRaises(ValueError):align(rows,1,1,3,4,8,8,4,0,0)
 def test_parse(self):
    with tempfile.TemporaryDirectory() as d:
      p=Path(d)/"points3D.txt";p.write_text("# test\n1 0 1 2 10 20 30 1.0 1 0 2 0\n2 0 1 2 10 20 30 9.0 1 0 2 0\n")
      self.assertEqual(list(read_points(p)),[1])
      p=Path(d)/"images.txt";p.write_text("# comment\n1 0 0 0 1 0 0 0 1 a.jpg\n\n2 0 0 0 1 0 0 0 1 b.jpg\n1 2 -1\n")
      self.assertEqual(count_images(p),2)
if __name__=="__main__":unittest.main()
