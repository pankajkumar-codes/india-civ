"""Build data/world.json (the WorldFile contract in src/core/types.ts).

Run:  python3 pipeline/build_world.py      (downloads inputs to pipeline/cache/ on first run)
"""
import base64, json, math, os, sys, time
from collections import Counter

import numpy as np
import shapefile  # pyshp
import shapely
from PIL import Image
from shapely.geometry import shape, Polygon, MultiPolygon, LineString, MultiLineString, box, mapping
from shapely.ops import unary_union, linemerge

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import fetch  # noqa: E402
from geo import project, unproject, COS22, LON0, LAT0  # noqa: E402
import regions as RG  # noqa: E402

CACHE = os.path.join(HERE, "cache")
OUT = os.path.join(HERE, "..", "data", "world.json")
HEX_R = 8.0
BBOX = fetch.BBOX
SQ3 = math.sqrt(3)

# Terrain enum (must match src/core/types.ts)
OCEAN, COAST, LAKE, GRASS, PLAINS, FARM, DESERT, SALT, SCRUB, FOREST, JUNGLE, MANGROVE, MARSH, \
    HILLS, MOUNTAINS, SNOW, COLDDESERT, BEACH, OUTSIDE = range(19)
TERRAIN_NAMES = ["Ocean", "Coast", "Lake", "Grassland", "Plains", "Farmland", "Desert", "SaltFlat", "Scrub",
                 "Forest", "Jungle", "Mangrove", "Marsh", "Hills", "Mountains", "Snow", "ColdDesert", "Beach",
                 "OutsideLand"]

# datameet ST_NM -> (id, display name)
STATE_IDS = {
    "Andaman & Nicobar": ("AN", "Andaman and Nicobar Islands"), "Andhra Pradesh": ("AP", "Andhra Pradesh"),
    "Arunachal Pradesh": ("AR", "Arunachal Pradesh"), "Assam": ("AS", "Assam"), "Bihar": ("BR", "Bihar"),
    "Chandigarh": ("CH", "Chandigarh"), "Chhattisgarh": ("CT", "Chhattisgarh"),
    "Dadra and Nagar Haveli and Daman and Diu": ("DH", "Dadra and Nagar Haveli and Daman and Diu"),
    "Delhi": ("DL", "Delhi"), "Goa": ("GA", "Goa"), "Gujarat": ("GJ", "Gujarat"), "Haryana": ("HR", "Haryana"),
    "Himachal Pradesh": ("HP", "Himachal Pradesh"), "Jammu & Kashmir": ("JK", "Jammu and Kashmir"),
    "Jharkhand": ("JH", "Jharkhand"), "Karnataka": ("KA", "Karnataka"), "Kerala": ("KL", "Kerala"),
    "Ladakh": ("LA", "Ladakh"), "Lakshadweep": ("LD", "Lakshadweep"), "Madhya Pradesh": ("MP", "Madhya Pradesh"),
    "Maharashtra": ("MH", "Maharashtra"), "Manipur": ("MN", "Manipur"), "Meghalaya": ("ML", "Meghalaya"),
    "Mizoram": ("MZ", "Mizoram"), "Nagaland": ("NL", "Nagaland"), "Odisha": ("OR", "Odisha"),
    "Puducherry": ("PY", "Puducherry"), "Punjab": ("PB", "Punjab"), "Rajasthan": ("RJ", "Rajasthan"),
    "Sikkim": ("SK", "Sikkim"), "Tamil Nadu": ("TN", "Tamil Nadu"), "Telangana": ("TG", "Telangana"),
    "Tripura": ("TR", "Tripura"), "Uttar Pradesh": ("UP", "Uttar Pradesh"), "Uttarakhand": ("UT", "Uttarakhand"),
    "West Bengal": ("WB", "West Bengal"),
}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# ---------------------------------------------------------------- grid
X0, Y0 = project(BBOX[0], BBOX[3])          # top-left (minLon, maxLat)
X1, Y1 = project(BBOX[2], BBOX[1])          # bottom-right
HW = SQ3 * HEX_R
COLS = int(math.ceil((X1 - X0) / HW)) + 1
ROWS = int(math.ceil((Y1 - Y0) / (1.5 * HEX_R))) + 1
N = COLS * ROWS
ROW_I, COL_I = np.divmod(np.arange(N), COLS)
CX = X0 + HW * (COL_I + 0.5 * (ROW_I & 1))
CY = Y0 + 1.5 * HEX_R * ROW_I
CLON, CLAT = unproject(CX, CY)


