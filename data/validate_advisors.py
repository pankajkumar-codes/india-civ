#!/usr/bin/env python3
"""Validate the advisor datasets (indicators.json, military.json, hazards.json, commerce.json,
and the advisor entries of sources.json) against src/core/types.ts.

Usage: python3 data/validate_advisors.py   (exit 1 on errors; warnings are informational)
"""
import json, os, re, sys, math

HERE = os.path.dirname(os.path.abspath(__file__))
errors, warnings = [], []
err = errors.append; warn = warnings.append

def load(name):
    with open(os.path.join(HERE, name), encoding="utf-8") as f:
        return json.load(f)

STATES = {s["id"] for s in load("states.json")}
cj = load("cities.json"); CITIES = {c["id"]: c for c in (cj if isinstance(cj, list) else cj["cities"])}
THEMES = {"economy", "prosperity", "commerce", "energy", "people", "knowledge", "culture", "land", "military", "health", "hazards"}
ID = re.compile(r"^[a-z0-9]+([_-][a-z0-9]+)*$")
LON, LAT = (68.0, 97.5), (6.0, 37.5)   # India bbox incl. A&N and Lakshadweep

def num(x): return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)
def nonempty(x): return isinstance(x, str) and x.strip() != ""
def in_bbox(lat, lon): return num(lat) and num(lon) and LAT[0] <= lat <= LAT[1] and LON[0] <= lon <= LON[1]

def check_keys(obj, where, required, optional=()):
    if not isinstance(obj, dict): err(f"{where}: not an object"); return False
    for k in required:
        if k not in obj: err(f"{where}: missing '{k}'")
    for k in obj:
        if k not in required and k not in optional: err(f"{where}: unexpected key '{k}'")
    return True

def unique_ids(items, where):
    seen = set()
    for i, it in enumerate(items):
        iid = it.get("id") if isinstance(it, dict) else None
        if not nonempty(iid) or not ID.match(iid): err(f"{where}[{i}]: bad id {iid!r}")
        elif iid in seen: err(f"{where}: duplicate id {iid}")
        seen.add(iid)

# ---------------------------------------------------------------- indicators.json
# Provenance fields (data/gen/provenance.py). Every indicator must say how its values were obtained; an indicator
# whose latestRelease (a newer edition named in the Nov 2026 audit) is not adopted is reported as stale.
PROV_KEYS = ["sourceUrl", "tableRef", "provenance", "retrieved", "latestRelease"]
STALE = []
def check_prov(x, w):
    if x.get("provenance") not in ("memory", "derived", "fetched"): err(f"{w}: provenance must be memory|derived|fetched")
    if "sourceUrl" in x and not (isinstance(x["sourceUrl"], str) and x["sourceUrl"].startswith("http")): err(f"{w}: bad sourceUrl")
    if "retrieved" in x and not re.match(r"^\d{4}-\d{2}-\d{2}$", str(x["retrieved"])): err(f"{w}: retrieved must be an ISO date")
    if x.get("provenance") == "fetched" and "retrieved" not in x: err(f"{w}: fetched values need a retrieved date")
    lr = x.get("latestRelease")
    if lr is not None:
        if not isinstance(lr, dict) or not nonempty(lr.get("name")) or not str(lr.get("url", "")).startswith("http"):
            err(f"{w}: latestRelease needs name and url")
        elif not lr.get("adopted"):
            STALE.append(f"{w}: vintage {x.get('vintage')} is older than {lr['name']} ({lr.get('released', '?')})")
