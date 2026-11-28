"""Shared helpers for the advisor dataset generators (indicators, military, hazards, commerce)."""
import json, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)

STATE_ORDER = "AP AR AS BR CT GA GJ HR HP JH KA KL MP MH MN ML MZ NL OR PB RJ SK TN TG TR UP UT WB AN CH DH DL JK LA LD PY".split()

def load(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)

def dump(name, obj):
    path = os.path.join(DATA, name)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("wrote", path)

def V(s):
    """Parse 'AP 1.2 AR 3 ...' into {state: number}. '-' means missing (omitted)."""
    toks = s.split(); out = {}
    for k, v in zip(toks[0::2], toks[1::2]):
        assert k in STATE_ORDER, k
        assert k not in out, ("dup", k)
        if v == "-": continue
        x = float(v.replace(",", ""))
        out[k] = int(x) if x.is_integer() and "." not in v else x
    return out

def cities():
    c = load("cities.json"); return c if isinstance(c, list) else c["cities"]

def nearest_state(lat, lon, cl=None):
    """State of the nearest listed city (rough point-in-state proxy)."""
    cl = cl or cities()
    best = min(cl, key=lambda c: (c["lat"] - lat) ** 2 + ((c["lon"] - lon) * math.cos(math.radians(lat))) ** 2)
    return best["state"]

def signed_area(poly):
    a = 0.0
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        a += x1 * y2 - x2 * y1
    return a / 2

def ccw(poly):
    """Return polygon as CCW (positive signed area in lon/lat), open ring."""
    if poly[0] == poly[-1]: poly = poly[:-1]
    return poly if signed_area(poly) > 0 else poly[::-1]
