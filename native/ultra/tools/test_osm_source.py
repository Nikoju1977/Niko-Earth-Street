from pathlib import Path
import tempfile
import unittest
from urllib.error import HTTPError
from global_sector import fetch_osm,OVERPASS_ENDPOINTS

class TestOsmSource(unittest.TestCase):
    def test_gateway_fallback_and_cache(self):
        with tempfile.TemporaryDirectory() as d:
            calls=[]
            def request(url):
                calls.append(url)
                if len(calls)==1:raise HTTPError(url,502,"Bad Gateway",{},None)
                return b'{"elements":[]}'
            raw,data,source,cached=fetch_osm("test query",Path(d),request)
            self.assertEqual(source,OVERPASS_ENDPOINTS[1])
            self.assertFalse(cached)
            self.assertEqual(len(calls),2)
            result=fetch_osm("test query",Path(d),request)
            self.assertTrue(result[3])
            self.assertEqual(len(calls),2)
    def test_rate_limit_is_not_bypassed(self):
        with tempfile.TemporaryDirectory() as d:
            calls=[]
            def request(url):
                calls.append(url)
                raise HTTPError(url,429,"Too Many Requests",{},None)
            with self.assertRaises(HTTPError):fetch_osm("test query",Path(d),request)
            self.assertEqual(len(calls),1)
    def test_incomplete_response_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(RuntimeError):
                fetch_osm("test query",Path(d),lambda url:b'{"elements":[],"remark":"timeout"}')
