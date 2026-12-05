"""Offline render worker. Requires explicitly provisioned Blender or Nerfstudio.
No provider API, no downloads, no billing. Run on a verified free allocation only."""
import argparse, json, os, re, shutil, subprocess, sys, time, uuid
from pathlib import Path

def validate(job):
    if not isinstance(job, dict) or job.get("version") != 1 or type(job.get("budgetEUR")) is not int or job["budgetEUR"] != 0:
        raise ValueError("Invalid protocol or budget")
    if job.get("provider") not in ("local", "kaggle-manual"):
        raise ValueError("Provider blocked")
    if job.get("kind") not in ("reconstruct", "cinematic"):
        raise ValueError("Invalid job kind")
    if not isinstance(job.get("dataset"), str) or not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}", job["dataset"]):
        raise ValueError("Invalid dataset")
    if type(job.get("minutes")) is not int or not 1 <= job["minutes"] <= 120:
        raise ValueError("Invalid runtime")
    if str(uuid.UUID(job["id"])) != job["id"]:
        raise ValueError("Invalid job id")
    if job.get("profile") != "ultra":
        raise ValueError("Invalid profile")

def run(job, inputs, outputs, dry_run=False):
    validate(job)
    source=(inputs/job["dataset"]).resolve()
    if not source.is_relative_to(inputs.resolve()) or not source.is_dir():
        raise ValueError("Dataset directory missing or outside input root")
    target=outputs/job["id"]
    if target.exists():
        raise ValueError("Job output already exists")
    if job["kind"]=="reconstruct":
        # Dataset contains calibrated Nerfstudio transforms.json and images.
        if not (source/"transforms.json").is_file():
            raise ValueError("Calibrated Nerfstudio dataset required")
        commands=[["ns-train","splatfacto","--data",str(source),"--output-dir",str(target),"--viewer.quit-on-train-completion","True","--max-num-iterations","30000"]]
    else:
        scene=(source/"scene.blend").resolve()
        if not scene.is_relative_to(source) or not scene.is_file():
            raise ValueError("Trusted scene.blend required")
        commands=[["blender","-b",str(scene),"-E","CYCLES","-o",str(target/"frame_"),"-F","PNG","-f","1"]]
    if dry_run:
        return {"status":"planned","commands":commands}
    for cmd in commands:
        if not shutil.which(cmd[0]):
            raise RuntimeError("Missing executable: "+cmd[0])
    target.mkdir(parents=True,exist_ok=False)
    started=time.monotonic()
    report={"id":job["id"],"status":"failed","budgetEUR":0}
    try:
        for cmd in commands:
            remaining=job["minutes"]*60-(time.monotonic()-started)
            if remaining <= 0: raise TimeoutError("Time limit exhausted")
            subprocess.run(cmd,check=True,timeout=remaining)
        artifacts=[str(p.relative_to(target)) for p in target.rglob("*") if p.is_file()]
        if not artifacts: raise RuntimeError("No outputs produced")
        report.update(status="completed",artifacts=artifacts)
    except (subprocess.SubprocessError,TimeoutError,RuntimeError) as exc:
        report["error"]=str(exc)
    finally:
        report["seconds"]=round(time.monotonic()-started,2)
        (target/"result.json").write_text(json.dumps(report,indent=2))
    return report

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("job",type=Path)
    parser.add_argument("--inputs",type=Path,required=True)
    parser.add_argument("--outputs",type=Path,required=True)
    parser.add_argument("--dry-run",action="store_true")
    args=parser.parse_args()
    result=run(json.loads(args.job.read_text()),args.inputs.resolve(),args.outputs.resolve(),args.dry_run)
    print(json.dumps(result,indent=2))
    return 0 if result["status"] in ("planned","completed") else 1

if __name__=="__main__":
    sys.exit(main())
