import json
from pathlib import Path
import struct
import sys
import tempfile
import unittest
from photo_to_glb import generate, inspect_glb, build_command

def fixture(triangles=1):
    raw=struct.pack("<9f",0,0,0,1,0,0,0,1,0)
    doc={"asset":{"version":"2.0"},"buffers":[{"byteLength":len(raw)}],
         "bufferViews":[{"buffer":0,"byteLength":len(raw)}],
         "accessors":[{"bufferView":0,"componentType":5126,"count":3*triangles,"type":"VEC3"}],
         "meshes":[{"primitives":[{"attributes":{"POSITION":0}}]}],
         "nodes":[{"mesh":0}],"scenes":[{"nodes":[0]}],"scene":0}
    j=json.dumps(doc).encode()
    j+=b" "*((-len(j))%4)
    return struct.pack("<5I",0x46546C67,2,28+len(j)+len(raw),len(j),0x4E4F534A)+j+struct.pack("<2I",len(raw),0x004E4942)+raw

class PhotoToGlbTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.root=Path(self.temp.name)
        self.addCleanup(self.temp.cleanup)
        self.engine=self.root/"TripoSR"
        self.engine.mkdir()
        self.image=self.root/"photo.png"
        self.image.write_bytes(b"synthetic test input")
        self.target=self.root/"out.glb"

    def test_validate_fixture(self):
        self.target.write_bytes(fixture())
        self.assertEqual(inspect_glb(self.target),1)

    def test_reject_corrupt(self):
        self.target.write_bytes(b"bad")
        with self.assertRaises(ValueError):
            inspect_glb(self.target)

    def test_actual_subprocess_and_output(self):
        # Fake inference executable: proves process invocation and handoff, not AI quality.
        (self.engine/"run.py").write_text(
            "import sys,pathlib\n"
            "args=sys.argv\n"
            "p=pathlib.Path(args[args.index('--output-dir')+1])/'0'\n"
            "p.mkdir(parents=True)\n"
            "(p/'mesh.glb').write_bytes(bytes.fromhex("+repr(fixture().hex())+"))\n"
        )
        self.assertEqual(generate(self.engine,self.image,self.target,sys.executable,"cpu"),1)
        self.assertEqual(inspect_glb(self.target),1)
        with self.assertRaises(ValueError):
            generate(self.engine,self.image,self.target,sys.executable,"cpu")

    def test_missing_engine(self):
        with self.assertRaises(ValueError):
            generate(self.engine,self.image,self.target,sys.executable,"cpu")

    def test_cli_args(self):
        command=build_command(sys.executable,self.engine,self.image,self.root,96,"cpu")
        self.assertEqual(command[command.index("--model-save-format")+1],"glb")
        self.assertNotIn("--bake-texture",command)

if __name__=="__main__":
    unittest.main()
