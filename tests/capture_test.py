import json, pathlib, subprocess, sys, tempfile, unittest
class CaptureTests(unittest.TestCase):
    def test_plan_and_existing_output(self):
        with tempfile.TemporaryDirectory() as d:
            root=pathlib.Path(d); video=root/"fixture.mp4";video.write_bytes(b"fixture")
            output=root/"out";cmd=[sys.executable,"tools/reality_capture.py","--video",str(video),"--output",str(output),"--plan"]
            p=subprocess.run(cmd,capture_output=True,text=True,check=True)
            data=json.loads(p.stdout);self.assertEqual(data["commands"][0][:2],["ns-process-data","video"]);self.assertEqual(data["commands"][1][:2],["ns-train","splatfacto"]);self.assertFalse(output.exists())
            output.mkdir();self.assertNotEqual(subprocess.run(cmd,capture_output=True).returncode,0)
    def test_images_plan(self):
        with tempfile.TemporaryDirectory() as d:
            root=pathlib.Path(d); photos=root/"photos";photos.mkdir()
            for i in range(12): (photos/f"{i}.jpg").write_bytes(b"fixture")
            output=root/"out";cmd=[sys.executable,"tools/reality_capture.py","--images",str(photos),"--output",str(output),"--plan"]
            p=subprocess.run(cmd,capture_output=True,text=True,check=True)
            self.assertEqual(json.loads(p.stdout)["commands"][0][:2],["ns-process-data","images"])
            self.assertFalse(output.exists())
            (photos/"0.jpg").unlink()
            self.assertNotEqual(subprocess.run(cmd,capture_output=True).returncode,0)
if __name__=="__main__":unittest.main()
