#!/usr/bin/env python3
"""Validate data/history.json, data/culture.json and data/nature.json against
the interfaces in src/core/types.ts (HistoryFile, CultureFile, NatureFile).

Usage: python3 data/validate_history.py   (exit code 1 on any error)
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
STATE_IDS = {"AP","AR","AS","BR","CT","GA","GJ","HR","HP","JH","KA","KL","MP","MH","MN","ML","MZ","NL","OR","PB",
             "RJ","SK","TN","TG","TR","UP","UT","WB","AN","CH","DH","DL","JK","LA","LD","PY"}
# Tight box for India-located things; broad box for items allowed outside India.
INDIA = (5.5, 37.6, 67.0, 98.5)
BROAD = (5.0, 40.0, 60.0, 100.0)
OUTSIDE_OK_SITES = {"harappa", "mohenjo-daro", "taxila", "lumbini"}
SITE_KINDS = {"indus","vedic","buddhist","capital","battle","port","cave","temple","fort","colonial","freedom"}
PARK_KINDS = {"national-park","tiger-reserve","biosphere","wildlife-sanctuary","ramsar"}
REL_KEYS = {"Hindu","Muslim","Christian","Sikh","Buddhist","Jain","Other"}
HEX = re.compile(r"^#[0-9a-fA-F]{6}$")

errors, warnings = [], []
def err(m): errors.append(m)
def warn(m): warnings.append(m)

def is_num(x): return isinstance(x, (int, float)) and not isinstance(x, bool)
def in_box(lat, lon, box): return box[0] <= lat <= box[1] and box[2] <= lon <= box[3]

def need(obj, where, fields):
    """fields: name -> type spec ('str','num','int','list','dict', or tuple of options) ; '?' suffix = optional"""
    for f, t in fields.items():
        opt = f.endswith("?"); f = f.rstrip("?")
        if f not in obj:
            if not opt: err(f"{where}: missing '{f}'")
            continue
        v = obj[f]
        ok = {"str": isinstance(v, str) and v.strip() != "", "num": is_num(v), "int": isinstance(v, int) and not isinstance(v, bool),
              "list": isinstance(v, list), "dict": isinstance(v, dict)}[t]
        if not ok: err(f"{where}: '{f}' should be {t}, got {v!r:.60}")

def check_point(where, lat, lon, box=INDIA):
    if not (is_num(lat) and is_num(lon)): err(f"{where}: bad coords"); return
    if not in_box(lat, lon, box): err(f"{where}: ({lat},{lon}) outside bbox {box}")

def unique(items, key, where):
    seen = set()
    for it in items:
        k = it.get(key)
        if k in seen: err(f"{where}: duplicate {key} '{k}'")
        seen.add(k)

def load(name):
    p = os.path.join(HERE, name)
    try:
        with open(p, encoding="utf-8") as fh: return json.load(fh)
    except Exception as e:
        err(f"{name}: cannot parse JSON ({e})"); return None

# ---------------- history.json ----------------
h = load("history.json")
if h is not None:
    need(h, "history", {"eras": "list", "empires": "list", "sites": "list", "events": "list"})
    era_ids = set()
    for i, e in enumerate(h.get("eras", [])):
        w = f"eras[{i}]"; need(e, w, {"id": "str", "name": "str", "start": "int", "end": "int", "blurb": "str"})
        if is_num(e.get("start")) and is_num(e.get("end")) and e["start"] >= e["end"]: err(f"{w}: start >= end")
        era_ids.add(e.get("id"))
    unique(h.get("eras", []), "id", "eras")

    colors = {}
    for i, e in enumerate(h.get("empires", [])):
        w = f"empires[{e.get('id', i)}]"
        need(e, w, {"id": "str", "name": "str", "start": "int", "end": "int", "capital": "str", "capitalLatLon": "list",
                    "color": "str", "extent": "list", "rulers": "list", "blurb": "str"})
        if is_num(e.get("start")) and is_num(e.get("end")) and e["start"] >= e["end"]: err(f"{w}: start >= end")
        c = e.get("capitalLatLon", [])
        if len(c) == 2: check_point(w + ".capitalLatLon[lat,lon]", c[0], c[1], BROAD)
        else: err(f"{w}: capitalLatLon must be [lat, lon]")
        col = e.get("color", "")
        if not HEX.match(col): err(f"{w}: bad color {col}")
        elif col.lower() in colors: err(f"{w}: color {col} duplicates {colors[col.lower()]}")
        else: colors[col.lower()] = e.get("id")
        ext = e.get("extent", [])
        if len(ext) < 3: err(f"{w}: extent needs >= 3 vertices")
        if len(ext) > 60: warn(f"{w}: extent has {len(ext)} vertices")
        for j, pt in enumerate(ext):
            if not (isinstance(pt, list) and len(pt) == 2 and is_num(pt[0]) and is_num(pt[1])): err(f"{w}.extent[{j}] malformed"); continue
            lon, lat = pt
            if not (55 <= lon <= 105 and 0 <= lat <= 42): err(f"{w}.extent[{j}] [lon,lat]={pt} out of range (swapped?)")
        if not all(isinstance(r, str) and r for r in e.get("rulers", [])) or not e.get("rulers"): err(f"{w}: rulers must be non-empty strings")
    unique(h.get("empires", []), "id", "empires")

    for i, s in enumerate(h.get("sites", [])):
        w = f"sites[{s.get('id', i)}]"
        need(s, w, {"id": "str", "name": "str", "lat": "num", "lon": "num", "era": "str", "period": "str", "kind": "str", "blurb": "str"})
        if s.get("kind") not in SITE_KINDS: err(f"{w}: bad kind {s.get('kind')}")
        if s.get("era") not in era_ids: err(f"{w}: era '{s.get('era')}' not in eras")
        check_point(w, s.get("lat"), s.get("lon"), BROAD if s.get("id") in OUTSIDE_OK_SITES else INDIA)
    unique(h.get("sites", []), "id", "sites")

    prev = -10**9
    for i, ev in enumerate(h.get("events", [])):
        w = f"events[{i}:{ev.get('title', '')}]"
        need(ev, w, {"year": "int", "title": "str", "blurb": "str", "lat?": "num", "lon?": "num"})
        if ("lat" in ev) != ("lon" in ev): err(f"{w}: lat/lon must come together")
        if "lat" in ev: check_point(w, ev["lat"], ev["lon"], BROAD)
        if is_num(ev.get("year")):
            if ev["year"] < prev: warn(f"{w}: events not sorted by year")
            prev = ev["year"]

# ---------------- culture.json ----------------
c = load("culture.json")
if c is not None:
    need(c, "culture", {"states": "list", "languages": "list", "unescoIntangible": "list"})
    seen = set()
    for i, s in enumerate(c.get("states", [])):
        w = f"culture.states[{s.get('state', i)}]"
        need(s, w, {"state": "str", "dances": "list", "festivals": "list", "cuisine": "list", "crafts": "list",
                    "music?": "list", "attire?": "list", "sports?": "list", "languagesSpoken": "list", "religionPct?": "dict"})
        sid = s.get("state")
        if sid not in STATE_IDS: err(f"{w}: unknown state id")
        if sid in seen: err(f"{w}: duplicate state")
        seen.add(sid)
        for f in ("dances", "festivals", "cuisine", "crafts", "music", "attire", "sports"):
            v = s.get(f, [])
            if f in ("dances", "festivals", "cuisine", "crafts") and not v: err(f"{w}: '{f}' empty")
            if not all(isinstance(x, str) and x.strip() for x in v): err(f"{w}: '{f}' must be non-empty strings")
            if len(set(v)) != len(v): warn(f"{w}: duplicate entries in {f}")
        tot = 0
        for j, l in enumerate(s.get("languagesSpoken", [])):
            need(l, f"{w}.languagesSpoken[{j}]", {"name": "str", "pct": "num"})
            if is_num(l.get("pct")):
                if not 0 <= l["pct"] <= 100: err(f"{w}: language pct out of range")
                tot += l["pct"]
        if tot > 101: err(f"{w}: language pct sums to {tot:.1f}")
        rp = s.get("religionPct")
        if rp is not None:
            bad = set(rp) - REL_KEYS
            if bad: err(f"{w}: unknown religion keys {bad}")
            if not all(is_num(v) and 0 <= v <= 100 for v in rp.values()): err(f"{w}: religion pct out of range")
            else:
                t = sum(rp.values())
                if not 98.5 <= t <= 101.5: err(f"{w}: religion pct sums to {t:.2f}")
    missing = STATE_IDS - seen
    if missing: err(f"culture.states missing: {sorted(missing)}")

    lcolors = {}
    for i, l in enumerate(c.get("languages", [])):
        w = f"culture.languages[{l.get('name', i)}]"
        need(l, w, {"name": "str", "family": "str", "speakersMn": "num", "script": "str", "color": "str"})
        col = l.get("color", "")
        if not HEX.match(col): err(f"{w}: bad color")
        elif col.lower() in lcolors: err(f"{w}: color duplicates {lcolors[col.lower()]}")
        else: lcolors[col.lower()] = l.get("name")
    unique(c.get("languages", []), "name", "languages")
    for i, u in enumerate(c.get("unescoIntangible", [])):
        w = f"culture.unescoIntangible[{i}]"
        need(u, w, {"name": "str", "year": "int", "state?": "str"})
        if "state" in u and u["state"] not in STATE_IDS: err(f"{w}: bad state {u['state']}")
        if is_num(u.get("year")) and not 2001 <= u["year"] <= 2030: err(f"{w}: implausible year")

# ---------------- nature.json ----------------
n = load("nature.json")
if n is not None:
    need(n, "nature", {"parks": "list", "peaks": "list", "passes": "list"})
    for i, p in enumerate(n.get("parks", [])):
        w = f"parks[{p.get('id', i)}]"
        need(p, w, {"id": "str", "name": "str", "kind": "str", "lat": "num", "lon": "num", "areaKm2?": "num", "flagship?": "list", "blurb?": "str"})
        if p.get("kind") not in PARK_KINDS: err(f"{w}: bad kind")
        check_point(w, p.get("lat"), p.get("lon"))
        if is_num(p.get("areaKm2")) and p["areaKm2"] <= 0: err(f"{w}: area must be > 0")
    unique(n.get("parks", []), "id", "parks")
    for grp in ("peaks", "passes"):
        for i, p in enumerate(n.get(grp, [])):
            w = f"{grp}[{p.get('name', i)}]"
            need(p, w, {"name": "str", "lat": "num", "lon": "num", "elevationM": "num"})
            check_point(w, p.get("lat"), p.get("lon"))
            if is_num(p.get("elevationM")) and not 0 < p["elevationM"] < 8900: err(f"{w}: implausible elevation")
        unique(n.get(grp, []), "name", grp)

for wmsg in warnings: print("WARN ", wmsg)
for e in errors: print("ERROR", e)
if h and c and n:
    print(f"history: {len(h['eras'])} eras, {len(h['empires'])} empires, {len(h['sites'])} sites, {len(h['events'])} events")
    print(f"culture: {len(c['states'])} states, {len(c['languages'])} languages, {len(c['unescoIntangible'])} UNESCO ICH")
    print(f"nature: {len(n['parks'])} parks, {len(n['peaks'])} peaks, {len(n['passes'])} passes")
print("OK" if not errors else f"FAILED with {len(errors)} error(s)")
sys.exit(1 if errors else 0)
