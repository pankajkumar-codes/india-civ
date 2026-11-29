"""Download the raw inputs for the city yields into pipeline/cache/cities/src/ and record provenance.

Every file used by pipeline/build_city_yields.py is listed in SOURCES. On each run, files that are
missing are downloaded; then data/provenance/cities.json is rewritten with
{source, url, retrieved, sha256, bytes, usedBy} for every cached file (the retrieved date is kept from the
previous provenance record when the file's sha256 has not changed).

The Overture places-of-worship extract is produced by pipeline/fetch_overture_worship.py (it reads only
parts of ~12 GB of GeoParquet); this script records its provenance too.

Usage: python3 pipeline/fetch_city_sources.py
"""
import datetime, hashlib, json, os, sys, urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SRC = os.path.join(ROOT, "pipeline", "cache", "cities", "src")
PROV = os.path.join(ROOT, "data", "provenance", "cities.json")
GH = "https://raw.githubusercontent.com/"
MINT = GH + "mint-data/district-level-workers-data-census-2011/master/"
RBI = GH + "yashwardhan-chauhan/Economic-Performance-Benchmarking-of-Indian-States/main/"

SOURCES = {
    "mint_all-workers-2011.csv": {
        "url": MINT + "all-workers-2011.csv",
        "source": "Census of India 2011, B-series tables of workers by industrial category (NIC-2008 sections), "
                  "main + marginal workers, 640 districts, collated by Mint Research (livemint.com) in "
                  "mint-data/district-level-workers-data-census-2011",
        "usedBy": ["data/cities.json: workers.*, yields food/production/science/culture, cityDistricts, ranks, peers"]},
    "mint_regular-workers-2011.csv": {
        "url": MINT + "regular-workers-2011.csv",
        "source": "Census of India 2011, main ('regular') workers by industrial category, collated by Mint Research",
        "usedBy": ["pipeline/build_city_yields.py: check that all = main + marginal"]},
    "mint_seasonal-workers-2011.csv": {
        "url": MINT + "seasonal-workers-2011.csv",
        "source": "Census of India 2011, marginal ('seasonal') workers by industrial category, collated by Mint Research",
        "usedBy": ["pipeline/build_city_yields.py: check that all = main + marginal"]},
    "rbi_gsdp_domestic_product.csv": {
        "url": RBI + "domestic_product.csv",
        "source": "Reserve Bank of India, Handbook of Statistics on Indian States: Gross State Domestic Product "
                  "(Rs crore, 2014-15 to 2023-24), as extracted to CSV in "
                  "yashwardhan-chauhan/Economic-Performance-Benchmarking-of-Indian-States",
        "usedBy": ["data/cities.json: gsdpShareEstCr, yields.gold"]},
}
OVERTURE = {
    "overture_worship_india.csv": {
        "url": "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/2026-11-18.0/theme=places/type=place/ "
               "(row groups overlapping India's bbox; see overture_worship_india.meta.json)",
        "source": "Overture Maps Foundation, Places theme release 2026-11-18.0 (CDLA-Permissive-2.0; sources include "
                  "Meta, Microsoft, Foursquare, OpenStreetMap), places whose taxonomy hierarchy contains "
                  "place_of_worship, extracted by pipeline/fetch_overture_worship.py",
        "usedBy": ["data/cities.json: worship, yields.faith"]},
    "overture_worship_india.meta.json": {
        "url": "(written by pipeline/fetch_overture_worship.py)",
        "source": "Overture extract manifest: release, file keys, ETags, row groups and bytes read",
        "usedBy": ["data/provenance/cities.json"]},
}


def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def main():
    os.makedirs(SRC, exist_ok=True)
    old = {}
    if os.path.exists(PROV):
        for r in json.load(open(PROV)).get("files", []):
            old[r["file"]] = r
    today = datetime.date.today().isoformat()
    out = []
    for name, meta in list(SOURCES.items()) + list(OVERTURE.items()):
        p = os.path.join(SRC, name)
        if not os.path.exists(p) and name in SOURCES:
            req = urllib.request.Request(meta["url"], headers={"User-Agent": "india-civ-pipeline"})
            data = urllib.request.urlopen(req, timeout=120).read()
            open(p, "wb").write(data)
            print("downloaded", name, len(data))
        if not os.path.exists(p):
            print("MISSING", name, file=sys.stderr)
            continue
        h = sha(p)
        prev = old.get("pipeline/cache/cities/src/" + name)
        retrieved = prev["retrieved"] if prev and prev.get("sha256") == h else today
        out.append({"file": "pipeline/cache/cities/src/" + name, "source": meta["source"], "url": meta["url"],
                    "retrieved": retrieved, "sha256": h, "bytes": os.path.getsize(p), "usedBy": meta["usedBy"]})
    os.makedirs(os.path.dirname(PROV), exist_ok=True)
    doc = {"about": "Raw inputs for data/cities.json (pipeline/build_city_yields.py). The files themselves are "
                    "cached under pipeline/cache/cities/src/ (git-ignored); re-download with "
                    "pipeline/fetch_city_sources.py and pipeline/fetch_overture_worship.py and compare sha256.",
           "unreachable": [], "files": out}
    if os.path.exists(PROV):
        doc["unreachable"] = json.load(open(PROV)).get("unreachable", [])
    json.dump(doc, open(PROV, "w"), indent=1, ensure_ascii=False)
    print("provenance:", len(out), "files")


if __name__ == "__main__":
    main()
