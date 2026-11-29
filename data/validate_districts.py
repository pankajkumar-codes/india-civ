"""Validate data/districts.json, data/sources.json and the district layer of data/world.json.

Run: python3 data/validate_districts.py        (exit code 1 on errors)
Needs shapely + pyshp and the DataMeet state boundaries in pipeline/cache/datameet (python3 pipeline/build_world.py
downloads them).
"""
import base64, json, os, re, sys, unicodedata
from collections import Counter

import numpy as np
import shapefile
import shapely
from shapely.geometry import Point, shape
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
from build_world import STATE_IDS  # noqa: E402  (DataMeet name -> (id, name))

# Expected number of current districts per state/UT (as of Nov 2026, from state notifications; boundaries frozen for
# Census 2027 since 31 Dec 2025). Total 792 on the repo's counting.
# Differences from the boundary source are explained in EXPECTED_NOTE.
EXPECTED = {
    "AN": 3, "AP": 28, "AR": 28, "AS": 35, "BR": 38, "CH": 1, "CT": 33, "DH": 3, "DL": 13, "GA": 3, "GJ": 34,
    "HR": 23, "HP": 12, "JK": 20, "JH": 24, "KA": 31, "KL": 14, "LA": 7, "LD": 1, "MP": 55, "MH": 36, "MN": 16,
    "ML": 12, "MZ": 11, "NL": 17, "OR": 30, "PY": 4, "PB": 23, "RJ": 41, "SK": 6, "TN": 38, "TG": 33, "TR": 8,
    "UP": 75, "UT": 13, "WB": 23,
}
EXPECTED_NOTE = {
    "AS": "Bajali, Biswanath, Hojai and Tamulpur were merged on 31 Dec 2022 and restored on 25 Aug 2023",
    "HR": "Hansi (effective 22 Dec 2025) is point-only",
    "LA": "five districts notified 29 Apr 2026; Changthang is point-only",
    "AR": "Itanagar Capital Complex is point-only",
    "PY": "Mahe and Yanam are point-only (no OSM polygon)",
}

CENSUS_KEYS = {"population": int, "male": int, "female": int, "literacy": (int, float), "sexRatio": int,
               "urbanPct": (int, float), "density": int, "scPct": (int, float), "stPct": (int, float),
               "households": int, "workersPct": (int, float), "childSexRatio": int, "religion": dict}

errors, warnings = [], []


def err(m):
    errors.append(m)


