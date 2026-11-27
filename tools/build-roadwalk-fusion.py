#!/usr/bin/env python3
"""Build a unified, separately deployable RAUS source tree from pinned RoadWalk."""
from pathlib import Path
import argparse
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = "https://github.com/tpaulico-dotcom/raus.git"
REV = "bd1b25ad29535f66c4ed0b9edf86f9d47b29dbf4"

def run(*args, cwd=None):
    subprocess.run(args, cwd=cwd, check=True)

def replace_once(path, old, new):
    text = path.read_text(encoding="utf-8")
    if text.count(old) != 1:
        raise RuntimeError(f"Unexpected source layout: {path}")
    path.write_text(text.replace(old, new, 1), encoding="utf-8")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--build", action="store_true")
    args = parser.parse_args()
    out = args.output.resolve()
    if out.exists():
        raise SystemExit("Output already exists; choose an empty new path.")
    run("git", "init", str(out))
    run("git", "remote", "add", "origin", UPSTREAM, cwd=out)
    run("git", "fetch", "--depth=1", "origin", REV, cwd=out)
    run("git", "checkout", "--detach", "FETCH_HEAD", cwd=out)
    if subprocess.check_output(["git","rev-parse","HEAD"], cwd=out, text=True).strip() != REV:
        raise RuntimeError("Upstream revision mismatch")
    earth = out / "frontend/public/earth"
    earth.mkdir()
    for name in ("index.html","native.html","three.html","globe.html","capture.html",
                 "reality.html","local-splat.html","style.css","app.mjs","geo.mjs","globe.mjs",
                 "photo-map.html","photo-map.css","native","reality"):
        src = ROOT / name
        if src.is_dir():
            shutil.copytree(src, earth / name)
        else:
            shutil.copy2(src, earth / name)
    # Both entry pages use the same native module. Relative path retains same-origin API/navigation.
    for name in ("index.html", "native.html"):
        p = earth / name
        replace_once(p, '<button id="gps">Ma position</button>',
                     '<button id="roadwalk" type="button">RAUS · rues 3D</button><button id="gps">Ma position</button>')
    with (earth / "native/main.mjs").open("a", encoding="utf-8") as f:
        f.write("""
const roadwalkButton = document.getElementById('roadwalk');
if (roadwalkButton) roadwalkButton.onclick = () => {
  const [lat, lon] = position(origin, px, pz);
  const target = new URL('../../', location.href);
  target.searchParams.set('lat', String(lat));
  target.searchParams.set('lon', String(lon));
  location.assign(target.href);
};
""")
    explorer = out / "frontend/src/pages/Explorer.tsx"
    replace_once(explorer,
        'useState<{ lat: number; lon: number; label: string } | null>(null);',
        """useState<{ lat: number; lon: number; label: string } | null>(() => {
    const q = new URLSearchParams(window.location.search);
    const a = q.get("lat"), b = q.get("lon");
    if (a === null || b === null || !a.trim() || !b.trim()) return null;
    const lat = Number(a), lon = Number(b);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85.05112878 || Math.abs(lon) > 180) return null;
    return { lat, lon, label: lat.toFixed(5) + ", " + lon.toFixed(5) };
  });""")
    replace_once(explorer,
        'data-testid="france-3d-explorer-container">',
        '''data-testid="france-3d-explorer-container">
      <a data-testid="earth-fusion-switch"
        className="absolute bottom-24 left-3 z-[100] rounded-lg border border-cyan-300/50 bg-slate-950/90 px-3 py-2 text-sm text-white shadow"
        href={(() => {
          const u = new URL("/earth/index.html", window.location.origin);
          u.searchParams.set("view", "hybrid");
          const p = hud ?? origin;
          if (p) { u.searchParams.set("lat", String(p.lat)); u.searchParams.set("lon", String(p.lon)); }
          if (hud) u.searchParams.set("heading", String(hud.heading));
          return u.pathname + u.search;
        })()}>Hybride réel · Niko GEO</a>''')
    # Preserve the upstream legal notices and include an integration note.
    (out / "FUSION.md").write_text(
        "# RAUS Earth Fusion V26\n"
        "RAUS — Réseau Actif d'Utilité Sociale — https://www.lechasseur.art\n"
        "RoadWalk MIT upstream " + REV + "\n"
        "Niko GEO Real-time Facades V26 integration — Studio Niko Design.\n"
        "Two renderers, one site. Location is transferred both ways; heading is transferred to Niko only.\n"
        "Street geometry is reconstructed; satellite resolution depends on providers. No imagery is bundled.\n",
        encoding="utf-8")
    run("node", "--check", str(earth / "native/main.mjs"))
    if args.build:
        run("npm", "ci", cwd=out / "frontend")
        run("npm", "run", "build", cwd=out / "frontend")
        run("python3", "-m", "compileall", "-q", str(out / "backend"))
        if not (out / "frontend/dist/earth/index.html").is_file():
            raise RuntimeError("Integrated earth assets not emitted")
    print("Prepared:", out)

if __name__ == "__main__":
    main()
