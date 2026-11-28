"""Add the district layer to data/world.json.

Run:  python3 pipeline/build_districts.py     (build_world.py also calls it at the end)

Inputs
  - District polygons: OpenStreetMap admin_level=5 boundaries (787 districts, ~Nov 2026) as packaged, with
    GoI-depiction border patches, in the `vardhan-maps` npm package (pinned version below). The tarball is
    downloaded to pipeline/cache/districts/ and the per-state high-resolution GeoJSON literals are read as
    JSON text (nothing from the package is executed).
  - data/world.json as written by build_world.py (grid + `state` array, which is not changed here).

Outputs (added to world.json)
  - district:  base64 Uint16 per cell, 0 = none, else 1-based index into `districts`
  - districts: [{id, name, state}] for every current district (incl. point-only ones), sorted by state, name
  - borders:   extra polylines of kind "district" (internal district boundaries within a state; ~1 km
               simplification, 0.1 km rounding)
  - pipeline/cache/districts/district_geo.json: per-district centroid, area, cell count, flags (for data/gen)
"""
import base64, io, json, os, re, sys, tarfile, time, urllib.request
from collections import Counter, defaultdict

import numpy as np
import shapely
from shapely.geometry import shape
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_world as BW  # noqa: E402  (grid helpers; importing does not rebuild)
from district_names import master_from_features  # noqa: E402
from geo import project, COS22  # noqa: E402

DCACHE = os.path.join(HERE, "cache", "districts")
PKG_VER = "0.21.0"
PKG_URL = f"https://registry.npmjs.org/vardhan-maps/-/vardhan-maps-{PKG_VER}.tgz"
GEOJSON = os.path.join(DCACHE, f"vardhan-maps-{PKG_VER}-districts-high.geojson")
GEO_OUT = os.path.join(DCACHE, "district_geo.json")
WORLD = BW.OUT


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def fetch_districts():
    if os.path.exists(GEOJSON):
        return GEOJSON
    os.makedirs(DCACHE, exist_ok=True)
    tgz = os.path.join(DCACHE, f"vardhan-maps-{PKG_VER}.tgz")
    BW.fetch.get(PKG_URL, tgz)
    feats = []
    head = re.compile(r"// src/data/generated/districts/high/([a-z-]+)\.js\nvar \w+ = ")
    with tarfile.open(tgz, "r:gz") as tf:
        for m in sorted(tf.getmembers(), key=lambda m: m.name):
            if not (m.isfile() and m.name.startswith("package/dist/") and m.name.endswith(".js")):
                continue
            s = tf.extractfile(m).read().decode("utf-8")
            h = head.match(s)
            if not h:
                continue
            body = re.sub(r"\\x([0-9A-Fa-f]{2})", r"\\u00\1", s[h.end():])  # JS \xNN -> JSON \u00NN
            fc, _ = json.JSONDecoder().raw_decode(body)
            feats += fc["features"]
    with open(GEOJSON, "w") as f:
        json.dump({"type": "FeatureCollection", "features": feats}, f)
    log(f"districts: extracted {len(feats)} polygons from vardhan-maps {PKG_VER}")
    return GEOJSON


def b64(a):
    return base64.b64encode(np.ascontiguousarray(a).astype(a.dtype.newbyteorder("<")).tobytes()).decode()


def km2(g):
    """Approximate area in km^2 of a lon/lat geometry (local equirectangular scale at its centroid)."""
    c = g.centroid
    return g.area * 111.32 * 110.57 * np.cos(np.radians(c.y))


