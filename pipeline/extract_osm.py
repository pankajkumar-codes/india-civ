"""One pass over a Geofabrik India extract: pull the railway and main-road ways the map layers need.

Input:  a Geofabrik `india-latest.osm.pbf` (https://download.geofabrik.de/asia/india.html, ~1.7 GB, ODbL).
        Pass its path as the first argument (default: pipeline/cache/osm/india-latest.osm.pbf).
Output: pipeline/cache/osm/ways.jsonl, one JSON object per way: {"k": kind, "t": {tags}, "p": [lon, lat, ...]}
        kind is "rail" (railway=rail, not yards or sidings), "rail-construction" (railway=construction) or the
        highway class ("motorway", "trunk", "primary", "secondary"). Also pipeline/cache/osm/meta.json (file date).
Node locations go to an on-disk index (pipeline/cache/osm/nodes.idx, ~4 GB) so memory stays low.

Needs: pip install osmium   (pyosmium >= 4)
Run:   python3 pipeline/extract_osm.py path/to/india-latest.osm.pbf
Then:  python3 pipeline/build_rail.py and python3 pipeline/build_roads.py read the cache.
"""
import json, os, sys, time

import osmium

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache", "osm")
ROADS = {"motorway", "trunk", "primary", "secondary"}
KEEP = ("name", "name:en", "ref", "usage", "service", "operator", "gauge", "electrified", "start_date",
        "opening_date", "railway:preserved", "highway", "railway", "construction", "nat_ref")
SKIP_SERVICE = {"yard", "siding", "spur", "crossover"}


def main():
    pbf = sys.argv[1] if len(sys.argv) > 1 else os.path.join(CACHE, "india-latest.osm.pbf")
    os.makedirs(CACHE, exist_ok=True)
    idx_path = os.path.join(CACHE, "nodes.idx")
    if os.path.exists(idx_path):
        os.remove(idx_path)
    idx = osmium.index.create_map("sparse_file_array," + idx_path)
    t0, n, kinds = time.time(), 0, {}
    fp = (osmium.FileProcessor(pbf)
          .with_locations(idx)
          .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
          .with_filter(osmium.filter.KeyFilter("highway", "railway")))
    header = osmium.io.Reader(pbf, osmium.osm.osm_entity_bits.NOTHING).header()
    stamp = header.get("osmosis_replication_timestamp") or header.get("timestamp") or ""
    with open(os.path.join(CACHE, "ways.jsonl"), "w", encoding="utf-8") as out:
        for w in fp:
            tags = w.tags
            hw, rw = tags.get("highway"), tags.get("railway")
            if hw in ROADS:
                kind = hw
            elif rw == "rail" and tags.get("service") not in SKIP_SERVICE:
                kind = "rail"
            elif rw == "construction" and tags.get("construction") in ("rail", None):
                kind = "rail-construction"
            else:
                continue
            pts = []
            for nd in w.nodes:
                if nd.location.valid():
                    pts += [round(nd.location.lon, 5), round(nd.location.lat, 5)]
            if len(pts) < 4:
                continue
            out.write(json.dumps({"k": kind, "id": w.id, "t": {k: tags[k] for k in KEEP if k in tags}, "p": pts},
                                 ensure_ascii=False) + "\n")
            n += 1
            kinds[kind] = kinds.get(kind, 0) + 1
    with open(os.path.join(CACHE, "meta.json"), "w") as f:
        json.dump({"pbf": os.path.basename(pbf), "osmTimestamp": stamp, "ways": kinds}, f, indent=1)
    del fp, idx  # release the index file (Windows keeps it locked while open)
    os.remove(idx_path)
    print(f"{n} ways {kinds}, OSM data timestamp {stamp!r}, {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main()
