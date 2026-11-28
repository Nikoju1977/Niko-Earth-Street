#!/usr/bin/env python3
"""Local Nerfstudio pipeline. Never installs dependencies or uploads media."""
import argparse, json, shutil, subprocess, sys
from pathlib import Path

def run(argv):
    print("RUN", subprocess.list2cmdline([str(x) for x in argv]), flush=True)
    subprocess.run([str(x) for x in argv], check=True)

def commands(video, output, iterations):
    return [
        ["ns-process-data", "video", "--data", str(video), "--output-dir", str(output / "data")],
        ["ns-train", "splatfacto", "--data", str(output / "data"), "--output-dir", str(output / "training"), "--max-num-iterations", str(iterations), "--vis", "tensorboard"],
    ]

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--video", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    p.add_argument("--manifest", type=Path)
    p.add_argument("--iterations", type=int, default=30000)
    p.add_argument("--plan", action="store_true", help="Print planned commands without running or creating files")
    a = p.parse_args()
    video, output = a.video.resolve(), a.output.resolve()
    if not video.is_file():
        p.error("video file not found")
    if not 1000 <= a.iterations <= 100000:
        p.error("iterations must be between 1000 and 100000")
    if output.exists():
        p.error("choose a new output directory")
    manifest = None
    if a.manifest:
        manifest = json.loads(a.manifest.read_text(encoding="utf-8"))
        anchor = manifest.get("anchor", {})
        if manifest.get("schema") != "niko-capture-1" or not all(isinstance(anchor.get(k), (float, int)) and not isinstance(anchor[k], bool) and abs(anchor[k]) <= v for k,v in (("lat",85.05112878),("lon",180))):
            p.error("invalid capture manifest")
    cmds = commands(video, output, a.iterations)
    if a.plan:
        print(json.dumps({"commands":cmds,"export":["ns-export","gaussian-splat","--load-config","<generated config.yml>","--output-dir",str(output/"export")]}, indent=2))
        return
    missing = [x for x in ("ns-process-data","ns-train","ns-export","ffmpeg","colmap") if not shutil.which(x)]
    if missing:
        p.error("install required tools: " + ", ".join(missing))
    output.mkdir(parents=True, exist_ok=False)
    if manifest:
        (output/"capture.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding="utf-8")
    for cmd in cmds:
        run(cmd)
    configs = list((output/"training").rglob("config.yml"))
    if len(configs) != 1:
        raise RuntimeError("expected exactly one generated training config")
    run(["ns-export","gaussian-splat","--load-config",configs[0],"--output-dir",output/"export"])
    files = list((output/"export").glob("*.ply"))
    if not files or any(f.stat().st_size == 0 for f in files):
        raise RuntimeError("no valid nonempty PLY export found")
    print("PLY exported:", *files, sep="\n")
    print("Check viewer size/point limits. Capture anchor is metadata only.")
if __name__ == "__main__":
    try:
        main()
    except (OSError,ValueError,RuntimeError,subprocess.CalledProcessError) as e:
        print("FAILED:",e,file=sys.stderr)
        sys.exit(1)
