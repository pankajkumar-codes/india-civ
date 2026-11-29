"""Real river centre-lines for the 3D view (data/rivers3d.json).

Source: Natural Earth 10m rivers and lake centre-lines (public domain), clipped to the map extent and simplified
to ~150 m. `w` is a width class from Natural Earth's scalerank (0 = largest rivers). The 2D map keeps its
hex-edge rivers (world.json); the 3D terrain uses these true courses.
Run: python3 pipeline/build_rivers3d.py
"""
import json, os
from shapely.geometry import LineString

HERE = os.path.dirname(__file__)
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, "cache", "ne", "ne_10m_rivers_lake_centerlines.geojson")


def main():
    d = json.load(open(SRC))
    out = []
    for f in d["features"]:
        g = f["geometry"]
        if not g:
            continue
        p = f["properties"]
        if p.get("featurecla") not in ("River", "Lake Centerline", "Lake Centerline (Intermittent)", "River (Intermittent)", None) and "River" not in str(p.get("featurecla")):
            continue
        lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
        sr = p.get("scalerank", 9)
        w = 0 if sr <= 2 else 1 if sr <= 5 else 2
        for l in lines:
            pts = [(x, y) for x, y, *_ in l if 66.5 <= x <= 99 and 5 <= y <= 38]
            if len(pts) < 2:
                continue
            ls = LineString(pts).simplify(0.0015)
            flat = []
            for x, y in ls.coords:
                flat += [round(x, 4), round(y, 4)]
            out.append({"n": p.get("name") or "", "w": w, "p": flat})
    json.dump({"source": "Natural Earth 10m rivers and lake centerlines (public domain)", "lines": out},
              open(os.path.join(ROOT, "data", "rivers3d.json"), "w"), separators=(",", ":"), ensure_ascii=False)
    print(len(out), "lines", round(os.path.getsize(os.path.join(ROOT, "data", "rivers3d.json")) / 1e3), "kB")


if __name__ == "__main__":
    main()
