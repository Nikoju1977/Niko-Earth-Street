from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from osm_extract import read_extract
from global_sector import Elevation

XML='''<osm version="0.6">
<node id="1" lat="47.56" lon="-1.4"/>
<node id="2" lat="47.561" lon="-1.4"><tag k="natural" v="tree"/></node>
<way id="9"><nd ref="1"/><nd ref="2"/><tag k="highway" v="residential"/></way>
</osm>'''
class TestLocalExtract(unittest.TestCase):
    def test_nodes_and_ways(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"local.osm";p.write_text(XML)
            data,digest=read_extract(p)
            self.assertEqual(len(data["elements"]),2)
            self.assertEqual(data["elements"][1]["geometry"][1]["lat"],47.561)
            self.assertEqual(len(digest),64)
    def test_incomplete_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"local.osm";p.write_text(XML.replace('ref="2"','ref="3"'))
            with self.assertRaises(ValueError):read_extract(p)
    def test_no_network_in_offline_mode(self):
        with tempfile.TemporaryDirectory() as d,patch("global_sector.fetch",side_effect=AssertionError("network forbidden")):
            with self.assertRaisesRegex(ValueError,"offline elevation tile missing"):Elevation(Path(d),14,True).sample(47.56,-1.4)
