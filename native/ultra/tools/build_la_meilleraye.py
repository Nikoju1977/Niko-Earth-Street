"""Build the 4 km² La Meilleraye pilot around the public Place de l'Église stop."""
import argparse
from pathlib import Path
import shutil
import tempfile
from urllib.parse import urlencode

from global_sector import bbox_parts, build, fetch, projection
from osm_extract import read_extract

LAT, LON = 47.557725, -1.402069
SIZE, STEP, ZOOM = 2000, 10, 14
OSM = "https://api.openstreetmap.org/api/0.6/map"
PROJECT = Path(__file__).resolve().parents[1]
RUNTIME_FILES = ("survey.glb", "survey.source.json", "furniture.json", "traffic.json", "vegetation.json")

def download_extract(path):
    s, w, n, e = bbox_parts(projection(LAT, LON)[2], SIZE / 2 + 20)[0]
    # Round outwards by leaving several metres of extra margin.
    query = urlencode({"bbox": f"{w:.7f},{s:.7f},{e:.7f},{n:.7f}"})
    candidate = path.with_suffix(".tmp")
    try:
        candidate.write_bytes(fetch(f"{OSM}?{query}"))
        read_extract(candidate)
        candidate.replace(path)
    finally:
        candidate.unlink(missing_ok=True)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=PROJECT / "assets")
    parser.add_argument("--cache", type=Path, default=PROJECT / ".pilot-cache")
    parser.add_argument("--osm-extract", type=Path, help="Local OSM 0.6 XML extract for the same sector")
    parser.add_argument("--offline", action="store_true", help="Never fetch OSM or elevation tiles")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    extract = args.osm_extract or args.cache / "la-meilleraye.osm"
    if not extract.is_file():
        if args.offline or args.osm_extract:
            parser.error("OSM extract missing; supply --osm-extract or populate the cache")
        download_extract(extract)
    with tempfile.TemporaryDirectory(prefix="la-meilleraye-") as work:
        staging = Path(work)
        info = build(staging, LAT, LON, SIZE, STEP, ZOOM, cache=args.cache,
                     osm_extract=extract, osm_provenance=OSM if not args.osm_extract else "user-supplied OSM XML extract",
                     offline=args.offline, drive_side="right", spawn_center=True)
        if info["synthetic"] or info["spawn_kind"] != "mapped_road" or not info["map_features"]["roads"]:
            raise RuntimeError("The sources did not produce a real drivable sector")
        args.out.mkdir(parents=True, exist_ok=True)
        for name in RUNTIME_FILES:
            temp = args.out / (name + ".tmp")
            shutil.copyfile(staging / name, temp)
            temp.replace(args.out / name)
        print(f"La Meilleraye: {info['map_features']['roads']} road segments, "
              f"{info['map_features']['buildings']} buildings, 4 km².")

if __name__ == "__main__":
    main()
