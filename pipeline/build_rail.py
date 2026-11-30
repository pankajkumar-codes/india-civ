"""Build the Indian Railways network layer (data/railnet.json) and real track paths for the named rail routes.

Input: DataMeet `railways` (trains.json: one LineString per train through its stops; stations.json), cached in
pipeline/cache/routes/. Every train is turned into stop-to-stop edges. Express trains skip stations, so their long
hops are dropped wherever slower (stopping) trains already trace the same corridor in detail, and their traffic
is credited to that detailed track. The result is the passenger network as a graph of real station positions,
merged into polylines with a per-line train count used for styling (busy trunk vs branch line).

Lines opened after the timetable snapshot are added from `RECENT` below (hand-traced through real station
coordinates). If pipeline/cache/osm/ways.jsonl exists (python3 pipeline/extract_osm.py on a Geofabrik India extract),
two OpenStreetMap additions are made (see add_osm):
  - the Eastern and Western Dedicated Freight Corridors, as freight-only lines (f: 1);
  - main and branch lines that the timetable graph does not trace (opened since, or freight-only), as o: 1 lines.
Run: python3 pipeline/build_rail.py
"""
import json, math, os, heapq
from collections import defaultdict
import networkx as nx
from shapely.geometry import LineString

HERE = os.path.dirname(__file__)
CACHE = os.path.join(HERE, "cache", "routes")
ROOT = os.path.dirname(HERE)
RAW = "https://raw.githubusercontent.com/datameet/railways/master/"


def fetch():
    import urllib.request
    os.makedirs(CACHE, exist_ok=True)
    for f in ("trains.json", "stations.json"):
        p = os.path.join(CACHE, "dm_" + f)
        if not os.path.exists(p):
            urllib.request.urlretrieve(RAW + f, p)


def hav(a, b):
    lo1, la1 = map(math.radians, a); lo2, la2 = map(math.radians, b)
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def inbox(p):
    return 67.5 <= p[0] <= 97.6 and 6.5 <= p[1] <= 35.7


# Lines opened (or whose passenger service began) after the DataMeet timetable snapshot (2015-16).
# Each is a list of (lon, lat) through real stations, in order.
RECENT = [
    ("Udhampur–Katra–Banihal (USBRL, completed 2025)", [
        (75.139, 32.926), (74.947, 32.982), (74.835, 33.081), (74.880, 33.150), (74.990, 33.200), (75.100, 33.250),
        (75.150, 33.340), (75.194, 33.432)]),
    ("Bairabi–Sairang (Mizoram, opened 2025)", [(92.537, 24.183), (92.580, 24.050), (92.620, 23.930), (92.660, 23.810)]),
    ("Jiribam–Khongsang (Manipur, opened 2022)", [(93.110, 24.800), (93.240, 24.830), (93.390, 24.860)]),
    ("Bogibeel rail-road bridge (Assam, opened 2018)", [(94.980, 27.400), (94.930, 27.460), (94.880, 27.530)]),
    ("Mandapam–Rameswaram via new Pamban bridge (2025)", [(79.130, 9.280), (79.210, 9.280), (79.310, 9.290)]),
]


OSM_WAYS = os.path.join(HERE, "cache", "osm", "ways.jsonl")
OSM_META = os.path.join(HERE, "cache", "osm", "meta.json")
CELL = 0.02  # degrees (~2 km): proximity grid for "already on the map"


def densify(pts, step_km=1.0):
    """[(lon, lat)] with extra points so no gap exceeds step_km."""
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(hav(a, b) / step_km))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
    return out


def cells_near(p):
    i, j = int(math.floor(p[0] / CELL)), int(math.floor(p[1] / CELL))
    return [(i + di, j + dj) for di in (-1, 0, 1) for dj in (-1, 0, 1)]


def simplify(pts, tol_km=0.3):
    g = LineString(pts).simplify(tol_km / 105, preserve_topology=False)
    return [(round(x, 3), round(y, 3)) for x, y in g.coords]


def flat(pts):
    f = []
    for x, y in pts:
        f += [x, y]
    return f