def main():
    t0 = time.time()
    with open(fetch_districts()) as f:
        feats = json.load(f)["features"]
    rows = master_from_features(feats)
    with open(WORLD) as f:
        world = json.load(f)
    state = np.frombuffer(base64.b64decode(world["state"]), np.uint8)
    assert state.size == BW.N, "world.json grid does not match build_world grid"
    sids = [s["id"] for s in world["states"]]
    sidx = {s: i + 1 for i, s in enumerate(sids)}

    geoms = {}
    for did, _, st, fi in rows:
        if fi is not None:
            geoms[did] = shapely.make_valid(shape(feats[fi]["geometry"]))
    index = {r[0]: k + 1 for k, r in enumerate(rows)}  # 1-based
    by_state = defaultdict(list)
    for did, _, st, fi in rows:
        if fi is not None:
            by_state[st].append(did)

    district = np.zeros(BW.N, np.uint16)
    # 1) cell centre inside a district polygon of the cell's own state
    for st, dids in by_state.items():
        cells = np.nonzero(state == sidx[st])[0]
        if cells.size == 0:
            continue
        for did in dids:
            g = geoms[did]; shapely.prepare(g)
            inside = shapely.contains_xy(g, BW.CLON[cells], BW.CLAT[cells])
            sel = cells[inside & (district[cells] == 0)]
            district[sel] = index[did]
    log(f"contained: {(district > 0).sum()} of {(state > 0).sum()} India cells")
    # 2) unassigned India cells (coast/edge mismatches between the DataMeet state and OSM district outlines):
    #    nearest district polygon of the same state (in J&K and Ladakh only within ~10 km).
    #    Larger unassigned areas are the parts of J&K/Ladakh shown in India's official map but with no district
    #    polygon in OSM (PoK, Gilgit-Baltistan, Aksai Chin); they keep district 0.
    for st, dids in by_state.items():
        todo = np.nonzero((state == sidx[st]) & (district == 0))[0]
        if todo.size == 0:
            continue
        if len(dids) == 1:
            district[todo] = index[dids[0]]; continue
        pts = shapely.points(BW.CLON[todo], BW.CLAT[todo])
        dist = np.stack([shapely.distance(geoms[d], pts) for d in dids])
        best, bd = dist.argmin(0), dist.min(0)
        ok = bd < 0.1 if st in ("JK", "LA") else np.ones(bd.size, bool)
        district[todo[ok]] = np.array([index[dids[k]] for k in best[ok]], np.uint16)
    left = Counter(sids[state[ci] - 1] for ci in np.nonzero((state > 0) & (district == 0))[0])
    log(f"India cells left without a district: {dict(left)}")

    # 4) districts with no cell: take the cell nearest their interior point if its owner keeps >= 1 cell
    counts = Counter(district[district > 0].tolist())
    protected = set()
    point_only = []
    small = sorted([d for d in geoms if counts[index[d]] == 0], key=lambda d: geoms[d].area)
    for did in small:
        st = rows[index[did] - 1][2]
        rp = geoms[did].representative_point()
        x, y = project(rp.x, rp.y)
        same = np.nonzero(state == sidx[st])[0]
        d2 = (BW.CX[same] - x) ** 2 + (BW.CY[same] - y) ** 2
        done = False
        for ci in same[np.argsort(d2)][:12]:
            if (BW.CX[ci] - x) ** 2 + (BW.CY[ci] - y) ** 2 > (3.5 * BW.HEX_R) ** 2:
                break
            owner = int(district[ci])
            if ci in protected or (owner and counts[owner] <= 1):
                continue
            if owner:
                counts[owner] -= 1
            district[ci] = index[did]; counts[index[did]] = 1; protected.add(ci); done = True
            break
        if not done:
            point_only.append(did)
    log(f"force-assigned {len(protected)} small districts; point-only (polygon but no cell): {point_only}")

    # sanity: districts never change the state array, and a district's cells lie in its own state
    for k, (did, _, st, _) in enumerate(rows):
        cells = district == k + 1
        assert (state[cells] == sidx[st]).all(), did

    # 5) district borders. OSM district polygons are not a clean coverage (small overlaps/gaps), so each
    #    district (largest first) emits only the parts of its outline that are > ~400 m from the state outline
    #    and from lines already emitted; shared edges are drawn once.
    EPS = 0.004
    borders = [b for b in world["borders"] if b["kind"] != "district"]
    nlines = 0
    for st, dids in sorted(by_state.items()):
        if len(dids) < 2:
            continue
        gs = sorted((geoms[d].simplify(0.002) for d in dids), key=lambda g: -g.area)
        # close sliver gaps between OSM polygons first, else their rims count as 'outline' and cut real edges
        outline = unary_union(gs).buffer(0.01).buffer(-0.01).boundary.buffer(EPS)
        emitted, ebuf = [], None
        for g in gs:
            b = g.boundary.difference(outline)
            if ebuf is not None:
                b = b.difference(ebuf)
            if not b.is_empty:
                emitted.append(b); ebuf = unary_union(emitted).buffer(EPS)
        for pl in BW.km_polylines(unary_union(emitted), 1.0, 3.0):
            borders.append({"kind": "district", "points": pl}); nlines += 1
    log(f"district borders: {nlines} polylines")

    world["district"] = b64(district)
    world["districts"] = [{"id": r[0], "name": r[1], "state": r[2]} for r in rows]
    world["borders"] = borders
    src = "District boundaries: OpenStreetMap admin_level=5 (c) OpenStreetMap contributors, ODbL, via vardhan-maps " \
          f"{PKG_VER} (GoI-depiction patches), Nov 2026"
    world["meta"]["sources"] = [s for s in world["meta"]["sources"] if not s.startswith("District boundaries")] + [src]
    with open(WORLD, "w") as f:
        json.dump(world, f, separators=(",", ":"))

    geo = {}
    counts = Counter(district[district > 0].tolist())
    for k, (did, name, st, fi) in enumerate(rows):
        if fi is None:
            geo[did] = {"polygon": False, "cells": 0}
            continue
        g = geoms[did]; rp = g.representative_point()
        geo[did] = {"polygon": True, "cells": counts[k + 1], "pointOnly": counts[k + 1] == 0,
                    "lat": round(rp.y, 4), "lon": round(rp.x, 4), "areaKm2": round(float(km2(g)))}
    with open(GEO_OUT, "w") as f:
        json.dump(geo, f, indent=0)
    log(f"districts: {len(rows)} total, {len(geoms)} with polygon, {sum(1 for v in geo.values() if v['cells'])} "
        f"with cells; world.json {os.path.getsize(WORLD)/1e6:.2f} MB ({time.time()-t0:.1f}s)")
    sc = Counter(state.tolist())
    print("states (unchanged):", " ".join(f"{s}={sc[i+1]}" for i, s in enumerate(sids)))


if __name__ == "__main__":
    main()
