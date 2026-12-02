"""Run all native smoke tests on an isolated project copy (Python 3.10+).
Install Godot 4.4.1 and Python dependencies beforehand. No downloads.
"""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

TESTS = json.loads(r'''[{"id":"road_pbr","args":["--headless","--path",".","--rendering-method","gl_compatibility","--script","res://test_road_pbr.gd"],"log":"road-pbr.log","pattern":"ULTRA_ROAD_PBR materials=9 pass=true","timeout":60},{"id":"road_contact","args":["--headless","--path",".","--rendering-method","gl_compatibility","--fixed-fps","60","--script","res://test_road_contact.gd"],"log":"road-contact.log","pattern":"ULTRA_SURFACE_CONTACT road=[2-4] gravel=[2-4] pass=true","timeout":60},{"id":"furniture","args":["--headless","--path",".","--rendering-method","gl_compatibility","--script","res://test_furniture.gd"],"log":"furniture.log","pattern":"ULTRA_FURNITURE objects=21 night=12 day=0 pass=true","timeout":60},{"id":"traffic","args":["--headless","--path",".","--rendering-method","gl_compatibility","--script","res://test_traffic.gd"],"log":"traffic.log","pattern":"ULTRA_TRAFFIC routes=12 active=8 moving=8 pass=true","timeout":60},{"id":"traffic_collision","args":["--headless","--path",".","--rendering-method","gl_compatibility","--script","res://test_traffic_collision.gd"],"log":"traffic-collision.log","pattern":"ULTRA_TRAFFIC_COLLISION contact=true pass=true","timeout":60},{"id":"vehicle_damage","args":["--headless","--path",".","--rendering-method","gl_compatibility","--fixed-fps","60","--script","res://test_vehicle_damage.gd"],"log":"vehicle-damage.log","pattern":"ULTRA_VEHICLE_DAMAGE physical=true .*pass=true","timeout":60},{"id":"vehicle_crumple","args":["--headless","--path",".","--rendering-method","gl_compatibility","--script","res://test_vehicle_crumple.gd"],"log":"vehicle-crumple.log","pattern":"ULTRA_CRUMPLE shortened=.*restored=true pass=true","timeout":60},{"id":"garage","args":["--headless","--path",".","--rendering-method","gl_compatibility","--script","res://test_garage.gd"],"log":"garage.log","pattern":"ULTRA_GARAGE paint_repair_resume=true pass=true","timeout":60},{"id":"avatar_fallback","args":["--headless","--path",".","--rendering-method","gl_compatibility","--script","res://test_avatar_rig.gd"],"log":"avatar.log","pattern":"ULTRA_AVATAR states=5 pose=.*pass=true","timeout":60},{"id":"avatar_import","args":["--headless","--path",".","--rendering-method","gl_compatibility","--script","res://test_avatar_import.gd"],"log":"avatar-import.log","pattern":"ULTRA_AVATAR_IMPORTED clips=5 pass=true","timeout":60},{"id":"walk","args":["--headless","--path",".","--rendering-method","gl_compatibility","--fixed-fps","60","--script","res://test_walk.gd"],"log":"walk.log","pattern":"ULTRA_WALK exit=true distance=.*entry=true pass=true","timeout":60},{"id":"drive","args":["--headless","--path",".","--rendering-method","gl_compatibility","--fixed-fps","60","--quit-after","900","--","--smoke"],"log":"drive.log","pattern":"ULTRA_SMOKE distance=.*pass=true","timeout":60},{"id":"survey","args":["--headless","--path",".","--rendering-method","gl_compatibility","--fixed-fps","60","--quit-after","900","--","--smoke-survey"],"log":"survey.log","pattern":"ULTRA_SMOKE distance=.*pass=true surveyed=true","timeout":60},{"id":"pbr","args":["--headless","--path",".","--rendering-method","gl_compatibility","--fixed-fps","60","--quit-after","900","--","--smoke-pbr"],"log":"pbr.log","pattern":"ULTRA_PBR applied=[3-9][0-9]* pass=true","timeout":60},{"id":"scan","args":["--headless","--path",".","--rendering-method","gl_compatibility","--fixed-fps","60","--quit-after","900","--","--smoke-scan"],"log":"scan.log","pattern":"ULTRA_SCAN visual=[1-9][0-9]* proxy=[1-9][0-9]* pass=true","timeout":60},{"id":"pack","args":["--headless","--path",".","--rendering-method","gl_compatibility","--","--smoke-pack"],"log":"pack.log","pattern":"ULTRA_PACK crossed=true","timeout":45}]''')
SCRIPT_ERROR = re.compile(r"SCRIPT ERROR|Parse Error|Failed to load script")