def km_to_cell(x, y):
    """Projected km -> flat cell index (or -1 outside grid). Vectorised axial cube-rounding."""
    x = np.asarray(x, float) - X0
    y = np.asarray(y, float) - Y0
    q = (SQ3 / 3 * x - y / 3) / HEX_R
    r = (2 / 3 * y) / HEX_R
    s = -q - r
    rq, rr, rs = np.round(q), np.round(r), np.round(s)
    dq, dr, ds = abs(rq - q), abs(rr - r), abs(rs - s)
    m1 = (dq > dr) & (dq > ds)
    m2 = ~m1 & (dr > ds)
    rq = np.where(m1, -rr - rs, rq)
    rr = np.where(m2, -rq - rs, rr)
    rr = rr.astype(int); rq = rq.astype(int)
    col = rq + (rr - (rr & 1)) // 2
    ok = (col >= 0) & (col < COLS) & (rr >= 0) & (rr < ROWS)
    return np.where(ok, rr * COLS + col, -1)


def neighbours(idx):
    """6 neighbour flat indices for each idx (array), -1 where off-grid."""
    r, c = np.divmod(idx, COLS)
    odd = (r & 1).astype(bool)
    out = []
    for de, do in [((1, 0), (1, 0)), ((-1, 0), (-1, 0)), ((0, -1), (1, -1)), ((-1, -1), (0, -1)),
                   ((0, 1), (1, 1)), ((-1, 1), (0, 1))]:
        dc = np.where(odd, do[0], de[0]); dr = np.where(odd, do[1], de[1])
        cc, rr = c + dc, r + dr
        ok = (cc >= 0) & (cc < COLS) & (rr >= 0) & (rr < ROWS)
        out.append(np.where(ok, rr * COLS + cc, -1))
    return np.stack(out, 1)


NB = neighbours(np.arange(N))


def dilate(mask):
    m = mask.copy()
    for k in range(6):
        nb = NB[:, k]
        m |= np.where(nb >= 0, mask[np.maximum(nb, 0)], False)
    return m


def hex_distance(mask, maxd):
    """Hex steps from each cell to nearest True cell (capped at maxd+1)."""
    d = np.full(N, maxd + 1, np.int16)
    cur = mask.copy(); d[cur] = 0
    for i in range(1, maxd + 1):
        nxt = dilate(cur); d[nxt & ~cur] = i; cur = nxt
    return d


# ---------------------------------------------------------------- noise
def _hash(ix, iy, seed):
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 2147483647) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0


def value_noise(x, y, scale, seed):
    x = x / scale; y = y / scale
    ix, iy = np.floor(x), np.floor(y)
    fx, fy = x - ix, y - iy
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
    a, b = _hash(ix, iy, seed), _hash(ix + 1, iy, seed)
    c, d = _hash(ix, iy + 1, seed), _hash(ix + 1, iy + 1, seed)
    return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy


def fbm(x, y, scale, seed, octaves=3):
    tot, amp, norm = 0.0, 1.0, 0.0
    for o in range(octaves):
        tot = tot + amp * value_noise(x, y, scale / 2 ** o, seed + 17 * o)
        norm += amp; amp *= 0.5
    return tot / norm * 2 - 1   # ~[-1,1]


# ---------------------------------------------------------------- inputs
def load_states():
    r = shapefile.Reader(os.path.join(CACHE, "datameet", "Admin2"))
    names, geoms = [], []
    for sr in r.shapeRecords():
        names.append(sr.record[0]); geoms.append(shapely.make_valid(shape(sr.shape.__geo_interface__)))
    # topology-preserving simplification of the whole coverage (~150 m) for speed
    geoms = list(shapely.coverage_simplify(np.array(geoms, dtype=object), 0.0015))
    geoms = [shapely.make_valid(g) for g in geoms]
    order = sorted(range(len(names)), key=lambda i: STATE_IDS[names[i]][1])
    return [(STATE_IDS[names[i]][0], STATE_IDS[names[i]][1], geoms[i]) for i in order]


def load_geojson(name):
    with open(os.path.join(CACHE, "ne", name + ".geojson")) as f:
        return json.load(f)["features"]


