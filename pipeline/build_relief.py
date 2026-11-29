"""Build data/relief.b64 (base64 of the binary described below): the real-world relief raster for the 3D view (src/view3d/relief.ts decodes it).

  python3 pipeline/build_relief.py        (needs pipeline/cache from fetch.py / build_world.py and data/world.json)

Contents, all on a regular raster in the app's projected km plane (pipeline/geo.py), covering exactly the hex
grid's bounding box [MAP_X0, MAP_X0+MAP_W] x [MAP_Y0, MAP_Y0+MAP_H] (pixel centres at x0+(i+.5)*px):
  * height   uint16 = (metres + 11000) / 4 (4 m steps; sea floor coarser), bilinear-resampled from the
             AWS terrarium tiles (SRTM / GMTED / ETOPO1). Lakes are flattened to their water level.
  * land     uint8 land coverage 0..255 from Natural Earth 1:10m land + minor islands (4x4 supersampled ->
             anti-aliased real shoreline)
  * lake     uint8 lake coverage 0..255 from Natural Earth 1:10m lakes
  * cover    RGBA8 at quarter resolution (6 km): R tree cover, G aridity (sand / bare), B cropland, A salt flat;
             India from world.json terrain classes, neighbouring countries from hand-drawn regions (below),
             smoothed so no hex edges survive. Elevation zones (snow, alpine, treeline) are added in the shader.
Encoding: header (u32 length + JSON) then zlib blobs; the height plane is MED-predicted (LOCO-I) and the
zig-zagged residual split into low/high byte planes, the 8-bit planes are left-delta coded.
"""
import base64, json, math, os, sys, time, zlib

import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage
from shapely.geometry import shape, box, Polygon

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import fetch  # noqa: E402
from geo import project, unproject  # noqa: E402
import regions as RG  # noqa: E402

CACHE = os.path.join(HERE, "cache")
ROOT = os.path.join(HERE, "..")
OUT = os.path.join(ROOT, "data", "relief.b64")   # base64 text: imported with Vite `?raw` (sync, both builds)
PX = 1.5            # km per pixel
OFF = 11000         # height offset (m)
Q = 4               # height step (m): stored value = round((m + OFF) / Q)

# Terrain enum (src/core/types.ts)
OCEAN, COAST, LAKE, GRASS, PLAINS, FARM, DESERT, SALT, SCRUB, FOREST, JUNGLE, MANGROVE, MARSH, \
    HILLS, MOUNTAINS, SNOW, COLDDESERT, BEACH, OUTSIDE = range(19)


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# --------------------------------------------------------------------------- grid
world = json.load(open(os.path.join(ROOT, "data", "world.json")))
meta = world["meta"]
R = meta["hexR"]; HW = math.sqrt(3) * R; RS = 1.5 * R
COLS, ROWS = meta["cols"], meta["rows"]; N = COLS * ROWS
OX, OY = meta["originX"], meta["originY"]
MAP_X0, MAP_Y0 = OX - HW / 2, OY - R
MAP_W, MAP_H = HW * (COLS + 0.5), RS * (ROWS - 1) + 2 * R
W, H = int(math.ceil(MAP_W / PX)), int(math.ceil(MAP_H / PX))
terrain = np.frombuffer(base64.b64decode(world["terrain"]), np.uint8)[:N]
state = np.frombuffer(base64.b64decode(world["state"]), np.uint8)[:N]

XS = MAP_X0 + (np.arange(W) + 0.5) * PX
YS = MAP_Y0 + (np.arange(H) + 0.5) * PX
GX, GY = np.meshgrid(XS, YS)
LON, LAT = unproject(GX, GY)


def km_to_cell(x, y):
    x = np.asarray(x, float) - OX; y = np.asarray(y, float) - OY
    q = (math.sqrt(3) / 3 * x - y / 3) / R; r = (2 / 3 * y) / R; s = -q - r
    rq, rr, rs = np.round(q), np.round(r), np.round(s)
    dq, dr, ds = abs(rq - q), abs(rr - r), abs(rs - s)
    m1 = (dq > dr) & (dq > ds); m2 = ~m1 & (dr > ds)
    rq = np.where(m1, -rr - rs, rq); rr = np.where(m2, -rq - rs, rr)
    row = rr.astype(int); col = (rq + (row - (row & 1)) / 2).astype(int)
    ok = (col >= 0) & (col < COLS) & (row >= 0) & (row < ROWS)
    return np.where(ok, row * COLS + col, -1)


