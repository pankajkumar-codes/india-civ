"""Build data/cities.json: every city number is a count from a fetched table, made by a rule the page shows.

Inputs (pipeline/cache/cities/src/, see data/provenance/cities.json; fetch with pipeline/fetch_city_sources.py
and pipeline/fetch_overture_worship.py):
  - Census 2011 workers by industrial category, main + marginal, 640 districts (Mint Research collation)
  - RBI Handbook of Statistics on Indian States: GSDP by state, Rs crore
  - Overture Maps Places (2026-11-18.0): places of worship
Also uses: pipeline/cities_base.json (names, points, 2011 UA population, tier, capital, facts),
data/districts.json + data/world.json (current district polygons as hexes, and their 2011 parents).

Rules (mirrored in src/core/yieldcalc.ts, which shows them in the city panel):
  area     city_area.py: home Census 2011 district; explicit district lists for Delhi, Mumbai, Hyderabad
  Food       = cultivators + agricultural labourers + livestock/forestry/fishing/plantation workers
  Production = mining (B) + manufacturing, household and other (C) + electricity/gas/water (D-E) + construction (F)
  Science    = information & communication (J) + finance, real estate, professional & scientific (K-M)
  Culture    = arts, entertainment, other services and household employers (R-U; the Census groups them)
  Gold       = state GSDP 2023-24 x (population of the city's districts / state population), Census 2011 (estimate)
  Faith      = Overture places of worship (confidence >= 0.5) inside the city's districts
  Display 1-30 = 1 + 29 x (ln count - ln min) / (ln max - ln min), min/max over all cities with a count
  City districts: an industry is a district when its share of the city's workers is >= 1.25 x its share of
           India's workers; the 5 highest ratios are kept. Title = strongest district's title.
"""
import csv, json, math, os, sys
from collections import defaultdict

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import city_area as A  # noqa: E402

SRC = A.SRC
OUT = os.path.join(ROOT, "data", "cities.json")
GSDP_YEAR = "2023-24"
WORSHIP_MIN_CONF = 0.5
LQ_MIN, MAX_DISTRICTS = 1.25, 5

# Census industrial categories (Mint column suffixes) -> measure key, label, district type, title
SECTORS = [
    ("agri", ["Cultivators", "Labourers"], "Cultivators and agricultural labourers", "agri", "Farm Country"),
    ("livestock", ["Forestry"], "Livestock, forestry, fishing and plantations (A, other)", "fishing", "Herders, Foresters and Fishers"),
    ("mining", ["B"], "Mining and quarrying (B)", "mining", "Mining Town"),
    ("hhi", ["C_HHI"], "Household industry: manufacturing at home (C, household)", "textile", "Craft Workshop Town"),
    ("mfg", ["C_NonHHI"], "Manufacturing, factories and workshops (C, non-household)", "industry", "Factory City"),
    ("utilities", ["DE"], "Electricity, gas, water and waste (D-E)", "energy", "Power and Utilities Town"),
    ("construction", ["F"], "Construction (F)", "construction", "Builders' City"),
    ("trade", ["G_HHI", "G_NonHHI"], "Wholesale and retail trade (G)", "trade", "Market City"),
    ("transport", ["H"], "Transport and storage (H)", "transport", "Transport Hub"),
    ("hotels", ["I"], "Accommodation and food services (I)", "tourism", "Hospitality Town"),
    ("infocomm", ["J_HHI", "J_NonHHI"], "Information and communication (J)", "tech", "Tech and Media Hub"),
    ("finpro", ["KM"], "Finance, real estate, professional and scientific (K-M)", "finance", "Finance and Professions Hub"),
    ("govt", ["NO"], "Administrative services, public administration and defence (N-O)", "government", "Seat of Administration"),
    ("eduhealth", ["PQ"], "Education, health and social work (P-Q)", "university", "City of Schools and Hospitals"),
    ("services", ["RU_HHI", "RU_NonHHI"], "Arts, entertainment, other services, household employers (R-U)", "services", "Services City"),
]
YIELD_SECTORS = {
    "food": ["agri", "livestock"],
    "production": ["mining", "hhi", "mfg", "utilities", "construction"],
    "science": ["infocomm", "finpro"],
    "culture": ["services"],
}
RBI_NAMES = {
    "Andhra Pradesh": "AP", "Arunachal Pradesh": "AR", "Assam": "AS", "Bihar": "BR", "Chhattisgarh": "CT", "Goa": "GA",
    "Gujarat": "GJ", "Haryana": "HR", "Himachal Pradesh": "HP", "Jammu & Kashmir": "JK", "Jharkhand": "JH",
    "Karnataka": "KA", "Kerala": "KL", "Madhya Pradesh": "MP", "Maharashtra": "MH", "Manipur": "MN", "Meghalaya": "ML",
    "Mizoram": "MZ", "Nagaland": "NL", "Odisha": "OR", "Punjab": "PB", "Rajasthan": "RJ", "Sikkim": "SK",
    "Tamil Nadu": "TN", "Telangana": "TG", "Tripura": "TR", "Uttar Pradesh": "UP", "Uttarakhand": "UT",
    "West Bengal": "WB", "Andaman & Nicobar Islands": "AN", "Chandigarh": "CH", "Delhi": "DL", "Puducherry": "PY",
}