def build_dem():
    z = fetch.DEM_Z
    tx0, tx1, ty0, ty1 = fetch.tile_range()
    W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
    dem = np.zeros((H, W), np.float32)
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            a = np.asarray(Image.open(os.path.join(CACHE, "dem", str(z), f"{tx}_{ty}.png")).convert("RGB"), np.float32)
            e = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
            dem[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = e
    n = 2 ** z * 256

    def sample(lon, lat):
        px = (lon + 180) / 360 * n - tx0 * 256
        r = np.radians(lat)
        py = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / math.pi) / 2 * n - ty0 * 256
        px = np.clip(px.astype(int), 0, W - 1); py = np.clip(py.astype(int), 0, H - 1)
        return dem[py, px]
    return sample


def cell_elevation(sample):
    # 1 + 6 + 12 + 18 sample points spread over the hex (rings at 0.3R, 0.6R, 0.9R)
    offs = [(0.0, 0.0)]
    for ring, cnt in [(0.3, 6), (0.6, 12), (0.88, 18)]:
        for k in range(cnt):
            a = 2 * math.pi * k / cnt + 0.2 * ring
            offs.append((ring * HEX_R * math.cos(a), ring * HEX_R * math.sin(a)))
    vals = np.empty((len(offs), N), np.float32)
    for i, (dx, dy) in enumerate(offs):
        lon, lat = unproject(CX + dx, CY + dy)
        vals[i] = sample(lon, lat)
    raw_mean = vals.mean(0)
    clip = np.maximum(vals, 0)  # land stats ignore sea-floor samples (else coastal/island cells look rugged)
    return raw_mean, clip.mean(0), clip.std(0), clip.max(0), clip.min(0)


# ---------------------------------------------------------------- polylines helpers
def explode_lines(geom):
    if geom.is_empty:
        return []
    if geom.geom_type == "LineString":
        return [geom]
    if geom.geom_type == "LinearRing":
        return [LineString(geom.coords)]
    if hasattr(geom, "geoms"):
        out = []
        for g in geom.geoms:
            out += explode_lines(g)
        return out
    return []


def km_polylines(geom_lonlat, tol_km, min_len_km=0.0):
    out = []
    merged = geom_lonlat
    try:
        if geom_lonlat.geom_type in ("MultiLineString", "GeometryCollection"):
            merged = linemerge([l for l in explode_lines(geom_lonlat)])
    except Exception:
        pass
    for l in explode_lines(merged):
        c = np.asarray(l.coords)
        if len(c) < 2:
            continue
        x, y = project(c[:, 0], c[:, 1])
        lk = LineString(np.column_stack([x, y])).simplify(tol_km, preserve_topology=False)
        if lk.length < min_len_km:
            continue
        pts = [[round(float(a), 1), round(float(b), 1)] for a, b in lk.coords]
        # drop consecutive duplicates after rounding
        ded = [pts[0]] + [p for i, p in enumerate(pts[1:]) if p != pts[i]]
        if len(ded) >= 2:
            out.append(ded)
    return out


