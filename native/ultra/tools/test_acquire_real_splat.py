from pathlib import Path
import math
import struct
import tempfile
import unittest
from acquire_real_splat import reduce
from splat_bundle import inspect,fixture

class RealSplat(unittest.TestCase):
    def test_filter_invalid_and_unused_normals(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);fixture(root);src=root/"capture.ply";dst=root/"clean.ply"
            raw=bytearray(src.read_bytes());start=raw.index(b"end_header\n")+len(b"end_header\n")
            stride=17*4
            # First normal is ignored, second position is invalid.
            struct.pack_into("<f",raw,start+3*4,float("nan"))
            struct.pack_into("<f",raw,start+stride,float("nan"))
            src.write_bytes(raw)
            self.assertEqual(reduce(src,dst),(100,99,1))
            self.assertEqual(inspect(dst)["points"],99)
            self.assertNotIn(b"property float nx",dst.read_bytes().split(b"end_header")[0])
