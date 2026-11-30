"""Release regressions for SQLite expiration and COLMAP/CSV point ingestion."""
import csv
import importlib.util
import pathlib
import tempfile
import unittest
from unittest.mock import patch

ROOT = pathlib.Path(__file__).resolve().parents[1]

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

cache = load("release_cache", "backend/lib/cache.py")
reality = load("release_reality", "reality/reality.py")

class CacheTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        cache.DB_PATH = pathlib.Path(self.temp.name) / "cache.sqlite"
        cache._conn = None
        self.addCleanup(self.close_cache)
        cache.init()

    def close_cache(self):
        if cache._conn is not None:
            cache._conn.close()
            cache._conn = None

    def test_exact_expiration_and_purge(self):
        with patch.object(cache.time, "time", return_value=100):
            cache.put("x", "forever", b"ok")
            cache.put("x", "zero", b"bad", 0)
            cache.put("x", "one", b"ok", 1)
            self.assertEqual(cache.get("x", "forever"), b"ok")
            self.assertIsNone(cache.get("x", "zero"))
            self.assertEqual(cache.get("x", "one"), b"ok")
        with patch.object(cache.time, "time", return_value=101):
            self.assertIsNone(cache.get("x", "one"))
            self.assertEqual(cache.purge_expired(), 2)
            self.assertEqual(cache.get("x", "forever"), b"ok")

    def test_invalid_ttl_preserves_existing_value(self):
        cache.put("x", "key", b"original")
        for ttl in (-1, float("nan"), float("inf"), -float("inf")):
            with self.subTest(ttl=ttl), self.assertRaises(ValueError):
                cache.put("x", "key", b"bad", ttl)
        self.assertEqual(cache.get("x", "key"), b"original")

    def test_replacement_and_fractional_ttl(self):
        with patch.object(cache.time, "time", return_value=100):
            cache.put_json("x", "key", {"old": True})
            cache.put_json("x", "key", {"new": True}, 0.5)
            self.assertEqual(cache.get_json("x", "key"), {"new": True})
        with patch.object(cache.time, "time", return_value=100.49):
            self.assertEqual(cache.get_json("x", "key"), {"new": True})
        with patch.object(cache.time, "time", return_value=100.5):
            self.assertIsNone(cache.get_json("x", "key"))

class ReconstructionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = pathlib.Path(self.temp.name)

    def test_malformed_colmap_rows(self):
        p = self.root / "points3D.txt"
        p.write_text("\n".join([
            "# comment", "1 0 1 2 10 20 30 1.0 1 0 2 0",
            "2 0 1 2 10 20 30 -1 1 0 2 0",
            "3 0 1 2 999 20 30 1 1 0 2 0",
            "4 broken 1 2 10 20 30 1 1 0 2 0",
            "0 0 1 2 10 20 30 1 1 0 2 0",
            "5 0 1 2 10 20 30 nan 1 0 2 0",
            "6 1 2 3 255 0 30 2 1 0 2 0",
            "7 inf 1 2 10 20 30 1 1 0 2 0",
            "8 0 1 2 10 20 30 4 1 0 2 0",
            "9 0 1 2 10 20 30 1 1 0",
            "10 0 1 2 10 20 30 1 1 -1 2 0",
            "11 0 1 2 10 20 30 1 broken 0 2 0",
        ]), encoding="utf-8")
        self.assertEqual(list(reality.read_points(p)), [1, 6])

    def test_csv_roundtrip_and_bad_rows(self):
        p = self.root / "points.csv"
        with p.open("w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(["id","x","y","z","r","g","b","error","observations"])
            w.writerow([1,0,1,2,10,20,30,1,2])
            w.writerow([2,"broken",1,2,10,20,30,1,2])
            w.writerow([3,0,1,2,10,20,30,-1,2])
            w.writerow([4,1,2,3,255,0,30,3,4])
            w.writerow([5,1])
        self.assertEqual(reality.read_points_csv(p), {
            1: ((0.,1.,2.),(10,20,30),1.,2),
            4: ((1.,2.,3.),(255,0,30),3.,4)
        })

    def test_csv_bad_header(self):
        p = self.root / "points.csv"
        p.write_text("x,y,z\n0,1,2\n", encoding="utf-8")
        with self.assertRaises(ValueError):
            reality.read_points_csv(p)

if __name__ == "__main__":
    unittest.main()
