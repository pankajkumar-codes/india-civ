"""City -> Census 2011 district(s): the published rule behind every city count.

RULE (shown in the city panel and the Almanac):
  A city's counts are the counts of its home Census 2011 district: the 2011 district that contains the city's
  map point. A few metros whose core spans more than one 2011 district list those districts explicitly
  (METRO below). No 2011 district is used by two metros, and a metro never takes a district whose own city is
  listed separately (Gurugram, Noida, Ghaziabad and Faridabad keep their own districts, so Delhi is the 9
  districts of the NCT only). Smaller towns that share a district with a bigger listed city report the same
  district counts and say so.

Districts are Census 2011 districts (640), because the worker tables are 2011 tables. A current district
created after 2011 is traced back to the 2011 district it was carved from (data/districts.json `parent`).
"""
import base64, csv, json, math, os, re, sys

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
from geo import project  # noqa: E402

SRC = os.path.join(ROOT, "pipeline", "cache", "cities", "src")

# Districts are written "<Census 2011 state code>:<2011 district name as spelled in the Census table>".
# (Telangana's districts are under Andhra Pradesh, code 28, in 2011.)
# Metros whose core spans several Census 2011 districts; the reason is shown in the city panel (METRO_WHY).
METRO = {
    "delhi": ["7:" + n for n in ["North West", "North", "North East", "East", "New Delhi", "Central", "West",
                                  "South West", "South"]],
    "mumbai": ["27:Mumbai Suburban", "27:Mumbai"],
    "hyderabad": ["28:Hyderabad", "28:Rangareddy"],
}
METRO_WHY = {
    "delhi": "Delhi is counted as the National Capital Territory: all 9 of its 2011 districts. Gurugram, Noida (Gautam Buddha Nagar), "
             "Ghaziabad and Faridabad are listed as their own cities and are not included.",
    "mumbai": "Greater Mumbai is two 2011 districts, Mumbai (island city) and Mumbai Suburban, and both are counted. Thane district is not "
              "included (Vasai-Virar is listed separately there).",
    "hyderabad": "Hyderabad district is only the old city core; most of the municipal corporation and the "
                 "HITEC City/Gachibowli area lie in Rangareddy district (2011), so both are counted.",
}
# The home district comes from the 8 km map hex under the city's point. Where that hex belongs to a
# neighbouring district, or to no district (coast, islands), the 2011 district is set here.
HOME_FIX = {
    "kolkata": "19:Kolkata", "srinagar": "1:Srinagar", "raipur": "22:Raipur", "gangtok": "11:East District",
    "daman": "25:Daman", "silvassa": "26:Dadra & Nagar Haveli", "mohali": "3:Sahibzada Ajit Singh Nagar",
    "ambala": "6:Ambala", "haridwar": "5:Hardwar", "visakhapatnam": "28:Visakhapatnam", "kollam": "32:Kollam",
    "agartala": "16:West Tripura", "port-blair": "35:South Andaman", "kavaratti": "31:Lakshadweep",
    "somnath": "24:Junagadh", "karwar": "29:Uttara Kannada", "kanyakumari": "33:Kanniyakumari",
    "kakinada": "28:East Godavari", "vasco-da-gama": "30:South Goa", "campbell-bay": "35:Nicobars",
    "sullurpeta": "28:Sri Potti Sriramulu Nellore",
}

ST_CODE2011 = {  # Census 2011 state code -> map state id (Telangana districts are under AP=28 in 2011)
    "1": "JK", "2": "HP", "3": "PB", "4": "CH", "5": "UT", "6": "HR", "7": "DL", "8": "RJ", "9": "UP", "10": "BR",
    "11": "SK", "12": "AR", "13": "NL", "14": "MN", "15": "MZ", "16": "TR", "17": "ML", "18": "AS", "19": "WB",
    "20": "JH", "21": "OR", "22": "CT", "23": "MP", "24": "GJ", "25": "DD", "26": "DH", "27": "MH", "28": "AP",
    "29": "KA", "30": "GA", "31": "LD", "32": "KL", "33": "TN", "34": "PY", "35": "AN",
}


def norm(s):
    return re.sub(r"[^a-z]", "", s.lower())


def load_mint(name="mint_all-workers-2011.csv"):
    """Census 2011 district rows (all ages, total) keyed 'SS-DDD' (2011 state + district code)."""
    out = {}
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        for x in csv.DictReader(f):
            if x["Age"] != "Total" or x["Rural_or_Urban"] != "Total":
                continue
            key = "%02d-%03d" % (int(x["State_Code"]), int(x["District_Code"]))
            x["name"] = re.sub(r"^District - ", "", x["Area_Name"]).strip()
            out[key] = x
    return out


def link_current_to_2011(mint):
    """data/districts.json id -> Census 2011 key. Districts with Census 2011 figures are matched to the
    worker table by state and exact 2011 population; post-2011 districts follow `parent` up the chain."""
    dj = json.load(open(os.path.join(ROOT, "data", "districts.json")))
    byid = {d["id"]: d for d in dj}
    bypop = {}
    for k, x in mint.items():
        bypop.setdefault(int(x["Total_Population"]), []).append(k)
    link, unmatched = {}, []
    for d in dj:
        c = d.get("census2011")
        if c and c.get("population"):
            ks = bypop.get(int(c["population"]), [])
            if len(ks) == 1:
                link[d["id"]] = ks[0]
            else:
                unmatched.append(d["id"])
    for d in dj:
        if d["id"] in link:
            continue
        p, seen = d.get("parent"), set()
        while p and p not in link and p not in seen:
            seen.add(p); p = byid.get(p, {}).get("parent")
        if p in link:
            link[d["id"]] = link[p]
        elif d["id"] not in unmatched:
            unmatched.append(d["id"])
    return link, unmatched, byid


class Grid:
    """data/world.json hex grid: lon/lat -> current district id (same cell maths as pipeline/build_world.py)."""
    def __init__(self):
        w = json.load(open(os.path.join(ROOT, "data", "world.json")))
        m = w["meta"]
        self.R, self.cols, self.rows = m["hexR"], m["cols"], m["rows"]
        self.x0, self.y0 = m["originX"], m["originY"]
        self.dist = np.frombuffer(base64.b64decode(w["district"]), "<u2")
        self.ids = [d["id"] for d in w["districts"]]

    def cells(self, lon, lat):
        lon, lat = np.asarray(lon, float), np.asarray(lat, float)
        x, y = project(lon, lat)
        x = np.asarray(x) - self.x0; y = np.asarray(y) - self.y0
        q = (math.sqrt(3) / 3 * x - y / 3) / self.R
        r = (2 / 3 * y) / self.R
        s = -q - r
        rq, rr, rs = np.round(q), np.round(r), np.round(s)
        dq, dr, ds = abs(rq - q), abs(rr - r), abs(rs - s)
        m1 = (dq > dr) & (dq > ds); m2 = ~m1 & (dr > ds)
        rq = np.where(m1, -rr - rs, rq); rr = np.where(m2, -rq - rs, rr)
        rr = rr.astype(int); rq = rq.astype(int)
        col = rq + (rr - (rr & 1)) // 2
        ok = (col >= 0) & (col < self.cols) & (rr >= 0) & (rr < self.rows)
        return np.where(ok, rr * self.cols + col, -1)

    def district_ids(self, lon, lat):
        c = self.cells(lon, lat)
        di = np.where(c >= 0, self.dist[np.clip(c, 0, None)], 0)
        return [self.ids[i - 1] if i > 0 else None for i in di]