# ---------------------------------------------------------------- main
def main():
    t0 = time.time()
    fetch.main()
    log(f"grid {COLS}x{ROWS} = {N} cells")

    states = load_states()
    log(f"loaded {len(states)} states ({time.time()-t0:.1f}s)")
    state = np.zeros(N, np.uint8)
    for i, (sid, _, g) in enumerate(states):
        shapely.prepare(g)
        inside = shapely.contains_xy(g, CLON, CLAT)
        state[inside & (state == 0)] = i + 1
    india = unary_union([g for _, _, g in states])
    shapely.prepare(india)

    # other countries' land (NE admin-0, excluding India) + minor islands
    countries = load_geojson("ne_10m_admin_0_countries")
    bb = box(BBOX[0] - 2, BBOX[1] - 2, BBOX[2] + 2, BBOX[3] + 2)
    other = []
    for f in countries:
        if f["properties"].get("ADM0_A3") == "IND":
            continue
        g = shapely.make_valid(shape(f["geometry"]))
        if g.intersects(bb):
            other.append(g.intersection(bb))
    for f in load_geojson("ne_10m_minor_islands"):
        g = shape(f["geometry"])
        if g.intersects(bb):
            other.append(shapely.make_valid(g))
    other = unary_union(other).difference(india.buffer(0.0))
    shapely.prepare(other)
    outside_land = (state == 0) & shapely.contains_xy(other, CLON, CLAT)

    # force-assign: every state part >= ~2 km2 without a cell gets its nearest cell; every state >= 1 cell
    AREA_MIN = 2.0 / (111.32 * 110.57 * COS22)
    for i, (sid, _, g) in enumerate(states):
        parts = list(g.geoms) if hasattr(g, "geoms") else [g]
        parts.sort(key=lambda p: -p.area)
        for pi, p in enumerate(parts):
            if p.area < AREA_MIN and pi > 0:
                continue
            rp = p.representative_point()
            ci = int(km_to_cell(*project(rp.x, rp.y)))
            if ci < 0:
                continue
            has = shapely.contains_xy(p, CLON[max(0, ci - 3 * COLS):ci + 3 * COLS], CLAT[max(0, ci - 3 * COLS):ci + 3 * COLS])
            if has.any() and (state[max(0, ci - 3 * COLS):ci + 3 * COLS][has] == i + 1).any():
                continue
            if state[ci] == 0 or (state == i + 1).sum() == 0:
                state[ci] = i + 1; outside_land[ci] = False
        if (state == i + 1).sum() == 0:
            rp = max(parts, key=lambda p: p.area).representative_point()
            ci = int(km_to_cell(*project(rp.x, rp.y)))
            state[ci] = i + 1; outside_land[ci] = False
    is_india = state > 0
    land = is_india | outside_land
    log(f"india cells {is_india.sum()}, outside land {outside_land.sum()} ({time.time()-t0:.1f}s)")

    # ---------------- elevation
    sample = build_dem()
    raw_mean, lmean, estd, emax, emin = cell_elevation(sample)
    emean = np.where(land, lmean, raw_mean)
    log(f"elevation sampled ({time.time()-t0:.1f}s)")

    # ---------------- lakes
    lakes = []
    for f in load_geojson("ne_10m_lakes"):
        g = shapely.make_valid(shape(f["geometry"]))
        if g.intersects(bb):
            lakes.append(g)
    lake_u = unary_union(lakes); shapely.prepare(lake_u)
    lake = shapely.contains_xy(lake_u, CLON, CLAT)

    # ---------------- rivers
    rivers_out, river = build_rivers(india)
    log(f"rivers: {len(rivers_out)} polylines ({time.time()-t0:.1f}s)")

    # ---------------- terrain
    terrain = classify(state, states, land, outside_land, lake, emean, estd, emax, emin, river)

    elevation = np.round(emean).astype(np.int16)
    elevation[land & (elevation < 0)] = 0
    elevation[~land & (elevation > 0)] = 0

    # ---------------- borders
    borders = build_borders(states, india, other)
    log(f"borders: {len(borders)} polylines ({time.time()-t0:.1f}s)")

    b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).astype(a.dtype.newbyteorder("<")).tobytes()).decode()
    world = {
        "meta": {
            "hexR": HEX_R, "cols": COLS, "rows": ROWS,
            "originX": round(X0, 4), "originY": round(Y0, 4),
            "bboxLonLat": list(BBOX),
            "generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "sources": [
                "State boundaries: DataMeet India community, datameet/maps States/Admin2 (CC BY 4.0)",
                "Rivers, lakes, coastline, neighbouring countries: Natural Earth 1:10m (public domain)",
                "Elevation: AWS Terrain Tiles / Mapzen terrarium (SRTM, GMTED, ETOPO1 et al.; see pipeline/README.md)",
                "Terrain classes: rule-based from elevation + hand-drawn climate regions (India Civ pipeline)",
            ],
        },
        "terrain": b64(terrain.astype(np.uint8)),
        "elevation": b64(elevation.astype(np.int16)),
        "state": b64(state.astype(np.uint8)),
        "river": b64(river.astype(np.uint8)),
        "states": [{"id": s[0], "name": s[1]} for s in states],
        "rivers": rivers_out,
        "borders": borders,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(world, f, separators=(",", ":"))
    # cache arrays for preview / stats
    np.savez_compressed(os.path.join(CACHE, "grid.npz"), terrain=terrain, state=state, river=river,
                        elevation=elevation, estd=estd)
    log(f"wrote {OUT} ({os.path.getsize(OUT)/1e6:.2f} MB) in {time.time()-t0:.1f}s")
    print_stats(terrain, state, states, river)
    # district layer (district/districts arrays + 'district' borders) is added on top of world.json
    import build_districts
    build_districts.main()