# --------------------------------------------------------------------------- DEM
def dem_sample():
    z = fetch.DEM_Z
    tx0, tx1, ty0, ty1 = fetch.tile_range()
    Wd, Hd = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
    dem = np.zeros((Hd, Wd), np.float32)
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            a = np.asarray(Image.open(os.path.join(CACHE, "dem", str(z), f"{tx}_{ty}.png")).convert("RGB"), np.float32)
            dem[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = \
                a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    n = 2 ** z * 256
    px = (LON + 180) / 360 * n - tx0 * 256 - 0.5
    r = np.radians(LAT)
    py = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / math.pi) / 2 * n - ty0 * 256 - 0.5
    return ndimage.map_coordinates(dem, [py.ravel(), px.ravel()], order=1, mode="nearest").reshape(H, W)


# --------------------------------------------------------------------------- vector rasterising
def load_ne(name):
    with open(os.path.join(CACHE, "ne", name + ".geojson")) as f:
        return json.load(f)["features"]


def rasterize(geoms, ss=4):
    """anti-aliased coverage (uint8) of lon/lat polygons on the output raster"""
    img = Image.new("L", (W * ss, H * ss), 0)
    d = ImageDraw.Draw(img)
    bb = box(fetch.BBOX[0] - 1, fetch.BBOX[1] - 1, fetch.BBOX[2] + 1, fetch.BBOX[3] + 1)

    def ring(coords):
        xy = np.array([project(lon, lat) for lon, lat in coords])
        return list(map(tuple, np.c_[(xy[:, 0] - MAP_X0) / PX * ss, (xy[:, 1] - MAP_Y0) / PX * ss]))

    for g in geoms:
        if not g.intersects(bb):
            continue
        g = g.intersection(bb)
        polys = list(g.geoms) if hasattr(g, "geoms") else [g]
        for p in polys:
            if p.geom_type != "Polygon" or p.is_empty:
                continue
            d.polygon(ring(p.exterior.coords), fill=255)
            for h in p.interiors:
                d.polygon(ring(h.coords), fill=0)
    a = np.asarray(img, np.float32).reshape(H, ss, W, ss).mean((1, 3))
    return np.round(a).astype(np.uint8)


# --------------------------------------------------------------------------- land cover
# neighbouring countries (hex class OutsideLand): hand-drawn, deliberately approximate regions (lon, lat)
PAK_ARID = [(60.5, 23.5), (60.5, 38.0), (71.5, 38.0), (71.6, 34.5), (70.3, 33.4), (70.0, 31.5), (70.8, 29.8),
            (69.6, 28.2), (68.5, 27.0), (68.4, 25.0), (67.2, 24.2), (66.0, 24.6)]
INDUS = [(71.5, 34.3), (73.6, 33.9), (74.6, 32.6), (74.6, 31.0), (73.6, 29.6), (71.9, 28.4), (70.2, 27.6),
         (69.0, 26.2), (68.6, 24.6), (67.6, 24.2), (67.7, 25.4), (68.6, 27.4), (70.6, 29.2), (71.4, 30.8), (71.0, 32.6)]
THAR_PK = [(69.0, 24.4), (69.5, 27.2), (70.8, 28.8), (72.3, 29.8), (73.0, 29.4), (71.6, 27.8), (70.4, 25.4)]
TIBET = [(77.5, 36.5), (78.5, 33.0), (79.4, 32.3), (80.5, 30.6), (81.6, 30.2), (83.6, 29.4), (85.6, 28.6),
         (88.0, 28.2), (89.6, 28.0), (91.5, 28.2), (93.5, 29.2), (95.0, 29.6), (99.0, 31.0), (99.0, 38.0), (77.0, 38.0)]
BANGLADESH = [(88.0, 26.6), (89.9, 26.4), (92.7, 25.2), (92.6, 20.6), (91.6, 22.0), (89.4, 21.6), (88.6, 22.4), (88.4, 24.2)]
MYANMAR_WET = [(92.2, 26.0), (98.8, 28.8), (99.0, 15.0), (97.0, 15.0), (94.0, 17.5), (92.0, 21.0)]
MYANMAR_DRY = [(94.4, 22.4), (95.0, 23.6), (96.4, 23.0), (96.6, 21.0), (95.8, 19.6), (94.9, 19.8)]
NEPAL_BHUTAN = [(80.0, 30.6), (83.6, 29.4), (88.2, 28.0), (92.2, 28.0), (92.2, 26.6), (88.2, 26.3), (84.0, 26.6), (80.0, 28.6)]
SRI_LANKA_WET = [(79.8, 7.6), (80.6, 7.9), (81.2, 6.8), (80.6, 5.9), (79.9, 6.3)]
SRI_LANKA = [(79.6, 9.9), (80.4, 9.9), (81.9, 7.8), (81.9, 6.0), (80.0, 5.8), (79.6, 7.5)]
SUNDARBANS_BD = [(88.6, 21.6), (88.7, 22.4), (89.9, 22.4), (89.95, 21.6)]

