from pathlib import Path
import tempfile
import unittest
from splat_bundle import fixture,inspect

class SplatBundle(unittest.TestCase):
    def test_fixture(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);m=fixture(root)
            self.assertEqual(m["points"],100)
            self.assertEqual(inspect(root/"capture.ply")["sha256"],m["sha256"])
    def test_truncated(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);fixture(root)
            p=root/"capture.ply";p.write_bytes(p.read_bytes()[:-1])
            with self.assertRaises(ValueError):inspect(p)