def print_stats(terrain, state, states, river):
    tc = Counter(terrain.tolist())
    print("terrain:", ", ".join(f"{TERRAIN_NAMES[k]}={tc[k]}" for k in range(19)))
    ic = Counter(terrain[state > 0].tolist())
    print("india terrain:", ", ".join(f"{TERRAIN_NAMES[k]}={ic[k]}" for k in sorted(ic)))
    sc = Counter(state.tolist())
    print(f"india cells: {(state > 0).sum()}  river cells: {(river > 0).sum()}")
    print("states:", " ".join(f"{i+1}:{s[0]}={sc[i+1]}" for i, s in enumerate(states)))
    missing = [s[0] for i, s in enumerate(states) if sc[i + 1] == 0]
    print("MISSING STATES:", missing if missing else "none")


# ---------------------------------------------------------------- rivers
RIVER_NAMES = {  # NE name -> (display name, size)
    "Ganges": ("Ganga", 3), "Brahmaputra": ("Brahmaputra", 3), "Dihang": ("Brahmaputra", 3), "Indus": ("Indus", 3),
    "Yarlung": ("Yarlung Tsangpo", 2), "Yamuna": ("Yamuna", 2), "Sutlej": ("Sutlej", 2), "Chenab": ("Chenab", 2),
    "Jhelum": ("Jhelum", 2), "Godävari": ("Godavari", 3), "Krishna": ("Krishna", 2), "Narmada": ("Narmada", 2),
    "Mahäna Nadï": ("Mahanadi", 2), "Ghäghara": ("Ghaghara", 2), "Cauvery": ("Kaveri", 2), "Tapi": ("Tapti", 2),
    "Gandak": ("Gandak", 2), "Sapt": ("Kosi", 2), "Son": ("Son", 2), "Chambal": ("Chambal", 2),
    "Ravi": ("Ravi", 1), "Beas": ("Beas", 1), "Betwa": ("Betwa", 1), "Tungabhadra": ("Tungabhadra", 1),
    "Bhima": ("Bhima", 1), "Penner": ("Penner", 1), "Wainganga": ("Wainganga", 1), "Indravati": ("Indravati", 1),
    "Brahmani": ("Brahmani", 1), "Mahi": ("Mahi", 1), "Banas": ("Banas", 1), "Tista": ("Teesta", 1),
    "Parbati": ("Parbati", 1), "Palar": ("Palar", 1), "Tel": ("Tel", 1), "Sankh": ("Sankh", 1),
    "Balak": ("Barak", 1), "Mamas": ("Manas", 1), "Luhit": ("Lohit", 1), "Kolidam": ("Kollidam", 1),
    "Mahaweli": ("Mahaweli", 1),
}
UNNAMED = [  # NE features with no name: (bbox centre lon, lat) -> name
    ((86.3, 22.55), "Subarnarekha", 1), ((93.15, 27.6), "Subansiri", 1),
]
# hand-traced (approximate) courses for rivers missing from Natural Earth 1:10m
HAND_RIVERS = [
    ("Damodar", 1, [(84.6, 23.75), (85.5, 23.7), (86.1, 23.65), (86.8, 23.7), (87.3, 23.5), (87.85, 23.2), (88.0, 22.8), (88.1, 22.3)]),
    ("Hooghly", 2, [(87.93, 24.8), (88.15, 24.2), (88.25, 23.6), (88.4, 23.0), (88.35, 22.57), (88.15, 22.25), (88.05, 21.7)]),
    ("Sabarmati", 1, [(73.3, 24.4), (73.0, 24.0), (72.8, 23.5), (72.58, 23.03), (72.4, 22.6), (72.3, 22.25)]),
    ("Luni", 1, [(74.6, 26.45), (74.0, 26.2), (73.4, 26.0), (72.8, 25.95), (72.25, 25.85), (71.8, 25.4), (71.4, 24.9), (71.15, 24.35)]),
]