def add_osm(out):
    """Append OSM lines to `out` (railnet lines). Returns (dfc_km, added_km, osm_timestamp)."""
    covered = set()
    for l in out:
        pts = list(zip(l["p"][0::2], l["p"][1::2]))
        for q in densify(pts):
            covered.update(cells_near(q))
    dfc, other = [], []
    with open(OSM_WAYS, encoding="utf-8") as f:
        for line in f:
            w = json.loads(line)
            if w["k"] != "rail":
                continue
            t = w["t"]
            pts = [p for p in zip(w["p"][0::2], w["p"][1::2]) if inbox(p)]
            if len(pts) < 2:
                continue
            name = t.get("name:en") or t.get("name") or ""
            if "Dedicated Freight Corridor" in name or t.get("operator") == "DFCCIL":
                dfc.append(pts)
            elif t.get("usage") in ("main", "branch") and t.get("railway:preserved") != "yes":
                other.append(pts)
    # DFC: one line per OSM way (double track is mapped as two ways; keep the first of each parallel pair)
    dfc_km, dfc_cells = 0.0, set()
    for pts in sorted(dfc, key=lambda p: -sum(hav(a, b) for a, b in zip(p, p[1:]))):
        d = densify(pts)
        if sum(1 for q in d if (int(math.floor(q[0] / CELL)), int(math.floor(q[1] / CELL))) in dfc_cells) > 0.8 * len(d):
            continue
        for q in d:
            dfc_cells.update(cells_near(q))
        sp = simplify(pts)
        if len(sp) >= 2:
            out.append({"t": 0, "f": 1, "p": flat(sp)})
            dfc_km += sum(hav(a, b) for a, b in zip(pts, pts[1:]))
    # other OSM main/branch track: keep runs that are > ~2 km from anything already drawn, longest ways first
    added_km = 0.0
    for pts in sorted(other, key=lambda p: -sum(hav(a, b) for a, b in zip(p, p[1:]))):
        d = densify(pts)
        runs, cur = [], []
        for q in d:
            c = (int(math.floor(q[0] / CELL)), int(math.floor(q[1] / CELL)))
            if c in covered or c in dfc_cells:
                if len(cur) > 1:
                    runs.append(cur)
                cur = []
            else:
                cur.append(q)
        if len(cur) > 1:
            runs.append(cur)
        for r in runs:
            km = sum(hav(a, b) for a, b in zip(r, r[1:]))
            if km < 4:
                continue
            for q in r:
                covered.update(cells_near(q))
            out.append({"t": 0, "o": 1, "p": flat(simplify(r))})
            added_km += km
    stamp = json.load(open(OSM_META)).get("osmTimestamp", "") if os.path.exists(OSM_META) else ""
    return dfc_km, added_km, stamp


