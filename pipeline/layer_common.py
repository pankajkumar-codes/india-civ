"""Shared helpers for the data-layer builds (pipeline/build_<layer>.py).

- state_id(name): any common spelling of a state/UT name -> the repo's state id (data/states.json)
- DistrictMatcher: source district names -> repo district ids (data/districts.json), using the Census-2011 alias
  table in data/gen/districts_aliases.py, per-layer aliases, normalised names, and a reported fuzzy fallback
- upsert_source(): add/replace this layer's entries in data/sources.json (other generators' entries are kept)
- world grid helpers: India cells, cell centres in lon/lat, run-length encoding of a per-cell array
"""
import base64, difflib, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(ROOT, "data")
sys.path.insert(0, os.path.join(DATA, "gen"))
from districts_aliases import CENSUS_ALIAS  # noqa: E402
from geo import unproject  # noqa: E402


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def load_json(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


def write_json(name, obj):
    p = os.path.join(DATA, name)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    log(f"wrote data/{name}: {os.path.getsize(p):,} B")
    return p


def norm(s):
    s = str(s).replace("ü", "u").replace("Ü", "U").replace("&", " and ")
    return re.sub(r"[^a-z0-9]", "", s.lower())


# ------------------------------------------------------------------ states
STATES = load_json("states.json")
_STATE_NORM = {norm(s["name"]): s["id"] for s in STATES}
_STATE_EXTRA = {  # spelling variants used by ECI, IMD, DES, Census
    "orissa": "OR", "pondicherry": "PY", "uttaranchal": "UT", "nctofdelhi": "DL", "delhincr": "DL",
    "andamanandnicobar": "AN", "andamanandnicobarisland": "AN", "andamanandnicobarislands": "AN", "anislands": "AN",
    "dadraandnagarhaveli": "DH", "damananddiu": "DH", "dadraandnagarhavelianddamananddiu": "DH",
    "jammuandkashmir": "JK", "ladakh": "LA", "telengana": "TG",
}


def state_id(name):
    if name is None:
        return None
    n = norm(re.sub(r"\(\s*ut\s*\)", "", str(name), flags=re.I))
    n = re.sub(r"^(thenctof|nctof|nct|ut)", "", n) if n not in _STATE_NORM else n
    return _STATE_NORM.get(n) or _STATE_EXTRA.get(n)


# ------------------------------------------------------------------ districts
DISTRICTS = load_json("districts.json")
DIST_BY_ID = {d["id"]: d for d in DISTRICTS}


class DistrictMatcher:
    """Match (state id, source district name) -> repo district id."""

    def __init__(self, aliases=None, census2011=False, fuzzy=0.86):
        self.aliases = dict(aliases or {})
        if census2011:
            for k, v in CENSUS_ALIAS.items():
                self.aliases.setdefault(k, v)
        self.fuzzy = fuzzy
        self.by_state = {}
        for d in DISTRICTS:
            idx = self.by_state.setdefault(d["state"], {})
            idx.setdefault(norm(d["name"]), d["id"])
        for d in DISTRICTS:  # HQ names as a weaker key (e.g. "Bhabua" for Kaimur)
            if d.get("hq"):
                self.by_state[d["state"]].setdefault(norm(d["hq"]), d["id"])
        self.fuzzy_hits, self.misses, self._memo = [], [], {}

    def __call__(self, st, name):
        key = (st, name)
        if key not in self._memo:
            self._memo[key] = self._match(st, name)
        return self._memo[key]

    def _match(self, st, name):
        if not st or not name:
            return None
        name = str(name).strip()
        a = self.aliases.get((st, name))
        if a is None:
            a = self.aliases.get((st, name.title()))
        if a is not None:
            if a == "":
                return None  # explicitly unmatched
            if a in DIST_BY_ID:
                return a
            name = a
        idx = self.by_state.get(st, {})
        n = norm(name)
        if n in idx:
            return idx[n]
        for suf in ("district", "dist"):
            if n.endswith(suf) and n[: -len(suf)] in idx:
                return idx[n[: -len(suf)]]
        if self.fuzzy:
            m = difflib.get_close_matches(n, list(idx), n=1, cutoff=self.fuzzy)
            if m:
                self.fuzzy_hits.append((st, name, DIST_BY_ID[idx[m[0]]]["name"]))
                return idx[m[0]]
        self.misses.append((st, name))
        return None

    def rate(self):
        """(matched, total) over distinct source names"""
        tot = len(self._memo)
        return tot - sum(1 for v in self._memo.values() if v is None), tot

    def report(self, label):
        if self.fuzzy_hits:
            log(f"[{label}] fuzzy matches ({len(self.fuzzy_hits)}): " + "; ".join(f"{s}:{a}->{b}" for s, a, b in self.fuzzy_hits))
        if self.misses:
            log(f"[{label}] unmatched ({len(self.misses)}): " + "; ".join(f"{s}:{a}" for s, a in self.misses))


def resolve_parent(did, have):
    """Walk the districts.json parent chain until a district with data is found (for Census-2011-based layers)."""
    seen = set()
    while did and did not in have and did not in seen:
        seen.add(did)
        did = DIST_BY_ID.get(did, {}).get("parent")
    return did if did in have else None


# ------------------------------------------------------------------ sources.json
def upsert_source(entries):
    """entries: list of dicts {dataset, source, vintage, url?, license?}; replaces same-dataset entries in place."""
    p = os.path.join(DATA, "sources.json")
    with open(p, encoding="utf-8") as f:
        cur = json.load(f)
    names = {e["dataset"] for e in entries}
    pos = next((i for i, e in enumerate(cur) if e.get("dataset") in names), len(cur))
    rest = [e for e in cur if e.get("dataset") not in names]
    pos = min(pos, len(rest))
    out = rest[:pos] + entries + rest[pos:]
    with open(p, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")


# ------------------------------------------------------------------ world grid
def world_grid():
    """Decoded per-cell arrays from data/world.json plus cell-centre lon/lat."""
    import numpy as np
    w = load_json("world.json")
    m = w["meta"]
    cols, rows, R = m["cols"], m["rows"], m["hexR"]
    n = cols * rows
    state = np.frombuffer(base64.b64decode(w["state"]), np.uint8)[:n]
    district = np.frombuffer(base64.b64decode(w["district"]), np.uint16)[:n] if w.get("district") else np.zeros(n, np.uint16)
    r, c = np.divmod(np.arange(n), cols)
    hw = np.sqrt(3) * R
    cx = m["originX"] + hw * (c + 0.5 * (r & 1))
    cy = m["originY"] + 1.5 * R * r
    lon, lat = unproject(cx, cy)
    return {"meta": m, "n": n, "state": state, "district": district, "states": [s["id"] for s in w["states"]],
            "districts": [d["id"] for d in w.get("districts", [])], "lon": lon, "lat": lat, "cx": cx, "cy": cy}


def rle(values):
    """Run-length encode a 1-D int sequence as a flat list [v0, n0, v1, n1, ...]."""
    out = []
    prev, cnt = None, 0
    for v in values:
        v = int(v)
        if v == prev:
            cnt += 1
        else:
            if prev is not None:
                out += [prev, cnt]
            prev, cnt = v, 1
    if prev is not None:
        out += [prev, cnt]
    return out