def build_rivers(india):
    feats = load_geojson("ne_10m_rivers_lake_centerlines")
    bb = box(*BBOX)
    groups = {}
    for f in feats:
        p = f["properties"]
        g = shape(f["geometry"])
        if not g.intersects(bb):
            continue
        nm = p.get("name")
        info = RIVER_NAMES.get(nm) if nm else None
        if not nm:
            c = g.centroid
            for (lo, la), name, size in UNNAMED:
                if abs(c.x - lo) < 0.6 and abs(c.y - la) < 0.6:
                    info = (name, size)
        if not info:
            continue
        groups.setdefault(info, []).extend(explode_lines(g.intersection(bb)))
    for name, size, pts in HAND_RIVERS:
        groups.setdefault((name, size), []).append(LineString(pts))

    river = np.zeros(N, np.uint8)
    out = []
    for (name, size), lines in groups.items():
        merged = linemerge(lines) if len(lines) > 1 else lines[0]
        for pl in km_polylines(merged, 1.2, min_len_km=15):
            out.append({"name": name, "size": size, "points": pl})
            ls = LineString(pl)
            n = max(2, int(ls.length / 2.0))
            pts = [ls.interpolate(t, normalized=True) for t in np.linspace(0, 1, n)]
            ci = km_to_cell([p.x for p in pts], [p.y for p in pts])
            ci = ci[ci >= 0]
            river[ci] = np.maximum(river[ci], size)
    out.sort(key=lambda r: (-r["size"], r["name"]))
    return out, river


# ---------------------------------------------------------------- borders
def build_borders(states, india, other):
    out = []
    outline = india.boundary
    near_other = other.buffer(0.05)
    intl = outline.intersection(near_other)
    coast = outline.difference(near_other)
    for pl in km_polylines(intl, 1.0, 2):
        out.append({"kind": "international", "points": pl})
    internal = unary_union([g.boundary for _, _, g in states]).difference(outline.buffer(0.002))
    for pl in km_polylines(internal, 1.0, 3):
        out.append({"kind": "state", "points": pl})
    for pl in km_polylines(coast, 1.0, 3):
        out.append({"kind": "coast", "points": pl})
    # coastlines of neighbouring lands (Sri Lanka, Myanmar, Pakistan, ...), outside India
    cl = []
    for f in load_geojson("ne_10m_coastline"):
        g = shape(f["geometry"])
        if g.intersects(box(*BBOX)):
            cl.append(g.intersection(box(*BBOX)))
    ncoast = unary_union(cl).difference(india.buffer(0.08))
    for pl in km_polylines(ncoast, 1.5, 6):
        out.append({"kind": "coast", "points": pl})
    return out


