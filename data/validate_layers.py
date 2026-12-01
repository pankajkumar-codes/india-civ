#!/usr/bin/env python3
"""Validate the data-layer files (elections.json, monsoon.json, layers.json) and their provenance.

Usage: python3 data/validate_layers.py   (also run from data/validate.py). Exit code 1 on errors.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def run(err, warn):
    def load(name, required=True):
        p = os.path.join(HERE, name)
        if not os.path.exists(p):
            (err if required else warn)(f"{name}: missing")
            return None
        with open(p, encoding="utf-8") as f:
            return json.load(f)

    states = {s["id"] for s in load("states.json")}
    dids = {d["id"] for d in load("districts.json")}
    world = load("world.json")
    import base64
    n_india = sum(1 for b in base64.b64decode(world["state"]) if b)
    srcs = {s["dataset"] for s in load("sources.json")}
    for ds in ["Lok Sabha 2024 results (elections.json)", "Monsoon rainfall departure (monsoon.json)", "Air quality: PM2.5 annual mean (layers.json pm25)",
               "Crop production by district (layers.json crops)", "Mother tongue by district (layers.json motherTongue)", "Digital inclusion by state (layers.json digital)",
               "Election history: Lok Sabha 1951-2024 and state assemblies (elhist.json)",
               "Groundwater: stage of extraction (layers.json groundwater)", "Migration (layers.json migration)",
               "Highways and main roads (roadnet.json)", "Rail: Dedicated Freight Corridors and track not in the timetable (railnet.json, OpenStreetMap)"]:
        if ds not in srcs:
            err(f"sources.json: no entry '{ds}'")
    # the Almanac's "source proof" column reads provenance.json by dataset name: a missing name shows as "typed from publication"
    prov = load("provenance.json")
    if prov:
        for ds in sorted(srcs - {d["dataset"] for d in prov["datasets"]}):
            err(f"provenance.json: no entry for '{ds}' (run python3 pipeline/provenance.py)")

    e = load("elections.json")
    if e:
        pcs, parties = e.get("pcs", []), e.get("parties", [])
        if len(pcs) != 543:
            err(f"elections: {len(pcs)} constituencies, expected 543")
        seats = sum(p[3] for p in parties)
        if seats != len(pcs):
            err(f"elections: party seat counts sum to {seats}, not {len(pcs)}")
        for p in pcs:
            if p[0] not in states:
                err(f"elections: unknown state {p[0]}")
            if not (0 <= p[4] < len(parties)):
                err(f"elections: bad party index in {p[2]}")
            if p[5] is not None and not (0 < p[5] <= 100):
                err(f"elections: vote share {p[5]} in {p[2]}")
            if p[6] is not None and p[6] < 0:
                err(f"elections: negative margin in {p[2]}")
        cells = e.get("cells", [])
        tot = sum(cells[1::2])
        if tot != n_india:
            err(f"elections: run lengths cover {tot} hexes, world.json has {n_india} India hexes")
        if any(not (0 <= v <= len(pcs)) for v in cells[0::2]):
            err("elections: cell value out of range")

    h = load("elhist.json")
    if h:
        P, U = h.get("parties", []), h.get("units", {})
        bad_p = lambda rows: any(not (0 <= r[0] < len(P)) or r[1] < 0 or (r[2] is not None and not (0 <= r[2] <= 100)) for r in rows)
        for u, rng in U.items():
            for st, a, b in rng:
                if st not in states or a > b:
                    err(f"elhist: unit {u} maps to bad state/years {st} {a}-{b}")
        n_pcs = len((e or {}).get("pcs", []))
        ls = h.get("ls", [])
        if len(ls) < 18 or ls[0]["y"] != 1951:
            err(f"elhist: {len(ls)} Lok Sabha elections from {ls[0]['y'] if ls else '?'}, expected 18+ from 1951")
        for le in ls:
            if bad_p(le["nat"]):
                err(f"elhist: Lok Sabha {le['y']}: bad national party row")
            won = sum(r[1] for r in le["nat"])
            if won > le["seats"]:
                err(f"elhist: Lok Sabha {le['y']} parties win {won} of {le['seats']} seats")
            us = sum(r[1] for rows in le["u"].values() for r in rows)
            if us != won:
                err(f"elhist: Lok Sabha {le['y']}: state rows sum to {us} seats, national rows to {won}")
            for u, rows in le["u"].items():
                if u not in U:
                    err(f"elhist: Lok Sabha {le['y']} unit {u} has no map units")
                if bad_p(rows):
                    err(f"elhist: Lok Sabha {le['y']} {u}: bad party row")
        for y, arr in h.get("pcs", {}).items():
            if n_pcs and len(arr) != n_pcs:
                err(f"elhist: pcs[{y}] has {len(arr)} entries, elections.json {n_pcs}")
            for x in arr:
                if x and (not (0 <= x[0] < len(P)) or not x[1] or (x[2] is not None and not (0 < x[2] <= 100)) or (x[3] is not None and not (0 <= x[3] <= 100))):
                    err(f"elhist: pcs[{y}] bad entry {x}")
            if sum(1 for x in arr if x) < 480:
                err(f"elhist: pcs[{y}] only {sum(1 for x in arr if x)} seats matched to outlines")
        n = 0
        for u, lst in h.get("ae", {}).items():
            if u not in U:
                err(f"elhist: assembly unit {u} has no map units")
            for y, seats, to, rows, note in lst:
                n += 1
                if bad_p(rows) or (seats and sum(r[1] for r in rows) > seats) or (to is not None and not (0 < to <= 100)):
                    err(f"elhist: assembly {u} {y} inconsistent")
                if not rows and not note:
                    err(f"elhist: assembly {u} {y} has no results and no note")
        if n < 400:
            err(f"elhist: only {n} assembly elections")

    m = load("monsoon.json")
    if m:
        d = m.get("data", {})
        rows = d.get("d", {})
        if len(rows) < 560:
            err(f"monsoon: only {len(rows)} districts")
        for k, v in rows.items():
            if k not in dids:
                warn(f"monsoon: district id {k} not in districts.json")
            if len(v) < 3 or v[0] < 0 or v[1] < 0 or not (-100 <= v[2] <= 2000):
                err(f"monsoon: implausible {k} {v}")
        for k in d.get("s", {}):
            if k not in states:
                err(f"monsoon: unknown state {k}")

    L = load("layers.json")
    if L:
        pm = L.get("pm25", {})
        for k, v in pm.get("d", {}).items():
            if not (0 < v < 300):
                err(f"pm25: implausible {k}={v}")
        if len(pm.get("d", {})) < 700:
            err(f"pm25: only {len(pm.get('d', {}))} districts")
        for k, v in L.get("crops", {}).get("d", {}).items():
            if any(x < 0 for x in v) or v[1] > v[0] + 1 or v[2] > v[0] + 1:
                err(f"crops: inconsistent {k} {v}")
        mt = L.get("motherTongue", {})
        nl = len(mt.get("langs", []))
        for k, v in mt.get("d", {}).items():
            if not (0 <= v[0] < nl) or not (0 < v[1] <= 100) or v[3] > v[1]:
                err(f"motherTongue: bad row {k} {v}")
        for k, v in L.get("digital", {}).get("s", {}).items():
            if k not in states:
                err(f"digital: unknown state {k}")
            if any(x is not None and not (0 <= x <= 100) for x in v):
                err(f"digital: out of range {k} {v}")
        gw = L.get("groundwater", {})
        if len(gw.get("d", {})) < 650 or len(gw.get("s", {})) < 30:
            err(f"groundwater: only {len(gw.get('d', {}))} districts / {len(gw.get('s', {}))} states")
        for k, v in list(gw.get("d", {}).items()) + list(gw.get("s", {}).items()):
            if not (0 <= v < 1000):
                err(f"groundwater: implausible {k}={v}")
        for k in gw.get("s", {}):
            if k not in states:
                err(f"groundwater: unknown state {k}")
        mg = L.get("migration", {})
        if len(mg.get("d", {})) < 630 or len(mg.get("s", {})) != 36:
            err(f"migration: {len(mg.get('d', {}))} districts / {len(mg.get('s', {}))} states")
        for k, v in list(mg.get("d", {}).items()) + list(mg.get("s", {}).items()):
            if not (0 < v[0] <= 100 and 0 <= v[1] <= v[0]):
                err(f"migration: bad row {k} {v}")
        for sec in ("pm25", "crops", "motherTongue", "groundwater", "migration"):
            for k in L.get(sec, {}).get("d", {}):
                if k not in dids:
                    warn(f"{sec}: district id {k} not in districts.json")

    # rail: the Dedicated Freight Corridors (#25) must be drawn, inside India's box
    rn = load("railnet.json")
    if rn:
        dfc = [l for l in rn["lines"] if l.get("f")]
        km = 0.0
        import math
        for l in dfc:
            p = l["p"]
            for i in range(0, len(p) - 2, 2):
                km += math.hypot((p[i + 2] - p[i]) * 111 * math.cos(math.radians(p[i + 1])), (p[i + 3] - p[i + 1]) * 111)
        if km < 2000:
            err(f"railnet: Dedicated Freight Corridors cover only {km:.0f} km (EDFC 1,337 + WDFC 1,506 km official)")
        lons = [x for l in dfc for x in l["p"][0::2]]
        lats = [y for l in dfc for y in l["p"][1::2]]
        if lons and not (68 < min(lons) and max(lons) < 89 and 18 < min(lats) and max(lats) < 32):
            err("railnet: DFC lines outside the expected corridor area")
    # roads: three classes, delta-encoded, inside India's box
    rd = load("roadnet.json")
    if rd:
        if rd.get("classes") != ["nh", "sh", "mdr"]:
            err(f"roadnet: classes {rd.get('classes')}")
        q = rd.get("q", 1000)
        for i, l in enumerate(rd["lines"]):
            if l["c"] not in (0, 1, 2) or len(l["p"]) < 4 or len(l["p"]) % 2:
                err(f"roadnet: bad line {i}"); break
            x, y = l["p"][0] / q, l["p"][1] / q
            if not (66 < x < 99 and 5 < y < 38):
                err(f"roadnet: line {i} starts outside India ({x}, {y})"); break
        if not (120000 < rd["km"][0] < 200000):
            err(f"roadnet: {rd['km'][0]} km of National Highways (official network ~146,000 km)")

    prov = load("provenance/layers.json")
    if prov:
        for rel, rec in prov.get("files", {}).items():
            for key in ("source", "url", "retrieved", "sha256", "bytes", "usedBy"):
                if key not in rec:
                    err(f"provenance {rel}: missing {key}")


if __name__ == "__main__":
    errors, warnings = [], []
    run(errors.append, warnings.append)
    for w in warnings:
        print("WARN ", w)
    for x in errors:
        print("ERROR", x)
    print(f"layers: {len(errors)} errors, {len(warnings)} warnings")
    sys.exit(1 if errors else 0)