def result_for(returncode, output, pattern):
    return returncode == 0 and not SCRIPT_ERROR.search(output) and re.search(pattern, output) is not None

def self_test():
    assert len(TESTS) == len({t["id"] for t in TESTS}) == 16
    assert len({t["log"] for t in TESTS}) == 16
    assert result_for(0, "ULTRA_OK pass=true", "ULTRA_OK pass=true")
    assert not result_for(1, "ULTRA_OK pass=true", "ULTRA_OK pass=true")
    assert not result_for(0, "SCRIPT ERROR\nULTRA_OK pass=true", "ULTRA_OK pass=true")
    assert not result_for(0, "ULTRA_OK pass=false", "ULTRA_OK pass=true")
    assert not result_for(124, "", "ULTRA_OK pass=true")
    assert not result_for(0, "SCRIPT ERROR\nULTRA_OK pass=true", "ULTRA_OK pass=true")
    print("ULTRA_QA_RUNNER cases=16 self_test=true")

def run(args, cwd, log, timeout=120):
    try:
        p = subprocess.run(args, cwd=cwd, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, timeout=timeout, check=False)
        rc, output = p.returncode, p.stdout.decode("utf-8", errors="replace")
    except subprocess.TimeoutExpired as e:
        rc, output = 124, (e.stdout or b"").decode("utf-8", errors="replace")+"\nTIMEOUT"
    except OSError as e:
        rc, output = 127, str(e)
    log.write_text(output, encoding="utf-8")
    return rc, output

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--godot", default=os.environ.get("GODOT_BIN", "godot"))
    p.add_argument("--output", type=Path, default=Path("native-qa-results"))
    p.add_argument("--self-test", action="store_true")
    p.add_argument("--preflight-only", action="store_true", help="Validate assets and conversion without Godot; never report native tests passed.")
    args = p.parse_args()
    self_test()
    if args.self_test:
        return 0
    godot = shutil.which(args.godot)
    godot = str(Path(godot).resolve()) if godot else None
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    source = Path(__file__).resolve().parents[1]
    repo = source.parents[1]
    py = sys.executable
    summary = {"status": "blocked", "mode": "preflight" if args.preflight_only else "native",
               "tests": [], "preparation": [], "native_validated": False}
    try:
        # Publish blocked status even when a previous run left a green report.
        (output/"summary.json").write_text(json.dumps(summary,indent=2)+"\n",encoding="utf-8")
        if not args.preflight_only and not godot:
            summary["reason"] = "Godot 4.4.1 executable not found"
            print("BLOCKED: install Godot 4.4.1 or use --preflight-only")
            return 2
        with tempfile.TemporaryDirectory(prefix="niko-native-qa-") as temp:
            clone = Path(temp)/"repo"
            project = clone/"native"/"ultra"
            ignored = shutil.ignore_patterns(
                ".godot", "__pycache__", "survey.glb", "survey.glb.import", "survey.source.json",
                "world", "scan", "pbr", "models", "car.glb", "car.glb.import",
                "splat", "registered", "native-qa-results", "qa-results")
            def skip(directory, names):
                excluded = set(ignored(directory, names))
                for name in names:
                    child = Path(directory)/name
                    if child.resolve() == output or child.is_symlink():
                        excluded.add(name)
                return excluded
            if output == source or output == source/"tools" or output == source/"assets":
                summary["reason"] = "Use a dedicated results directory, not a project directory"
                return 2
            shutil.copytree(source, project, ignore=skip)
            shutil.copytree(repo/"photoreal", clone/"photoreal", ignore=shutil.ignore_patterns("__pycache__"))
            tools = project/"tools"
            steps = [
                ("avatar-reproducible", ["node","generate_avatar.mjs","../assets/avatar.glb","--verify"], tools, None),
                ("avatar-manifest", [py,"-c",'from pathlib import Path; import json; from avatar_preflight import inspect; p=Path("../assets/avatar.glb"); a=inspect(p); m=json.loads(p.with_suffix(".source.json").read_text()); assert all(a[k]==m[k] for k in ("sha256","bytes","vertices","triangles","clips"))'], tools, None),
                ("python-tests", [py,"-m","unittest","-v","test_avatar_preflight","test_global_sector","test_world_pack","test_vegetation","test_osm_source","test_osm_extract","test_street_furniture","test_traffic_routes","test_dem_to_glb","test_map_geometry","test_scan_bundle"], tools, None),
                ("world-fixture", [py,"world_pack.py","../assets/world","--lat","35.68","--lon","139.76","--size","200","--step","10","--fixture"], tools, None),
                ("terrain-fixture", [py,"-c",'from pathlib import Path; from test_dem_to_glb import fixture; fixture(Path("fixture.asc"))'], tools, None),
                ("map-fixture", [py,"-c",'from pathlib import Path; from test_map_geometry import map_fixture; map_fixture(Path("map.json"))'], tools, None),
                ("survey", [py,"dem_to_glb.py","fixture.asc","../assets/survey.glb","--crs","EPSG:2154","--source-url","synthetic CI fixture","--license","CC0","--synthetic","--features","map.json","--feature-source","synthetic map fixture","--feature-license","CC0"], tools, None),
                ("scan-fixture", [py,"-c",'from pathlib import Path; from test_scan_bundle import fixture; fixture(Path("../assets/scan"))'], tools, None),
                ("pbr-fixture", [py,"prepare_pbr.py","--fixture"], tools, None),
            ]
            if not args.preflight_only:
                steps.insert(0, ("godot-version", [godot, "--version"], project, r"^4\.4\.1(?:\.|$)"))
                steps.append(("import", [godot,"--headless","--path",".","--rendering-method","gl_compatibility","--editor","--import","--quit"], project, None))
            for name, command, cwd, pattern in steps:
                rc, log = run(command,cwd,output/f"prepare-{name}.log",180)
                ok = rc == 0 and not SCRIPT_ERROR.search(log) and (pattern is None or re.search(pattern,log))
                summary["preparation"].append({"id":name,"passed":bool(ok),"exit":rc})
                if not ok:
                    print(f"BLOCKED: {name}; see {output}")
                    return 2
            if args.preflight_only:
                summary["status"] = "preflight_passed"
                print("Asset/conversion preflight passed. Native Godot tests NOT run.")
                return 0
            for test in TESTS:
                rc, log = run([godot,*test["args"]],project,output/test["log"],test["timeout"])
                passed = result_for(rc,log,test["pattern"])
                summary["tests"].append({"id":test["id"],"passed":passed,"exit":rc})
                print(test["id"],"PASS" if passed else "FAIL",flush=True)
            passed = len(summary["tests"]) == 16 and all(t["passed"] for t in summary["tests"])
            summary["status"] = "passed" if passed else "failed"
            summary["native_validated"] = passed
            return 0 if passed else 1
    finally:
        (output/"summary.json").write_text(json.dumps(summary,indent=2)+"\n",encoding="utf-8")
        print(f"Report: {output/'summary.json'}")

if __name__ == "__main__":
    sys.exit(main())