# ---------------------------------------------------------------- terrain
def classify(state, states, land, outside_land, lake, emean, estd, emax, emin, river):
    ids = {s[0]: i + 1 for i, s in enumerate(states)}
    sid = np.array([""] + [s[0] for s in states])[state]
    lon, lat = CLON, CLAT
    # warped coordinates for organic region edges
    wl = lon + 0.55 * fbm(lon, lat, 2.2, 11, 4)
    wt = lat + 0.55 * fbm(lon, lat, 2.2, 23, 4)
    n1 = fbm(lon, lat, 0.9, 101)          # patchiness
    n2 = fbm(lon, lat, 0.5, 202, 2)
    hsh = _hash(COL_I, ROW_I, 7)           # per-cell white noise in [0,1]

    def inr(poly, warped=True):
        return shapely.contains_xy(Polygon(poly), wl if warped else lon, wt if warped else lat)

    T = np.full(N, OCEAN, np.uint8)
    water = ~land
    # --- water
    dland = hex_distance(land, 3)
    T[water & ((dland <= 1) | ((dland <= 3) & (emean > -60)))] = COAST
    T[water & lake] = LAKE
    T[outside_land] = OUTSIDE
    T[outside_land & lake] = LAKE

    L = state > 0
    relief = emax - emin
    t = np.full(N, PLAINS, np.uint8)

    # baseline plateau: grassland vs plains by a wetness proxy
    wet = (lon - 78.0) / 6 + (lat - 20) / 10 + 0.35 * n1
    t[:] = np.where(wet > 0.05, GRASS, PLAINS)
    t[inr(RG.MALWA)] = GRASS

    # semi-arid
    scrub = inr(RG.SCRUB_NW) | (inr(RG.DECCAN_DRY) & (n1 > -0.25)) | inr(RG.TN_DRY)
    t[scrub] = SCRUB

    # forests
    forest = (inr(RG.CENTRAL_FOREST) & (n1 > -0.3)) | (inr(RG.EAST_GHAT_FOREST) & (n1 > -0.1))
    forest |= inr(RG.SAHYADRI) & (emean > 80)
    forest |= inr(RG.MALNAD) & (n1 > -0.4)
    forest |= inr(RG.TERAI) & (n2 > -0.2)
    t[forest] = FOREST

    # farmland: Indo-Gangetic plain, deltas, coastal rice belts
    farm = inr(RG.IGP) & (emean < 330)
    for d in RG.DELTAS:
        farm |= inr(d, warped=False)
    farm |= inr(RG.CENTRAL_GUJARAT)
    t[farm] = FARM

    dsea = hex_distance(~land & ~lake, 3)
    coastal_rice = L & (dsea <= 2) & (emean < 60) & (
        np.isin(sid, ["KL", "AP", "OR", "TN", "PY", "WB"]) )
    t[coastal_rice & (hsh > 0.15)] = FARM

    # Assam valley: farmland with marshy floodplain
    assam_v = inr(RG.ASSAM_VALLEY, warped=False) & (emean < 220)
    t[assam_v] = FARM
    t[assam_v & ((river >= 2) & (n2 > -0.3) | (n2 > 0.45))] = MARSH
    t[inr(RG.KUTTANAD, warped=False)] = MARSH

    # jungle
    jungle = inr(RG.WG_WET) & (emean > 60)
    ne = np.isin(sid, ["AR", "AS", "ML", "NL", "MN", "MZ", "TR"]) & ~assam_v
    jungle |= ne & (emean > 40)
    t[ne & (emean <= 40)] = FARM
    jungle |= (sid == "AN") | (sid == "SK") & (emean < 2500)
    jungle |= np.isin(sid, ["WB"]) & inr(RG.TERAI) & (lon > 88) & (n2 > 0)
    t[jungle] = JUNGLE

    # deserts
    thar = inr(RG.THAR) & (emean < 450)
    t[thar] = DESERT
    t[thar & (n2 > 0.55)] = SCRUB
    salt = (inr(RG.RANN_GREAT, warped=False) | inr(RG.RANN_LITTLE, warped=False)) & (emean < 30)
    t[salt] = SALT

    # relief: hills / mountains
    wetbelt = jungle | (sid == "AN")
    hills = ((estd > 95) | (relief > 420) | ((emean > 1100) & (estd > 55)))
    hills &= ~(wetbelt & (estd < 170))
    hills |= (estd > 60) & inr(RG.ARAVALLI) & (emean > 300)
    t[hills] = HILLS
    # forested lower/middle Himalaya (J&K .. Uttarakhand)
    himf = inr(RG.W_HIMALAYA, warped=False) & (emean > 550) & (emean < 2700) & (n2 > -0.35)
    t[himf] = FOREST
    t[inr(RG.KASHMIR_VALLEY, warped=False) & (emean < 2100) & (estd < 200)] = FARM
    mount = (emean > 2600) | ((emean > 1500) & (estd > 330)) | (estd > 520)
    t[mount] = MOUNTAINS

    # cold desert plateau (Ladakh, Spiti, Aksai Chin) where not too rugged
    cold = inr(RG.COLD_DESERT, warped=False) & (emean > 2900) & (estd < 480)
    t[cold] = COLDDESERT
    snow = (emean > 5000) & ((emax > 6000) | (estd > 380))
    snow |= (emean > 5700) | ((emean > 4400) & (emax > 6400))
    snow |= ~cold & (emean > 4900)
    snow &= ~cold | (emax > 6300) | (emean > 5800)
    t[snow] = SNOW

    # mangroves
    mang = inr(RG.SUNDARBANS, warped=False) | inr(RG.BHITARKANIKA, warped=False)
    mang |= (sid == "AN") & (dsea <= 1) & (hsh < 0.35)
    t[mang & L & (emean < 25)] = MANGROVE
    t[(sid == "AN") & (dsea <= 1) & (hsh < 0.3)] = MANGROVE

    # beaches: sparing sprinkle on famous coasts
    beachy = L & (dsea == 1) & (emean < 40) & ~mang & np.isin(t, [FARM, GRASS, PLAINS, JUNGLE, FOREST, SCRUB])
    bzone = np.zeros(N, bool)
    for poly in RG.BEACH_COASTS:
        bzone |= inr(poly, warped=False)
    t[beachy & bzone & (hsh > 0.62)] = BEACH

    # Lakshadweep: coral islands -> beaches with palm jungle
    ld = sid == "LD"
    t[ld] = np.where(hsh[ld] > 0.4, BEACH, JUNGLE)

    T[L] = t[L]
    T[L & lake] = LAKE
    return T


if __name__ == "__main__":
    main()