def main():
    fetch()
    trains = json.load(open(os.path.join(CACHE, "dm_trains.json")))["features"]
    key = lambda p: (round(p[0], 4), round(p[1], 4))
    edges = defaultdict(int)  # (a, b) sorted -> train count
    dropped_pts = 0
    for f in trains:
        g = f["geometry"]
        if not g or g["type"] != "LineString":
            continue
        pts = [key(p) for p in g["coordinates"] if p and inbox(p)]
        # drop isolated mis-geocoded stops: a detour vertex far off the line between its neighbours
        clean = []
        for k, p in enumerate(pts):
            if 0 < k < len(pts) - 1:
                a, b = pts[k - 1], pts[k + 1]
                dab = hav(a, b); dv = hav(a, p) + hav(p, b)
                if dv > 60 and dv > 2.5 * max(dab, 5):
                    dropped_pts += 1; continue
            if clean and clean[-1] == p:
                continue
            clean.append(p)
        for a, b in zip(clean, clean[1:]):
            d = hav(a, b)
            if d > 400:
                continue
            edges[tuple(sorted((a, b)))] += 1
    print(f"raw edges {len(edges)}, dropped mis-placed stops {dropped_pts}")

    # Spanner: add edges shortest-first; an edge is redundant if the graph already connects its ends within 1.25x
    G = nx.Graph()
    order = sorted(edges.items(), key=lambda kv: hav(*kv[0]))
    redundant = []
    for (a, b), n in order:
        d = hav(a, b)
        if d > 12 and a in G and b in G:
            try:
                L, path = nx.single_source_dijkstra(G, a, b, cutoff=1.3 * d + 2, weight="w")
                redundant.append((path, n)); continue
            except nx.NetworkXNoPath:
                pass
        if d > 160:  # a long hop nothing else traces: almost always a bad station position
            continue
        G.add_edge(a, b, w=d, n=n)
    for path, n in redundant:  # credit express traffic to the detailed track
        for a, b in zip(path, path[1:]):
            G[a][b]["n"] += n
    # drop tiny islands (stray stations)
    for comp in list(nx.connected_components(G)):
        if len(comp) < 4:
            G.remove_nodes_from(comp)
    print(f"network edges {G.number_of_edges()}, nodes {G.number_of_nodes()}, km {sum(d['w'] for *_, d in G.edges(data=True)):.0f}")

    for name, pts in RECENT:
        pts = [key(p) for p in pts]
        # join each end to the nearest existing node if close
        for end in (pts[0], pts[-1]):
            near = min(G.nodes, key=lambda q: hav(q, end))
            if 0 < hav(near, end) < 25:
                G.add_edge(near, end, w=hav(near, end), n=4)
        for a, b in zip(pts, pts[1:]):
            if a != b and not G.has_edge(a, b):
                G.add_edge(a, b, w=hav(a, b), n=4)

    # merge into polylines between junctions/ends, splitting where traffic class changes
    def cls(n):
        return 3 if n >= 60 else 2 if n >= 20 else 1 if n >= 6 else 0
    seen = set(); lines = []
    def walk(a, b):
        p = [a, b]; ns = [G[a][b]["n"]]; seen.add(frozenset((a, b)))
        while G.degree(b) == 2:
            nxt = [q for q in G.neighbors(b) if frozenset((b, q)) not in seen]
            if not nxt:
                break
            c = nxt[0]
            if cls(G[b][c]["n"]) != cls(ns[-1]):
                break
            seen.add(frozenset((b, c))); ns.append(G[b][c]["n"]); p.append(c); b = c
        return p, ns
    for a in G.nodes:
        if G.degree(a) != 2:
            for b in G.neighbors(a):
                if frozenset((a, b)) not in seen:
                    p, ns = walk(a, b); lines.append((p, ns))
    for a, b in G.edges:  # pure loops
        if frozenset((a, b)) not in seen:
            p, ns = walk(a, b); lines.append((p, ns))
    out = []
    for p, ns in lines:
        flat = []
        for x, y in p:
            flat += [round(x, 3), round(y, 3)]
        out.append({"t": max(ns), "p": flat})
    out.sort(key=lambda l: l["t"])  # busy lines drawn last (on top)

    # named routes: replace straight city chains with real track (shortest path between successive cities)
    cities = {c["id"]: c for c in json.load(open(os.path.join(ROOT, "data", "cities.json")))}
    routes = json.load(open(os.path.join(ROOT, "data", "routes.json")))
    nodes = list(G.nodes)
    def nearest(lon, lat):
        return min(nodes, key=lambda q: (q[0] - lon) ** 2 + ((q[1] - lat) * 1.0) ** 2)
    for r in routes:
        if r["kind"] != "rail" or not r.get("cities"):
            continue
        stops = [nearest(cities[c]["lon"], cities[c]["lat"]) for c in r["cities"] if c in cities]
        path = [stops[0]]
        for a, b in zip(stops, stops[1:]):
            try:
                seg = nx.shortest_path(G, a, b, weight="w")
            except nx.NetworkXNoPath:
                seg = [a, b]
            path += seg[1:]
        r["path"] = [[round(x, 3), round(y, 3)] for x, y in path]
    json.dump(routes, open(os.path.join(ROOT, "data", "routes.json"), "w"), ensure_ascii=False, indent=1)

    km = sum(d["w"] for *_, d in G.edges(data=True))
    meta = {"source": "DataMeet Indian Railways (stations, trains; timetable snapshot c. 2015-16) + lines opened since",
            "license": "DataMeet railways, CC0", "km": round(km), "stations": G.number_of_nodes()}
    if os.path.exists(OSM_WAYS):
        dfc_km, added_km, stamp = add_osm(out)
        meta["source"] += f"; Dedicated Freight Corridors and track not in the timetable from OpenStreetMap ({stamp[:10]})"
        meta["license"] += "; OpenStreetMap data (c) OpenStreetMap contributors, ODbL 1.0"
        meta["km"] = round(km + added_km)
        meta["osm"] = {"date": stamp[:10], "dfcKm": round(dfc_km), "addedKm": round(added_km)}
        print(f"OSM: DFC {dfc_km:.0f} km drawn, {added_km:.0f} km of other track added")
    meta["lines"] = out
    json.dump(meta, open(os.path.join(ROOT, "data", "railnet.json"), "w"), separators=(",", ":"))
    print(f"lines {len(out)}, size {os.path.getsize(os.path.join(ROOT, 'data', 'railnet.json')) / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
