"""Install the pinned MIT GDGS addon without copying upstream sample assets."""
from pathlib import Path
import subprocess
import tempfile
import shutil

REV="c22024b33a24e06d8629c654825fabd0485b2dba"
URL="https://github.com/ReconWorldLab/godot-gaussian-splatting.git"
ROOT=Path(__file__).resolve().parents[1]
def main():
    dst=ROOT/"addons/gdgs"
    if dst.exists():raise ValueError("addon already exists; review/remove manually")
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(["git","init","-q",d],check=True)
        subprocess.run(["git","-C",d,"fetch","--depth=1",URL,REV],check=True)
        subprocess.run(["git","-C",d,"checkout","--detach","FETCH_HEAD"],check=True)
        if subprocess.check_output(["git","-C",d,"rev-parse","HEAD"],text=True).strip()!=REV:raise ValueError("revision mismatch")
        src=Path(d)/"addons/gdgs"
        if not (src/"LICENSE").is_file():raise ValueError("upstream license missing")
        shutil.copytree(src,dst)
    # NIKO uses the standard Godot importer for every GLB (including physics).
    # Narrow the addon importer to Gaussian PLY only.
    importer=dst/"importers/gaussian_import_plugin.gd"
    original=importer.read_text()
    old='return ["ply", "splat", "sog", "gltf", "glb", "usdz"]'
    if original.count(old)!=1:raise ValueError("unexpected upstream importer")
    importer.write_text(original.replace(old,'return ["ply"]'))
    (dst/"NIKO-UPSTREAM.txt").write_text(URL+"\n"+REV+"\nLocal patch: restrict recognized extensions to PLY only.\n")
    project=ROOT/"project.godot"
    config=project.read_text()
    if "[editor_plugins]" in config:raise ValueError("enable plugin manually; existing section")
    project.write_text(config+'\n[editor_plugins]\nenabled=PackedStringArray("res://addons/gdgs/plugin.cfg")\n')
    print("GDGS installed",REV)
if __name__=="__main__":main()