ind = load("indicators.json")
check_keys(ind, "indicators.json", ["indicators", "breakdowns"])
I = ind.get("indicators", []); B = ind.get("breakdowns", [])
unique_ids(I, "indicators"); unique_ids(B, "breakdowns")
for x in I:
    w = f"indicator {x.get('id')}"
    if not check_keys(x, w, ["id", "label", "theme", "unit", "level", "description", "source", "vintage", "values"], ["higherIsBetter", "nationalTotal"] + PROV_KEYS): continue
    if "nationalTotal" in x and not (isinstance(x["nationalTotal"], int) and x["nationalTotal"] > 0): err(f"{w}: nationalTotal must be a positive whole number (India-wide total where state values double-count, #87)")
    check_prov(x, w)
    for k in ("label", "unit", "description", "source", "vintage"):
        if not nonempty(x[k]): err(f"{w}: empty {k}")
    if x["theme"] not in THEMES: err(f"{w}: bad theme {x['theme']}")
    if x["level"] != "state": err(f"{w}: level must be 'state' here")
    if "higherIsBetter" in x and not isinstance(x["higherIsBetter"], bool): err(f"{w}: higherIsBetter not bool")
    vals = x["values"]
    if not isinstance(vals, dict) or not vals: err(f"{w}: empty values"); continue
    for k, v in vals.items():
        if k not in STATES: err(f"{w}: unknown state id {k}")
        if not num(v): err(f"{w}: non-numeric value for {k}: {v!r}")
    if len(vals) < 5: warn(f"{w}: only {len(vals)} states")
    if x["unit"].startswith("%") and "growth" not in x["id"] and any(num(v) and not (0 <= v <= 100) for v in vals.values()):
        err(f"{w}: percentage outside 0–100")
    if "approx" not in x["description"].lower() and len(vals) < len(STATES) and x["id"] not in ():
        pass  # partial coverage is allowed (missing = no published figure)
for b in B:
    w = f"breakdown {b.get('id')}"
    if not check_keys(b, w, ["id", "label", "theme", "level", "source", "vintage", "unit", "categories", "values"], PROV_KEYS): continue
    check_prov(b, w)
    if b["theme"] not in THEMES: err(f"{w}: bad theme")
    if b["level"] not in ("state", "national"): err(f"{w}: bad level")
    cats = b["categories"]
    if not isinstance(cats, list) or len(cats) < 2: err(f"{w}: needs ≥2 categories")
    for k, arr in b["values"].items():
        if k != "IN" and k not in STATES: err(f"{w}: unknown key {k}")
        if not isinstance(arr, list) or len(arr) != len(cats): err(f"{w}: {k} length != categories"); continue
        if any(not num(v) or v < 0 for v in arr): err(f"{w}: {k} has bad numbers")
        if b["unit"] == "%" and abs(sum(arr) - 100) > 1.5: err(f"{w}: {k} shares sum to {sum(arr)}")

# ---------------------------------------------------------------- military.json
BRANCH = {"army", "navy", "air-force", "joint", "coast-guard", "paramilitary", "defence-industry", "research"}
M = load("military.json")
if not isinstance(M, list): err("military.json: not an array"); M = []
unique_ids(M, "military")
seen_ll = {}
for m in M:
    w = f"military {m.get('id')}"
    if not check_keys(m, w, ["id", "name", "branch", "kind", "lat", "lon"], ["blurb"]): continue
    if m["branch"] not in BRANCH: err(f"{w}: bad branch")
    if not nonempty(m["name"]) or not nonempty(m["kind"]): err(f"{w}: empty name/kind")
    if not in_bbox(m["lat"], m["lon"]): err(f"{w}: coords outside India bbox")
    ll = (round(m["lat"], 3), round(m["lon"], 3))
    if ll in seen_ll: warn(f"{w}: same coords as {seen_ll[ll]}")
    seen_ll[ll] = m["id"]

# ---------------------------------------------------------------- hazards.json
HK = {"earthquake", "cyclone", "flood", "drought", "landslide", "heatwave"}
H = load("hazards.json"); check_keys(H, "hazards.json", ["zones", "events"])
Zs, Es = H.get("zones", []), H.get("events", [])
unique_ids(Zs, "hazard zones"); unique_ids(Es, "hazard events")

def signed_area(p):
    return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(p, p[1:] + p[:1])) / 2

def seg_x(a, b, c, d):
    def o(p, q, r): return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return o(a, b, c) * o(a, b, d) < 0 and o(c, d, a) * o(c, d, b) < 0