def kebab(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def load_states():
    r = shapefile.Reader(os.path.join(ROOT, "pipeline", "cache", "datameet", "Admin2"))
    out = {}
    for sr in r.shapeRecords():
        out[STATE_IDS[sr.record[0]][0]] = shapely.make_valid(shape(sr.shape.__geo_interface__))
    return out


def num(v, lo, hi, what):
    if not isinstance(v, (int, float)) or not (lo <= v <= hi):
        err(f"{what}: {v!r} not in [{lo}, {hi}]")


def main():
    D = json.load(open(os.path.join(HERE, "districts.json"), encoding="utf-8"))
    state_ids = {s["id"] for s in json.load(open(os.path.join(HERE, "states.json")))}
    ids = [d.get("id") for d in D]
    dup = [k for k, v in Counter(ids).items() if v > 1]
    if dup:
        err(f"duplicate ids: {dup}")
    idset = set(ids)
    byid = {d["id"]: d for d in D}

    # ---------------- schema
    allowed = {"id", "name", "state", "hq", "lat", "lon", "formed", "parent", "areaKm2", "census2011", "nfhs5",
               "economy", "notes", "dataNote"}
    for d in D:
        i = d.get("id", "?")
        for k in ("id", "name", "state"):
            if not isinstance(d.get(k), str) or not d[k]:
                err(f"{i}: missing/invalid {k}")
        extra = set(d) - allowed
        if extra:
            err(f"{i}: unknown fields {extra}")
        if d.get("state") not in state_ids:
            err(f"{i}: unknown state {d.get('state')}")
        if i != f"{d['state'].lower()}-{kebab(d['name'])}":
            err(f"{i}: id does not match '<state>-<kebab(name)>'")
        for k in ("lat", "lon"):
            if not isinstance(d.get(k), (int, float)):
                err(f"{i}: {k} missing")
        if "hq" in d and not isinstance(d["hq"], str):
            err(f"{i}: hq not a string")
        f = d.get("formed")
        if f is not None and not (f == "pre-2011" or re.fullmatch(r"(19|20)\d\d", f)):
            err(f"{i}: formed {f!r}")
        if f and f != "pre-2011" and "census2011" in d:
            err(f"{i}: post-2011 district carries census2011")
        if "parent" in d:
            p = byid.get(d["parent"])
            if not p:
                err(f"{i}: parent {d['parent']} unknown")
            elif p["state"] != d["state"]:
                err(f"{i}: parent in another state")
            if "dataNote" not in d:
                err(f"{i}: has parent but no dataNote")
        if "areaKm2" in d:
            num(d["areaKm2"], 1, 60000, f"{i}.areaKm2")
        c = d.get("census2011")
        if c is not None:
            for k, v in c.items():
                if k not in CENSUS_KEYS or not isinstance(v, CENSUS_KEYS[k]):
                    err(f"{i}: census2011.{k} invalid ({v!r})")
            num(c.get("population"), 5000, 12_000_000, f"{i}.population")
            if c.get("male", 0) + c.get("female", 0) != c["population"]:
                err(f"{i}: male+female != population")
            num(c.get("literacy"), 30, 100, f"{i}.literacy")
            num(c.get("sexRatio"), 500, 1200, f"{i}.sexRatio")
            num(c.get("childSexRatio"), 700, 1100, f"{i}.childSexRatio")
            num(c.get("urbanPct"), 0, 100, f"{i}.urbanPct")
            for k in ("scPct", "stPct", "workersPct"):
                num(c.get(k), 0, 100, f"{i}.{k}")
            if "religion" in c and abs(sum(c["religion"].values()) - 100) > 0.2:
                err(f"{i}: religion sums to {sum(c['religion'].values()):.2f}")
        n = d.get("nfhs5")
        if n is not None:
            for k, v in n.items():
                if not re.fullmatch(r"[a-z0-9_]+", k) or not isinstance(v, (int, float)):
                    err(f"{i}: nfhs5.{k}={v!r}")
                elif k.startswith("sex_ratio"):
                    num(v, 600, 1600, f"{i}.nfhs5.{k}")  # small-sample SRB values can be extreme
                else:
                    num(v, 0, 100, f"{i}.nfhs5.{k}")
        e = d.get("economy")
        if e is not None:
            for k in ("mainCrops", "industries"):
                if k in e and not (isinstance(e[k], list) and all(isinstance(x, str) and x for x in e[k])):
                    err(f"{i}: economy.{k}")
        if "notes" in d and not (isinstance(d["notes"], list) and all(isinstance(x, str) and x for x in d["notes"])):
            err(f"{i}: notes")

    # ---------------- coordinates: inside India and inside own state
    states = load_states()
    india = unary_union(list(states.values()))
    tol_km = 3.0
    outside = []
    for d in D:
        p = Point(d["lon"], d["lat"])
        if india.distance(p) * 105 > tol_km:
            err(f"{d['id']}: ({d['lat']}, {d['lon']}) is outside India")
        dkm = states[d["state"]].distance(p) * 105
        if dkm > tol_km:
            err(f"{d['id']}: ({d['lat']}, {d['lon']}) is {dkm:.1f} km outside {d['state']}")
        elif dkm > 0:
            outside.append(f"{d['id']} ({dkm:.1f} km)")
    if outside:
        warnings.append(f"{len(outside)} points within {tol_km} km outside their state polygon "
                        f"(coast/boundary generalisation): {', '.join(outside)}")

    # ---------------- world.json district layer
    W = json.load(open(os.path.join(HERE, "world.json")))
    wd = W.get("districts")
    if [x["id"] for x in wd or []] != ids:
        err("world.json districts[] ids/order differ from districts.json")
    else:
        for x, d in zip(wd, D):
            if x["name"] != d["name"] or x["state"] != d["state"]:
                err(f"world.json districts entry mismatch for {d['id']}")
        cell_d = np.frombuffer(base64.b64decode(W["district"]), "<u2")
        cell_s = np.frombuffer(base64.b64decode(W["state"]), np.uint8)
        sids = [s["id"] for s in W["states"]]
        if cell_d.size != cell_s.size:
            err("world.json district array has the wrong length")
        cnt = Counter(cell_d[cell_d > 0].tolist())
        if max(cnt) > len(D):
            err("world.json district index out of range")
        for k, d in enumerate(D):
            cells = cell_d == k + 1
            if cells.any() and not all(sids[s - 1] == d["state"] for s in np.unique(cell_s[cells])):
                err(f"{d['id']}: has cells outside its state")
            if cnt[k + 1] == 0 and "shown as a point" not in d.get("dataNote", ""):
                err(f"{d['id']}: no map cell and no 'shown as a point' note")
        if ((cell_d > 0) & (cell_s == 0)).any():
            err("district assigned to a non-India cell")
        nb = sum(1 for b in W["borders"] if b["kind"] == "district")
        print(f"world.json: {os.path.getsize(os.path.join(HERE, 'world.json'))/1e6:.2f} MB, "
              f"{int((cell_d > 0).sum())} cells with a district, {sum(1 for k in range(len(D)) if cnt[k+1])} districts "
              f"with cells, {nb} district border polylines")

    # ---------------- sources.json
    S = json.load(open(os.path.join(HERE, "sources.json"), encoding="utf-8"))
    for s in S:
        if not all(isinstance(s.get(k), str) and s[k] for k in ("dataset", "source", "vintage")):
            err(f"sources.json entry invalid: {s}")
        if set(s) - {"dataset", "source", "vintage", "url", "license"}:
            err(f"sources.json unknown fields: {s}")
    if len({s["dataset"] for s in S}) != len(S):
        err("sources.json duplicate dataset names")

    # ---------------- per-state table
    by = Counter(d["state"] for d in D)
    cen = Counter(d["state"] for d in D if "census2011" in d)
    nf = Counter(d["state"] for d in D if "nfhs5" in d)
    new = Counter(d["state"] for d in D if d.get("formed") not in (None, "pre-2011") or "parent" in d)
    print(f"\n{'state':6}{'have':>6}{'expect':>8}{'new':>6}{'census':>8}{'nfhs5':>7}  note")
    for st in sorted(EXPECTED):
        flag = "" if by[st] == EXPECTED[st] else "  <-- differs"
        print(f"{st:6}{by[st]:6}{EXPECTED[st]:8}{new[st]:6}{cen[st]:8}{nf[st]:7}  {EXPECTED_NOTE.get(st, '')}{flag}")
        if by[st] != EXPECTED[st]:
            warnings.append(f"{st}: {by[st]} districts, expected {EXPECTED[st]}")
    print(f"{'total':6}{len(D):6}{sum(EXPECTED.values()):8}{sum(new.values()):6}{sum(cen.values()):8}{sum(nf.values()):7}")
    n = len(D)
    pct = lambda k: f"{sum(1 for d in D if k in d)} ({100*sum(1 for d in D if k in d)/n:.0f}%)"
    print(f"\ncoverage: census2011 {pct('census2011')}, nfhs5 {pct('nfhs5')}, notes {pct('notes')}, "
          f"economy {pct('economy')}, hq {pct('hq')}, areaKm2 {pct('areaKm2')}, dataNote {pct('dataNote')}")
    pop = sum(d["census2011"]["population"] for d in D if "census2011" in d)
    print(f"census2011 population total: {pop:,} (India 2011: 1,210,854,977)")
    if pop != 1210854977:
        err("census2011 populations do not sum to India's 2011 total (a 2011 district is missing or doubled)")

    for w in warnings:
        print("WARN:", w)
    for e in errors:
        print("ERROR:", e)
    print(f"\n{len(errors)} errors, {len(warnings)} warnings")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