# class -> (tree, arid, crop, salt)
CW = {
    GRASS: (0.20, 0.10, 0.45, 0), PLAINS: (0.08, 0.35, 0.55, 0), FARM: (0.08, 0.05, 1.0, 0),
    DESERT: (0.0, 1.0, 0.0, 0), SALT: (0.0, 0.3, 0.0, 1), SCRUB: (0.12, 0.6, 0.2, 0),
    FOREST: (0.78, 0.05, 0.10, 0), JUNGLE: (1.0, 0.0, 0.05, 0), MANGROVE: (0.95, 0.0, 0.0, 0),
    MARSH: (0.35, 0.0, 0.55, 0), COLDDESERT: (0.0, 1.0, 0.0, 0), BEACH: (0.25, 0.5, 0.2, 0),
}


def inr(poly):
    p = Polygon(poly); shapely.prepare(p)
    return shapely.contains_xy(p, LON, LAT)


def cover_layer(land, elev):
    cell = km_to_cell(GX, GY)
    t = np.where(cell >= 0, terrain[np.maximum(cell, 0)], OCEAN)
    known = np.zeros((H, W), np.float32)
    ch = np.zeros((4, H, W), np.float32)
    for cls, w in CW.items():
        m = t == cls
        for k in range(4):
            ch[k][m] = w[k]
        known[m] = 1
    # outside India: hand-drawn regions, painted on their own layer and blurred wide (~20 km) so no polygon
    # outline survives, then merged where the hex class is OutsideLand
    out = (t == OUTSIDE) | ((land > 127) & (cell < 0))
    och = np.zeros((4, H, W), np.float32)
    def put(mask, w, kw=1.0):
        for k in range(4):
            och[k][mask] = w[k]
    put(np.ones_like(out), (0.45, 0.25, 0.35, 0), 0.25)                  # generic fallback (weak)
    put(inr(PAK_ARID), (0.02, 0.85, 0.05, 0))
    put(inr(INDUS), (0.06, 0.25, 0.75, 0))
    put(inr(THAR_PK), (0.0, 1.0, 0.0, 0))
    put(inr(TIBET), (0.0, 1.0, 0.0, 0))
    put(inr(NEPAL_BHUTAN), (0.75, 0.05, 0.30, 0))
    put(inr(NEPAL_BHUTAN) & (elev < 300), (0.15, 0.05, 1.0, 0))      # Nepal Terai farmland
    put(inr(BANGLADESH), (0.15, 0.0, 1.0, 0))
    put(inr(SUNDARBANS_BD), (0.95, 0.0, 0.0, 0))
    put(inr(MYANMAR_WET), (0.92, 0.0, 0.15, 0))
    put(inr(MYANMAR_DRY), (0.20, 0.45, 0.55, 0))
    put(inr(SRI_LANKA), (0.40, 0.15, 0.55, 0))
    put(inr(SRI_LANKA_WET), (0.90, 0.0, 0.25, 0))
    for k in range(4):
        ch[k][out] = ndimage.gaussian_filter(och[k], 20 / PX)[out]
    known[out] = 1
    # Hills / Mountains / Snow / water: unknown -> filled from the surroundings (normalized convolution)
    sig = 3.5 / PX * 2  # ~7 km
    wk = ndimage.gaussian_filter(known, sig)
    res = []
    for k in range(4):
        num = ndimage.gaussian_filter(ch[k] * known, sig)
        v = num / np.maximum(wk, 1e-4)
        # wide fill where nothing known nearby
        wk2 = ndimage.gaussian_filter(known, sig * 5); num2 = ndimage.gaussian_filter(ch[k] * known, sig * 5)
        v2 = num2 / np.maximum(wk2, 1e-4)
        a = np.clip(wk / 0.35, 0, 1)
        res.append(v * a + v2 * (1 - a))
    cov = np.clip(np.stack(res, -1), 0, 1)
    # quarter resolution (the field is smooth: ~7 km blur)
    h2, w2 = H // 4, W // 4
    cov = cov[:h2 * 4, :w2 * 4].reshape(h2, 4, w2, 4, 4).mean((1, 3))
    return np.round(cov * 255).astype(np.uint8)


# --------------------------------------------------------------------------- encoding
def med_residual(v):
    v = v.astype(np.int32)
    a = np.zeros_like(v); b = np.zeros_like(v); c = np.zeros_like(v)
    a[:, 1:] = v[:, :-1]; b[1:, :] = v[:-1, :]; c[1:, 1:] = v[:-1, :-1]
    a[1:, 0] = v[:-1, 0]  # first column: predict from above
    c[1:, 0] = v[:-1, 0]
    mx, mn = np.maximum(a, b), np.minimum(a, b)
    pred = np.where(c >= mx, mn, np.where(c <= mn, mx, a + b - c))
    pred[0, 0] = 0
    r = v - pred
    r = np.where(r >= 0, r * 2, -r * 2 - 1).astype(np.uint32)  # zigzag
    assert r.max() < 65536
    return r.astype(np.uint16)


