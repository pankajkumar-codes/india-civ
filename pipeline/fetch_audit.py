"""Download the source files used by the Nov 2026 data-audit fixes into pipeline/cache/audit/ and record each one in
data/provenance/audit.json as {source, url, retrieved, sha256, bytes, usedBy, status}.

Run: python3 pipeline/fetch_audit.py

Files that the sandbox could not download (government hosts are refused by the egress proxy) are kept in the
provenance file with status "blocked" and no hash, so the gap stays visible. Entries with method "webfetch" were read
through a page-summarising fetcher rather than downloaded: there is no file and no hash, only the quoted figure.
Re-running this script refreshes the downloadable entries and keeps the others unchanged.
"""
import datetime, hashlib, json, os, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, "cache", "audit")
OUT = os.path.join(ROOT, "data", "provenance", "audit.json")

# (local file name, source, url, usedBy)
FILES = [
    ("flame_district_timeseries_1951-2024.csv", "FLAME University India State Stories district timeseries (via yashveeeeeeer/india-geodata)",
     "https://raw.githubusercontent.com/yashveeeeeeer/india-geodata/main/data/census/historical/District_Timeseries_1951-2024.csv",
     ["data/gen/districts_new.py (Assam: Bajali, Biswanath, Hojai, Tamulpur listed as 2024 districts)"]),
    ("flame_metadata.json", "india-geodata census/historical metadata (licence of the FLAME tables)",
     "https://raw.githubusercontent.com/yashveeeeeeer/india-geodata/main/data/census/historical/metadata.json",
     ["data/gen/build_sources.py (FLAME licence: CC BY 4.0 repository, source terms unverified)"]),
    ("datta07_LICENSE.txt", "datta07/INDIAN-SHAPEFILES licence",
     "https://raw.githubusercontent.com/datta07/INDIAN-SHAPEFILES/master/LICENSE",
     ["data/gen/build_sources.py (district HQ points: MIT)", "pipeline/district_names.py (Hansi HQ point)"]),
    ("datameet_maps_README.md", "DataMeet maps README (licence)",
     "https://raw.githubusercontent.com/datameet/maps/master/README.md", ["data/gen/build_sources.py (state boundaries: CC BY 4.0)"]),
    ("tilezen_attribution.md", "Tilezen joerd attribution requirements for terrain tiles",
     "https://raw.githubusercontent.com/tilezen/joerd/master/docs/attribution.md",
     ["src/ui/almanac.ts (terrain credit)", "data/gen/build_sources.py (elevation entry)"]),
    ("vardhan-maps_registry.json", "npm registry metadata for vardhan-maps (README: ODbL 1.0, not an official map)",
     "https://registry.npmjs.org/vardhan-maps", ["README.md (ODbL statement)", "data/gen/build_sources.py"]),
    ("openflights_airlines.dat", "OpenFlights airlines.dat (active flags of carriers)",
     "https://raw.githubusercontent.com/jpatokal/openflights/master/data/airlines.dat",
     ["pipeline/build_routes.py (DEFUNCT, inactive carriers)", "data/routes.json"]),
]


def main():
    os.makedirs(CACHE, exist_ok=True)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    prev = []
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as f:
            prev = json.load(f)["entries"]
    by_url = {e["url"]: e for e in prev}
    today = datetime.date.today().isoformat()
    for name, source, url, used in FILES:
        path = os.path.join(CACHE, name)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "india-civ-data-pipeline"})
            with urllib.request.urlopen(req, timeout=90) as r:
                body = r.read()
            with open(path, "wb") as f:
                f.write(body)
            e = {"source": source, "url": url, "retrieved": today, "sha256": hashlib.sha256(body).hexdigest(),
                 "bytes": len(body), "file": os.path.relpath(path, ROOT), "method": "download", "status": "ok", "usedBy": used}
        except Exception as ex:  # keep the previous good record if there is one
            print(f"FAILED {url}: {ex}", file=sys.stderr)
            e = by_url.get(url) or {"source": source, "url": url, "retrieved": today, "sha256": None, "bytes": None,
                                    "method": "download", "status": f"blocked: {ex}", "usedBy": used}
        by_url[url] = e
        print(e["status"], e.get("bytes"), name)
    entries = [by_url[u] for u in by_url]
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"note": __doc__.strip().splitlines()[0], "entries": entries}, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("wrote", OUT, len(entries), "entries")


if __name__ == "__main__":
    main()
