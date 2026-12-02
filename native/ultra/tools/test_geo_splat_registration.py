import unittest
from geo_splat_registration import fit
class Registration(unittest.TestCase):
    def test_exact(self):
        pairs=[dict(capture_xyz=[x,y,z],survey_xyz=[10+2*z,3+2*y,20-2*x]) for x,y,z in [(0,0,0),(1,0,0),(0,0,2),(1,1,1)]]
        m=fit(pairs)
        self.assertAlmostEqual(m["scale"],2)
        self.assertAlmostEqual(m["yaw_degrees"],90)
        self.assertLess(m["rmse_m"],1e-8)
    def test_bad_controls(self):
        with self.assertRaises(ValueError):fit([dict(capture_xyz=[x,0,0],survey_xyz=[x,0,0]) for x in range(3)])
        with self.assertRaises(ValueError):fit([dict(capture_xyz=[x,0,z],survey_xyz=[x,y,z]) for x,y,z in [(0,0,0),(1,10,0),(0,0,1)]])
