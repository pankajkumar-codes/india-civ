#!/usr/bin/env python3
"""Validate curated indiaciv datasets against src/core/types.ts contracts.

Usage: python3 data/validate.py      (exit code 1 on errors; warnings are informational)
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
errors, warnings = [], []
def err(m): errors.append(m)
def warn(m): warnings.append(m)

def load(name):
    with open(os.path.join(HERE, name), encoding="utf-8") as f:
        return json.load(f)

KEBAB = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
STATE_IDS = "AP AR AS BR CT GA GJ HR HP JH KA KL MP MH MN ML MZ NL OR PB RJ SK TN TG TR UP UT WB AN CH DH DL JK LA LD PY".split()
DISTRICT_TYPES = set("tech film finance port industry auto textile pharma university space military holy heritage government tourism agri mining energy steel petro diamond tea fishing aviation construction trade transport services".split())
WONDER_KINDS = {"monument", "temple", "fort", "natural", "modern"}
INFRA_KINDS = {"port", "airport", "power-coal", "power-hydro", "power-nuclear", "power-solar", "power-wind", "dam", "spaceport", "iit", "iim", "refinery"}
RESOURCE_KINDS = set("coal iron oil gas tea coffee spices cotton rice wheat sugarcane bauxite diamonds gold fish rubber jute uranium marble saffron apples mangoes salt silk".split())
ROUTE_KINDS = {"rail", "expressway", "air"}
YIELD_KEYS = ["food", "production", "gold", "science", "culture", "faith"]

# Rough state bounding boxes (minLat, maxLat, minLon, maxLon) with slack, for plausibility checks.
STATE_BBOX = {
 "AP": (12.6, 19.2, 76.7, 84.8), "AR": (26.6, 29.5, 91.5, 97.5), "AS": (24.1, 28.0, 89.7, 96.1), "BR": (24.2, 27.6, 83.3, 88.3),
 "CT": (17.7, 24.2, 80.2, 84.4), "GA": (14.8, 15.9, 73.6, 74.4), "GJ": (20.0, 24.8, 68.1, 74.5), "HR": (27.6, 31.0, 74.4, 77.6),
 "HP": (30.3, 33.3, 75.5, 79.0), "JH": (21.9, 25.4, 83.3, 87.9), "KA": (11.5, 18.5, 74.0, 78.6), "KL": (8.2, 12.8, 74.8, 77.5),
 "MP": (21.0, 26.9, 74.0, 82.9), "MH": (15.6, 22.1, 72.6, 80.9), "MN": (23.8, 25.7, 93.0, 94.8), "ML": (25.0, 26.2, 89.8, 92.9),
 "MZ": (21.9, 24.6, 92.2, 93.5), "NL": (25.2, 27.1, 93.3, 95.3), "OR": (17.8, 22.6, 81.4, 87.5), "PB": (29.5, 32.6, 73.8, 77.0),
 "RJ": (23.0, 30.2, 69.4, 78.3), "SK": (27.0, 28.2, 88.0, 88.9), "TN": (8.0, 13.6, 76.2, 80.4), "TG": (15.8, 19.95, 77.2, 81.4),
 "TR": (22.9, 24.6, 91.1, 92.4), "UP": (23.8, 30.5, 77.0, 84.7), "UT": (28.7, 31.5, 77.5, 81.1), "WB": (21.5, 27.3, 85.8, 89.9),
 "AN": (6.7, 13.7, 92.2, 94.0), "CH": (30.6, 30.8, 76.6, 76.9), "DH": (20.0, 20.8, 70.8, 73.3), "DL": (28.4, 28.9, 76.8, 77.4),
 "JK": (32.2, 35.0, 73.4, 76.8), "LA": (32.3, 36.0, 75.3, 80.4), "LD": (8.2, 12.4, 71.6, 74.0), "PY": (10.8, 12.1, 75.5, 82.4),
}

def check_fields(obj, spec, where):
    for key, (typ, required) in spec.items():
        if key not in obj:
            if required: err(f"{where}: missing field '{key}'")
            continue
        v = obj[key]
        ok = isinstance(v, typ) and not (typ in (int, float, (int, float)) and isinstance(v, bool))
        if not ok: err(f"{where}: field '{key}' has wrong type {type(v).__name__}")
    for key in obj:
        if key not in spec: err(f"{where}: unexpected field '{key}'")

def check_ll(o, where):
    lat, lon = o.get("lat"), o.get("lon")
    if not isinstance(lat, (int, float)) or not isinstance(lon, (int, float)): return
    if not (6 <= lat <= 37.5 and 68 <= lon <= 97.5): err(f"{where}: lat/lon {lat},{lon} outside India bbox")

def check_ids(items, name):
    seen = set()
    for o in items:
        i = o.get("id")
        if not isinstance(i, str): continue
        if i in seen: err(f"{name}: duplicate id '{i}'")
        seen.add(i)
    return seen

NUM = (int, float)
# ---- states ----
states = load("states.json")
for s in states:
    w = f"states[{s.get('id')}]"
    check_fields(s, {"id": (str, 1), "name": (str, 1), "capital": (str, 1), "type": (str, 1), "population": (int, 1),
        "populationProj2025": (int, 0), "areaKm2": (NUM, 1), "gsdpUsdBn": (NUM, 1), "gsdpYear": (str, 1), "perCapitaUsd": (NUM, 1),
        "literacy": (NUM, 1), "sexRatio": (NUM, 1), "rainfallMm": (NUM, 1), "languages": (list, 1), "urbanPct": (NUM, 1),
        "motto": (str, 0)}, w)
    if s.get("type") not in ("state", "ut"): err(f"{w}: bad type")
    if not (0 < s.get("literacy", 0) <= 100): err(f"{w}: literacy out of range")
    if not (0 < s.get("urbanPct", 0) <= 100): err(f"{w}: urbanPct out of range")
    if not (600 < s.get("sexRatio", 0) < 1200): err(f"{w}: sexRatio implausible")
    if not s.get("languages") or not all(isinstance(x, str) for x in s["languages"]): err(f"{w}: languages empty/invalid")
sids = check_ids(states, "states")
if sorted(sids) != sorted(STATE_IDS): err(f"states: id set mismatch; missing={set(STATE_IDS)-sids} extra={sids-set(STATE_IDS)}")
if sum(1 for s in states if s.get("type") == "state") != 28: err("states: expected 28 states")
if sum(1 for s in states if s.get("type") == "ut") != 8: err("states: expected 8 UTs")

# ---- cities ----
cities = load("cities.json")
for c in cities:
    w = f"cities[{c.get('id')}]"
    check_fields(c, {"id": (str, 1), "name": (str, 1), "state": (str, 1), "lat": (NUM, 1), "lon": (NUM, 1),
        "population": (int, 1), "tier": (int, 1), "capital": (str, 0),
        "title": (str, 0), "districts": (list, 1), "yields": (dict, 1), "facts": (list, 0),
        "counts": (dict, 1), "area": (dict, 1), "workers": (dict, 1), "gsdpEst": (dict, 0), "ranks": (dict, 1), "peers": (list, 1)}, w)
    if "populationEst" in c or "gdpUsdBn" in c: err(f"{w}: populationEst/gdpUsdBn were removed (no fetched source); see pipeline/build_city_yields.py")
    if not KEBAB.match(c.get("id", "")): err(f"{w}: id not kebab-case")
    if c.get("state") not in sids: err(f"{w}: unknown state '{c.get('state')}'")
    check_ll(c, w)
    bb = STATE_BBOX.get(c.get("state"))
    if bb and isinstance(c.get("lat"), NUM) and not (bb[0] <= c["lat"] <= bb[1] and bb[2] <= c["lon"] <= bb[3]):
        err(f"{w}: {c['lat']},{c['lon']} outside rough bbox of state {c['state']}")
    if c.get("tier") not in (1, 2, 3, 4): err(f"{w}: bad tier")
    if c.get("capital") not in (None, "national", "state"): err(f"{w}: bad capital value")
    p, t = c.get("population", 0), c.get("tier")
    exp = 1 if p >= 5_000_000 else 2 if p >= 1_000_000 else 3 if p >= 250_000 else 4
    if t != exp: warn(f"{w}: tier {t} but 2011 pop {p} suggests tier {exp}")
    ds = c.get("districts", [])
    if not (0 <= len(ds) <= 5): err(f"{w}: needs 0-5 districts")  # districts by rule (location quotient >= 1.25)
    for d in ds:
        if not isinstance(d, dict) or not {"type", "name"} <= set(d): err(f"{w}: malformed district {d}"); continue
        if d["type"] not in DISTRICT_TYPES: err(f"{w}: unknown district type '{d['type']}'")
        if d.get("lq") is not None and d["lq"] < 1.25: err(f"{w}: district {d['type']} below the 1.25x rule")
    y = c.get("yields", {})
    if set(y) != set(YIELD_KEYS): err(f"{w}: yields keys must be {YIELD_KEYS}")
    cn = c.get("counts", {})
    for k, v in y.items():
        if not isinstance(v, int) or not (0 <= v <= 30): err(f"{w}: yield {k}={v} not int 0-30")
        elif (v == 0) != (not cn.get(k)): err(f"{w}: yield {k}={v} but count {cn.get(k)} (0 means no count)")
    f = c.get("facts")
    if f is not None and not (1 <= len(f) <= 3 and all(isinstance(x, str) and x for x in f)): err(f"{w}: facts must be 1-3 strings")
cids = check_ids(cities, "cities")
if sum(1 for c in cities if c.get("tier") == 1) != 8: err("cities: expected exactly 8 tier-1 metros")
if sum(1 for c in cities if c.get("capital") == "national") != 1: err("cities: expected exactly one national capital")
caps = {c["state"] for c in cities if c.get("capital") == "state"}
for s in states:
    if s["id"] not in caps and s["id"] not in ("DL", "PB", "HR"):  # Delhi national; PB/HR share Chandigarh (CH)
        err(f"cities: no capital city for state {s['id']}")

# ---- wonders ----
wonders = load("wonders.json")
for o in wonders:
    w = f"wonders[{o.get('id')}]"
    check_fields(o, {"id": (str, 1), "name": (str, 1), "lat": (NUM, 1), "lon": (NUM, 1), "kind": (str, 1), "year": (str, 0), "blurb": (str, 1)}, w)
    if not KEBAB.match(o.get("id", "")): err(f"{w}: id not kebab-case")
    if o.get("kind") not in WONDER_KINDS: err(f"{w}: bad kind")
    check_ll(o, w)
check_ids(wonders, "wonders")

# ---- resources ----
resources = load("resources.json")
for o in resources:
    w = f"resources[{o.get('id')}]"
    check_fields(o, {"id": (str, 1), "kind": (str, 1), "lat": (NUM, 1), "lon": (NUM, 1), "label": (str, 0)}, w)
    if not KEBAB.match(o.get("id", "")): err(f"{w}: id not kebab-case")
    if o.get("kind") not in RESOURCE_KINDS: err(f"{w}: unknown kind '{o.get('kind')}'")
    check_ll(o, w)
check_ids(resources, "resources")

# ---- infra ----
infra = load("infra.json")
for o in infra:
    w = f"infra[{o.get('id')}]"
    check_fields(o, {"id": (str, 1), "kind": (str, 1), "name": (str, 1), "lat": (NUM, 1), "lon": (NUM, 1), "capacity": (str, 0)}, w)
    if not KEBAB.match(o.get("id", "")): err(f"{w}: id not kebab-case")
    if o.get("kind") not in INFRA_KINDS: err(f"{w}: bad kind '{o.get('kind')}'")
    check_ll(o, w)
check_ids(infra, "infra")
if sum(1 for o in infra if o.get("kind") == "iit") != 23: warn("infra: expected 23 IITs")

# ---- routes ----
routes = load("routes.json")
for o in routes:
    w = f"routes[{o.get('id')}]"
    check_fields(o, {"id": (str, 1), "kind": (str, 1), "name": (str, 0), "cities": (list, 1), "path": (list, 0),
                     "status": (str, 0), "t": (int, 0), "airports": (list, 0), "src": (str, 0)}, w)
    if not KEBAB.match(o.get("id", "")): err(f"{w}: id not kebab-case")
    if o.get("kind") not in ROUTE_KINDS: err(f"{w}: bad kind")
    cs = o.get("cities", [])
    if len(cs) < 2 and len(o.get("path") or []) < 2: err(f"{w}: needs >= 2 cities or a path")
    if o.get("kind") == "air":
        if o.get("src") not in ("openflights", "curated"): err(f"{w}: air route needs src openflights|curated")
        if set(o.get("airports") or []) & {"KBK", "RAJ"}: err(f"{w}: airport without scheduled service")
    for c in cs:
        if c not in cids: err(f"{w}: unknown city id '{c}'")
    if len(set(cs)) != len(cs): err(f"{w}: repeated city in route")
check_ids(routes, "routes")

# ---- data layers (elections.json, monsoon.json, layers.json) ----
sys.path.insert(0, HERE)
import validate_layers  # noqa: E402
validate_layers.run(err, warn)

# ---- India GDP series (gdp.json, #80): same checks as the monthly refresh feed ----
sys.path.insert(0, os.path.join(HERE, "..", "refresh"))
from fetchers import mospi_gdp  # noqa: E402
g = load("gdp.json")
if not isinstance(g, dict) or not isinstance(g.get("data"), dict): err("gdp.json: missing or no data object")
else:
    for m in mospi_gdp.validate(g["data"], None): err(f"gdp.json: {m}")
    for k in ("latestQuarter", "latestYear", "bases", "source", "url"):
        if k not in g["data"]: err(f"gdp.json: missing {k}")

# ---- top bar click-for-history panels (history/*.json, #87): refresh-feed checks, and the chips' counts match the lists ----
from fetchers import worldbank_history, unesco_whs  # noqa: E402
for name, mod in (("national", worldbank_history), ("heritage", unesco_whs)):
    h = load(f"history/{name}.json")
    if not isinstance(h, dict) or not isinstance(h.get("data"), dict): err(f"history/{name}.json: missing or no data object"); continue
    for m in mod.validate(h["data"], None): err(f"history/{name}.json: {m}")
ins = load("history/institutes.json")
_ind = {i["id"]: i for i in load("indicators.json")["indicators"]}
if not isinstance(ins, dict) or not isinstance(ins.get("data"), dict): err("history/institutes.json: missing or no data object")
else:
    _sid = {s["name"]: s["id"] for s in load("states.json")}
    for k, iid in (("iit", "iit_count"), ("iim", "iim_count")):
        lst = ins["data"].get(k) or []
        for st, n in _ind[iid]["values"].items():
            m = sum(1 for r in lst if _sid.get(r.get("state")) == st)
            if m != n: err(f"history/institutes.json: {m} {k.upper()}s listed in {st}, but {iid} has {n}")
        if len(lst) != sum(_ind[iid]["values"].values()): err(f"history/institutes.json: {len(lst)} {k.upper()}s listed, but {iid} adds up to {sum(_ind[iid]['values'].values())}")
        if any(r.get("state") not in _sid for r in lst): err(f"history/institutes.json: a {k.upper()} has an unknown state")
        for r in lst:
            if not (1800 <= r.get("founded", 0) <= r.get("joined", 0) <= 2100) or not r.get("name") or not r.get("state"): err(f"history/institutes.json: bad row {r}")
her = load("history/heritage.json")
if isinstance(her, dict) and isinstance(her.get("data"), dict) and _ind["unesco_whs_count"].get("nationalTotal") != her["data"].get("total"):
    err(f"indicators unesco_whs_count.nationalTotal ({_ind['unesco_whs_count'].get('nationalTotal')}) is not the number of properties in history/heritage.json ({her['data'].get('total')})")
if isinstance(her, dict) and isinstance(her.get("data"), dict) and her["data"].get("sites") and unesco_whs.states_behind(her["data"], _ind["unesco_whs_count"]):
    warn("history/heritage.json has a property inscribed after unesco_whs_count's state values; update them (and its latestRelease)")

# ---- report ----
counts = dict(states=len(states), cities=len(cities), wonders=len(wonders), resources=len(resources), infra=len(infra), routes=len(routes))
print("counts:", counts)
for m in warnings: print("WARN ", m)
for m in errors: print("ERROR", m)
print(f"{len(errors)} errors, {len(warnings)} warnings")
sys.exit(1 if errors else 0)
