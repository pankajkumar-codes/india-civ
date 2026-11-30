"""Build the road network layer (data/roadnet.json) from OpenStreetMap.

Input: pipeline/cache/osm/ways.jsonl from pipeline/extract_osm.py (Geofabrik India extract, ODbL).
Classes (c):
  0 "nh"  National Highways: highway=motorway or trunk, or a ref with "NH" / "NE" (national expressway)
  1 "sh"  State Highways: a ref with "SH", or highway=primary
  2 "mdr" Major district roads: highway=secondary
Each class is merged into continuous lines (shapely line_merge), simplified (NH 250 m, SH 350 m, MDR 500 m) and
quantised to 0.001 degree (~100 m). Lines are stored delta-encoded to keep the file small:
  p = [lon0*1000, lat0*1000, dlon1, dlat1, dlon2, dlat2, ...] (integers).
Carriageways mapped as two one-way ways collapse onto one line after simplification and de-duplication.

Run: python3 pipeline/build_roads.py
"""
import json, math, os, re
from collections import defaultdict

import shapely
from shapely.geometry import LineString, MultiLineString

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
WAYS = os.path.join(HERE, "cache", "osm", "ways.jsonl")
META = os.path.join(HERE, "cache", "osm", "meta.json")
OUT = os.path.join(ROOT, "data", "roadnet.json")
CLASSES = ["nh", "sh", "mdr"]
TOL_KM = [0.25, 0.35, 0.5]
Q = 1000  # quantisation: 0.001 degree
MIN_KM = [1.0, 2.0, 3.0]  # drop stubs shorter than this after merging


def classify(k, t):
    ref = (t.get("ref", "") + ";" + t.get("nat_ref", "")).upper()
    if k in ("motorway", "trunk") or re.search(r"\bN[HE][- ]?\d", ref):
        return 0
    if re.search(r"\bSH[- ]?\d", ref) or k == "primary":
        return 1
    if k == "secondary":
        return 2
    return None


def km_len(coords):
    s = 0.0
    for (x0, y0), (x1, y1) in zip(coords, coords[1:]):
        s += math.hypot((x1 - x0) * 111.32 * math.cos(math.radians((y0 + y1) / 2)), (y1 - y0) * 110.57)
    return s


def main():
    lines = defaultdict(list)
    with open(WAYS, encoding="utf-8") as f:
        for row in f:
            w = json.loads(row)
            c = classify(w["k"], w["t"])
            if c is None:
                continue
            p = w["p"]
            lines[c].append(LineString(list(zip(p[0::2], p[1::2]))))
    out_lines, kms, seen = [], [0.0, 0.0, 0.0], set()
    for c in range(3):
        merged = shapely.line_merge(MultiLineString(lines[c]))
        geoms = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
        tol = TOL_KM[c] / 105
        for g in sorted(geoms, key=lambda g: -g.length):
            g = g.simplify(tol, preserve_topology=False)
            q = []
            for x, y in g.coords:
                pt = (round(x * Q), round(y * Q))
                if not q or q[-1] != pt:
                    q.append(pt)
            if len(q) < 2:
                continue
            # a second carriageway of a divided road quantises onto (nearly) the same points: skip it when most of
            # its points fall within ~300 m of a line already kept (this or a higher class)
            cells = [(x // 3, y // 3) for x, y in q]  # ~300 m cells
            hits = sum(1 for cl in cells if cl in seen)
            if hits > 0.7 * len(q):
                continue
            km = km_len([(x / Q, y / Q) for x, y in q])
            if km < MIN_KM[c]:
                continue
            seen.update((cx + dx, cy + dy) for cx, cy in cells for dx in (-1, 0, 1) for dy in (-1, 0, 1))
            enc = [q[0][0], q[0][1]]
            for (x0, y0), (x1, y1) in zip(q, q[1:]):
                enc += [x1 - x0, y1 - y0]
            out_lines.append({"c": c, "p": enc})
            kms[c] += km
    stamp = json.load(open(META)).get("osmTimestamp", "") if os.path.exists(META) else ""
    out = {"source": f"OpenStreetMap, Geofabrik India extract ({stamp[:10]})",
           "license": "(c) OpenStreetMap contributors, ODbL 1.0",
           "date": stamp[:10], "classes": CLASSES, "q": Q,
           "km": [round(k) for k in kms], "lines": out_lines}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"roadnet: {len(out_lines)} lines, km nh {kms[0]:.0f} sh {kms[1]:.0f} mdr {kms[2]:.0f}; "
          f"{os.path.getsize(OUT) / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