def delta8(a):
    a = a.astype(np.int16)
    d = a.copy(); d[:, 1:] = a[:, 1:] - a[:, :-1]
    return (d & 255).astype(np.uint8)


def main():
    t0 = time.time()
    log(f"raster {W}x{H} @ {PX} km")
    elev = dem_sample()
    log(f"dem sampled ({time.time()-t0:.1f}s)")
    lands = [shape(f["geometry"]) for f in load_ne("ne_10m_land")] + [shape(f["geometry"]) for f in load_ne("ne_10m_minor_islands")]
    land = rasterize([shapely.make_valid(g) for g in lands])
    lakes = [shapely.make_valid(shape(f["geometry"])) for f in load_ne("ne_10m_lakes")]
    lake = rasterize(lakes)
    log(f"masks ({time.time()-t0:.1f}s)")

    # lakes: flatten each lake to its water level (low percentile of the DEM inside it)
    lab, nl = ndimage.label(lake > 96)
    if nl:
        idx = np.arange(1, nl + 1)
        lvl = ndimage.labeled_comprehension(elev, lab, idx, lambda v: np.percentile(v, 25), np.float32, 0)
        lm = lab > 0
        elev[lm] = lvl[lab[lm] - 1]
    # land never below sea level, sea floor never above it; coarse sea-floor steps (smooth, compresses well)
    fl = land / 255.0
    e_land = np.maximum(elev, 0.0)
    sea = np.clip(elev, -600.0, -2.0)   # deeper than ~600 m all reads as deep blue
    sea = ndimage.gaussian_filter(sea, 1.2)
    q = np.where(sea > -200, 4.0, 20.0)
    sea = np.round(sea / q) * q
    e = np.where(fl >= 0.5, e_land, np.where(fl > 0.02, np.maximum(e_land, 0) * fl, sea))
    hq = np.clip(np.round((e + OFF) / Q), 0, 65535).astype(np.uint16)

    cov = cover_layer(land, e)
    log(f"cover ({time.time()-t0:.1f}s)")

    r = med_residual(hq)
    lo = (r & 255).astype(np.uint8); hi = (r >> 8).astype(np.uint8)
    blobs = {
        "hlo": zlib.compress(lo.tobytes(), 9), "hhi": zlib.compress(hi.tobytes(), 9),
        "land": zlib.compress(delta8(land).tobytes(), 9), "lake": zlib.compress(delta8(lake).tobytes(), 9),
        "cover": zlib.compress(np.stack([delta8(cov[..., k]) for k in range(4)], -1).tobytes(), 9),
    }
    header = {"v": 1, "w": W, "h": H, "x0": MAP_X0, "y0": MAP_Y0, "px": PX, "off": OFF, "q": Q,
              "cw": cov.shape[1], "ch": cov.shape[0], "blobs": []}
    body = b""
    for k, b in blobs.items():
        header["blobs"].append([k, len(body), len(b)]); body += b
    hj = json.dumps(header, separators=(",", ":")).encode()
    hj += b" " * ((4 - len(hj) % 4) % 4)
    data = len(hj).to_bytes(4, "little") + hj + body
    with open(OUT, "wb") as f:
        f.write(base64.b64encode(data))
    for k, b in blobs.items():
        log(f"  {k}: {len(b)/1e6:.2f} MB")
    log(f"wrote {OUT} {len(data)/1e6:.2f} MB binary, {os.path.getsize(OUT)/1e6:.2f} MB base64 ({time.time()-t0:.1f}s); max elev {e.max():.0f} m")
    if "--preview" in sys.argv:
        prev = os.path.join(CACHE, "relief_preview.png")
        sh = np.clip((e - np.roll(e, 1, 1)) / 60 + 0.5, 0, 1)
        up = lambda a: np.pad(a.repeat(4, 0).repeat(4, 1), ((0, H - a.shape[0] * 4), (0, W - a.shape[1] * 4)), mode="edge") / 255
        Image.fromarray((np.clip(np.dstack([up(cov[..., 1]) * 0.5 + sh * 0.5, up(cov[..., 0]) * 0.5 + sh * 0.5,
                                            fl * 0.3 + sh * 0.5]), 0, 1) * 255).astype(np.uint8)).save(prev)
        log("preview", prev)


if __name__ == "__main__":
    main()