def num(s):
    return int(str(s).replace(",", "").strip() or 0)


def main():
    base = json.load(open(os.path.join(ROOT, "pipeline", "cities_base.json")))["cities"]
    mint = A.load_mint()
    link, unmatched, byid = A.link_current_to_2011(mint)
    if unmatched:
        sys.exit("unmatched current districts: %s" % unmatched)

    # 2011 district -> map state (the current state of the districts carved from it)
    st_of = {}
    for cid, k in link.items():
        if "census2011" in byid[cid]:
            st_of[k] = byid[cid]["state"]
    by_name = {(int(k[:2]), A.norm(x["name"])): k for k, x in mint.items()}

    def key_of(spec):
        sc, name = spec.split(":", 1)
        k = by_name.get((int(sc), A.norm(name)))
        if not k:
            sys.exit("no Census 2011 district %s" % spec)
        return k

    # ---- worker counts per 2011 district
    W = {}
    for k, x in mint.items():
        w = {s[0]: sum(num(x["Total_" + c]) for c in s[1]) for s in SECTORS}
        tot = num(x["Total_Workers"])
        assert sum(w.values()) == tot, (k, sum(w.values()), tot)
        W[k] = {"total": tot, "pop": num(x["Total_Population"]), **w}
    nat = {s[0]: sum(W[k][s[0]] for k in W) for s in SECTORS}
    nat_tot = sum(W[k]["total"] for k in W)
    nat_share = {s: nat[s] / nat_tot for s in nat}

    # ---- state GSDP and 2011 state populations
    gsdp = {}
    with open(os.path.join(SRC, "rbi_gsdp_domestic_product.csv"), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            st = RBI_NAMES.get(row["State / Year"].strip())
            if st and row.get(GSDP_YEAR):
                gsdp[st] = num(row[GSDP_YEAR])
    st_pop = defaultdict(int)
    for k, st in st_of.items():
        st_pop[st] += W[k]["pop"]

    # ---- places of worship per 2011 district (point -> hex -> current district -> 2011 district)
    grid = A.Grid()
    lons, lats = [], []
    with open(os.path.join(SRC, "overture_worship_india.csv"), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["confidence"] and float(row["confidence"]) >= WORSHIP_MIN_CONF:
                lons.append(float(row["lon"])); lats.append(float(row["lat"]))
    worship = defaultdict(int)
    for did in grid.district_ids(lons, lats):
        if did and did in link:
            worship[link[did]] += 1
    n_worship_total = sum(worship.values())

    # ---- city -> districts
    home_ids = grid.district_ids([c["lon"] for c in base], [c["lat"] for c in base])
    area = {}
    for c, did in zip(base, home_ids):
        if c["id"] in A.METRO:
            area[c["id"]] = ("metro", [key_of(s) for s in A.METRO[c["id"]]])
        elif c["id"] in A.HOME_FIX:
            area[c["id"]] = ("home", [key_of(A.HOME_FIX[c["id"]])])
        elif did in link:
            area[c["id"]] = ("home", [link[did]])
        else:
            sys.exit("no home district for %s (add it to city_area.HOME_FIX)" % c["id"])
    # no 2011 district in two metros, and no metro takes another listed city's home district
    owner = {}
    for cid, (kind, ks) in area.items():
        if kind == "metro":
            for k in ks:
                assert k not in owner, (k, cid, owner.get(k)); owner[k] = cid
    for cid, (kind, ks) in area.items():
        if kind == "home" and ks[0] in owner:
            sys.exit("%s's home district %s is inside metro %s" % (cid, ks[0], owner[ks[0]]))
    share_groups = defaultdict(list)
    for cid, (kind, ks) in area.items():
        share_groups[tuple(sorted(ks))].append(cid)

    # ---- per-city counts
    out = []
    for c in base:
        kind, ks = area[c["id"]]
        agg = defaultdict(int)
        for k in ks:
            for f, v in W[k].items():
                agg[f] += v
        st = c["state"]
        counts = {y: sum(agg[s] for s in ss) for y, ss in YIELD_SECTORS.items()}
        counts["faith"] = sum(worship[k] for k in ks)
        g = None
        if st in gsdp and st_pop.get(st):
            g = {"value": round(gsdp[st] * agg["pop"] / st_pop[st]), "year": GSDP_YEAR, "stateGsdpCr": gsdp[st],
                 "districtPop2011": agg["pop"], "statePop2011": st_pop[st]}
        counts["gold"] = g["value"] if g else None
        # districts by location quotient
        lq = []
        for s in SECTORS:
            share = agg[s[0]] / agg["total"] if agg["total"] else 0
            r = share / nat_share[s[0]]
            if r >= LQ_MIN and agg[s[0]] > 0:
                lq.append((r, s, share))
        lq.sort(key=lambda t: -t[0])
        dists = [{"type": s[3], "name": s[2].split(" (")[0], "sector": s[0], "lq": round(r, 2),
                  "share": round(share * 100, 2), "natShare": round(nat_share[s[0]] * 100, 2), "workers": agg[s[0]]}
                 for r, s, share in lq[:MAX_DISTRICTS]]
        title = lq[0][1][4] if lq else "Mixed Economy"
        shared = [x for x in share_groups[tuple(sorted(ks))] if x != c["id"]]
        rec = {k: c[k] for k in ["id", "name", "state", "lat", "lon", "population", "tier"]}
        if c.get("capital"):
            rec["capital"] = c["capital"]
        rec["title"] = title
        rec["districts"] = dists
        rec["area"] = {"rule": kind, "districts": [{"code": k, "name": mint[k]["name"], "state": st_of[k]} for k in ks],
                       "pop2011": agg["pop"], "sharedWith": shared}
        if kind == "metro":
            rec["area"]["why"] = A.METRO_WHY[c["id"]]
        rec["workers"] = {"total": agg["total"], **{s[0]: agg[s[0]] for s in SECTORS}}
        rec["counts"] = counts
        if g:
            rec["gsdpEst"] = g
        if c.get("facts"):
            rec["facts"] = c["facts"]
        out.append(rec)

    # ---- display scale: log between the smallest and largest city count
    scale = {}
    for y in ["food", "production", "gold", "science", "culture", "faith"]:
        vals = [r["counts"][y] for r in out if r["counts"][y]]
        scale[y] = (min(vals), max(vals))
    for r in out:
        yy = {}
        for y, (lo, hi) in scale.items():
            v = r["counts"][y]
            yy[y] = 0 if not v else max(1, min(30, int(round(1 + 29 * (math.log(v) - math.log(lo)) / (math.log(hi) - math.log(lo))))))
        r["yields"] = yy

    # ---- ranks on 8 measures, and 5 peers by a normalised feature vector
    MEAS = {
        "population": lambda r: r["population"],
        "workers": lambda r: r["workers"]["total"],
        "food": lambda r: r["counts"]["food"],
        "production": lambda r: r["counts"]["production"],
        "science": lambda r: r["counts"]["science"],
        "culture": lambda r: r["counts"]["culture"],
        "gold": lambda r: r["counts"]["gold"],
        "faith": lambda r: r["counts"]["faith"],
    }
    for m, f in MEAS.items():
        vals = [f(r) for r in out if f(r) is not None]
        for r in out:
            v = f(r)
            r.setdefault("ranks", {})[m] = None if v is None else [1 + sum(1 for x in vals if x > v), len(vals)]
    feats = []
    for r in out:
        t = r["workers"]["total"] or 1
        feats.append([math.log10(max(r["population"], 1)), math.log10(t)] + [r["workers"][s[0]] / t for s in SECTORS])
    F = np.array(feats)
    Z = (F - F.mean(0)) / F.std(0)
    for i, r in enumerate(out):
        same = set(r["area"]["sharedWith"])
        d = np.sqrt(((Z - Z[i]) ** 2).sum(1))
        order = [j for j in np.argsort(d) if j != i and out[j]["id"] not in same]
        r["peers"] = [{"id": out[j]["id"], "d": round(float(d[j]), 2)} for j in order[:5]]

    with open(OUT, "w", encoding="utf-8") as f:  # one city per line: readable diffs, small file
        f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in out) + "\n]\n")
    print("cities", len(out), "| India workers", nat_tot, "| worship points in districts", n_worship_total)
    print("scale", scale)
    print("no GSDP:", sorted({r["state"] for r in out if not r["counts"]["gold"]}))
    print("no districts:", [r["id"] for r in out if not r["districts"]])
    print("shared:", {k: v for k, v in share_groups.items() if len(v) > 1})


if __name__ == "__main__":
    main()