for z in Zs:
    w = f"zone {z.get('id')}"
    if not check_keys(z, w, ["id", "kind", "label", "severity", "polygon"]): continue
    if z["kind"] not in HK: err(f"{w}: bad kind")
    if z["severity"] not in (1, 2, 3, 4, 5): err(f"{w}: bad severity")
    p = z["polygon"]
    if not isinstance(p, list) or not (10 <= len(p) <= 40): err(f"{w}: {len(p)} vertices (want 10–40)"); continue
    if any(not (isinstance(q, list) and len(q) == 2 and num(q[0]) and num(q[1])) for q in p): err(f"{w}: bad vertex"); continue
    if any(not in_bbox(q[1], q[0]) for q in p): err(f"{w}: vertex outside India bbox (or lat/lon swapped)")
    if p[0] == p[-1]: err(f"{w}: ring should be open (first != last)")
    a = signed_area(p)
    if a <= 0: err(f"{w}: polygon not counter-clockwise (signed area {a:.2f})")
    if abs(a) < 0.05: err(f"{w}: degenerate polygon")
    n = len(p); bad = 0
    for i in range(n):
        for j in range(i + 2, n):
            if i == 0 and j == n - 1: continue
            if seg_x(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n]): bad += 1
    if bad: warn(f"{w}: {bad} self-intersecting edge pair(s) (rough polygon)")
for e in Es:
    w = f"event {e.get('id')}"
    if not check_keys(e, w, ["id", "kind", "name", "year", "lat", "lon", "blurb"], ["deaths"]): continue
    if not isinstance(e["year"], int) or not (1800 <= e["year"] <= 2026): err(f"{w}: bad year")
    if not in_bbox(e["lat"], e["lon"]): err(f"{w}: coords outside bbox")
    if "deaths" in e and (not isinstance(e["deaths"], int) or e["deaths"] < 0): err(f"{w}: bad deaths")
    if not nonempty(e["blurb"]): err(f"{w}: empty blurb")

# ---------------------------------------------------------------- commerce.json
C = load("commerce.json"); check_keys(C, "commerce.json", ["freight", "traffic"])
F, T = C.get("freight", []), C.get("traffic", [])
unique_ids(F, "freight"); unique_ids(T, "traffic")
for f in F:
    w = f"freight {f.get('id')}"
    if not check_keys(f, w, ["id", "kind", "name", "cities"], ["volume", "vintage"]): continue
    if f["kind"] not in {"rail-dfc", "rail", "road", "waterway", "coastal"}: err(f"{w}: bad kind")
    cs = f["cities"]
    if not isinstance(cs, list) or len(cs) < 2: err(f"{w}: needs ≥2 cities"); continue
    for c in cs:
        if c not in CITIES: err(f"{w}: unknown city id {c}")
    for a, b in zip(cs, cs[1:]):
        if a == b: err(f"{w}: repeated consecutive city {a}")
        if a in CITIES and b in CITIES:
            d = math.hypot(CITIES[a]["lat"] - CITIES[b]["lat"], CITIES[a]["lon"] - CITIES[b]["lon"])
            if d > 9 and f["kind"] != "coastal": warn(f"{w}: long hop {a}->{b} ({d:.1f}°)")
for t in T:
    w = f"traffic {t.get('id')}"
    if not check_keys(t, w, ["id", "kind", "name", "lat", "lon", "value", "unit", "vintage"]): continue
    if t["kind"] not in ("port", "airport"): err(f"{w}: bad kind")
    if not in_bbox(t["lat"], t["lon"]): err(f"{w}: coords outside bbox")
    if not num(t["value"]) or t["value"] <= 0: err(f"{w}: bad value")
    exp = "million tonnes" if t["kind"] == "port" else "million passengers"
    if t["unit"] != exp: err(f"{w}: unit should be '{exp}'")

# ---------------------------------------------------------------- sources.json
sp = os.path.join(HERE, "sources.json")
if os.path.exists(sp):
    S = load("sources.json")
    if not isinstance(S, list): err("sources.json: not an array")
    else:
        for i, s in enumerate(S):
            check_keys(s, f"sources[{i}]", ["dataset", "source", "vintage"], ["url", "license"])
        ds = {s.get("dataset") for s in S if isinstance(s, dict)}
        for need in ("indicators.json", "military.json", "hazards.json", "commerce.json"):
            if not any(isinstance(d, str) and d.startswith(need) for d in ds): warn(f"sources.json: no entry for {need}")
else:
    warn("sources.json missing")

for m in STALE: warn("stale " + m)
print(f"indicators={len(I)} breakdowns={len(B)} military={len(M)} zones={len(Zs)} events={len(Es)} freight={len(F)} traffic={len(T)}")
for m in warnings: print("WARN ", m)
for m in errors: print("ERROR", m)
print(f"{len(errors)} errors, {len(warnings)} warnings")
sys.exit(1 if errors else 0)
