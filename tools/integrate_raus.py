#!/usr/bin/env python3
"""Install the V19 static engine alongside an unmodified RAUS engine."""
import argparse, subprocess, sys, shutil
from pathlib import Path
SOURCE = Path(__file__).resolve().parents[1]
UPSTREAM = "bd1b25ad29535f66c4ed0b9edf86f9d47b29dbf4"
BRANCH = "integration/niko-reality-v19"
ANCHOR = '          <ControlsBar mode={mode} onMode={onMode} time={time} onTime={onTime} weatherLabel={hud?.weatherLabel} onHelp={() => setHelp(true)} />'
INSERT = '''
          {hud && Number.isFinite(hud.lat) && Number.isFinite(hud.lon) && (
            <a
              data-testid="niko-reality-v19"
              className="self-end rounded-xl border border-emerald-400/40 bg-slate-950/85 px-3 py-2 text-xs font-medium text-emerald-200 shadow-xl hover:bg-slate-800"
              href={import.meta.env.BASE_URL + "niko-reality/native.html?" + new URLSearchParams({
                lat: String(hud.lat), lon: String(hud.lon), heading: String(hud.heading),
                mode: mode === "fly" ? "fly" : "walk",
              }).toString()}
              target="_blank"
              rel="noopener noreferrer"
              title="Ouvrir NIKO Reality V19 à la position actuelle dans un autre onglet"
            >
              Reality V19 · Studio Niko
            </a>
          )}'''
def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args], text=True).strip()
def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--raus", required=True, type=Path)
    p.add_argument("--apply", action="store_true", help="Create branch and stage no files; default is dry run")
    a = p.parse_args()
    root = a.raus.resolve()
    if Path(git(root, "rev-parse", "--show-toplevel")).resolve() != root:
        p.error("select the RAUS repository root")
    if git(root, "status", "--porcelain"):
        p.error("working tree is not clean; commit or stash your changes first")
    if git(root, "rev-parse", "HEAD") != UPSTREAM:
        p.error("unsupported RAUS revision; review integration against the new upstream revision")
    explorer = root / "frontend/src/pages/Explorer.tsx"
    dest = root / "frontend/public/niko-reality"
    if dest.exists() or git(root, "branch", "--list", BRANCH):
        p.error("destination or integration branch already exists")
    original = explorer.read_text(encoding="utf-8")
    if original.count(ANCHOR) != 1:
        p.error("unexpected Explorer.tsx layout; no modifications made")
    files = ["index.html","native.html","three.html","globe.html","reality.html","local-splat.html","capture.html","style.css","geo.mjs","app.mjs","globe.mjs"]
    files += [str(x.relative_to(SOURCE)) for d in ("native","reality") for x in (SOURCE/d).iterdir() if x.is_file() and x.suffix in (".mjs",".css")]
    for f in files:
        if not (SOURCE/f).is_file():
            p.error("missing source: "+f)
    print(f"RAUS {UPSTREAM}; {len(files)} static assets; new branch {BRANCH}")
    if not a.apply:
        print("Dry run OK. Re-run with --apply to create the branch.")
        return
    subprocess.run(["git","-C",str(root),"switch","-c",BRANCH],check=True)
    for f in files:
        target = dest/f
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(SOURCE/f,target)
    explorer.write_text(original.replace(ANCHOR,ANCHOR+INSERT),encoding="utf-8")
    (dest/"INTEGRATION.txt").write_text("NIKO Reality V19 — Studio Niko Design\nBasé sur RAUS — Réseau Actif d'Utilité Sociale — https://www.lechasseur.art\nCode RAUS original et licence MIT conservés dans le dépôt hôte.\nMoteur optionnel indépendant; aucune fusion de moteurs ni import de photos Google.\nSource: https://github.com/Nikoju1977/RAUS-Earth-Street\n",encoding="utf-8")
    print("Integration files ready; inspect git diff and git status, run frontend build, then commit.")
if __name__ == "__main__":
    try: main()
    except (OSError,subprocess.CalledProcessError) as e:
        print("Integration failed:",e,file=sys.stderr);sys.exit(1)
