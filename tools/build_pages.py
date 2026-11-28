"""Copy an explicit allowlist into a new GitHub Pages artifact directory."""
import sys
import shutil
from pathlib import Path
root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
if out.exists():
    raise SystemExit("output directory must be new")
out.mkdir(parents=True)
files = ["photo-world.html", "village.html", "immersive-photo.html", "photo-map.html", "photo-map.css", "index.html", "native.html", "three.html", "globe.html", "reality.html", "local-splat.html", "capture.html", "style.css", "geo.mjs", "app.mjs", "globe.mjs"]
files += [str(p.relative_to(root)) for folder in ("native", "reality") for p in (root / folder).iterdir() if p.suffix in (".mjs", ".css") and p.is_file()]
for name in files:
    src = root / name
    if not src.is_file() or src.is_symlink():
        raise SystemExit("invalid public file: " + name)
    dest = out / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dest)
(out / ".nojekyll").touch()
print(f"Prepared {len(files)} public files; excluded tests, tools, repository metadata and configuration.")
