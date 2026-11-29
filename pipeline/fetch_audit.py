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


# Read through a page-summarising web fetcher (curl to these hosts is refused by the sandbox proxy): no file, no hash.
WEBFETCH = [
    {"source": "CEA installed capacity report, 31 Aug 2026", "url": "https://cea.nic.in/wp-content/uploads/installed/2026/08/IC_Aug_2026.pdf",
     "retrieved": "2026-11-29", "method": "webfetch", "status": "read (no file)",
     "figures": "All-India MW: coal 2,24,408; lignite 6,370; gas 19,144; diesel 288; nuclear 8,780; hydro incl. PSP 52,065; small hydro 5,182; "
                "wind 58,520; solar 1,68,040; biomass 10,869; waste to energy 878; total 5,54,544. Northern Region nuclear 2,220. "
                "State rows could not be read reliably (no state solar or Rajasthan row; no station-wise nuclear list).",
     "usedBy": ["data/gen/provenance.py (latestRelease notes for capacity indicators)", "data/gen/gen_misc.py (Rawatbhata note)"]},
    {"source": "Wikipedia, Tiger reserves of India (table citing NTCA)", "url": "https://en.wikipedia.org/wiki/Tiger_reserves_of_India",
     "retrieved": "2026-11-29", "method": "webfetch", "status": "read (no file)",
     "figures": "Total km2: Nagarjunsagar-Srisailam 3,296.31; Amrabad 2,611.39; Bor 816.27 (core 138.12); Madhav 1,751.00 (core 355); "
                "Kaziranga 1,173.58; Manas 2,837.10; 58 reserves listed.",
     "usedBy": ["data/gen/n_build.py", "data/nature.json"]},
]
# Tried with curl on 2026-11-29 and refused by the sandbox egress proxy (HTTP 403 on CONNECT).
BLOCKED = [
    "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/apr/doc2026415847301.pdf",
    "https://ntca.gov.in/assets/uploads/briefnote/nstr.pdf",
    "https://ppac.gov.in/infrastructure/installed-refinery-capacity",
    "https://www.mospi.gov.in/uploads/latestReleases/latest_release_1774607827733_3e8964a9-268b-4cc9-ad65-cfc8a9e32f08_Press_note_AR_PLFS_2025_23032025_V2.1_26032026_final.pdf",
    "https://mospi.gov.in/sites/default/files/press_release/HCES_Report202324_Press_Note_30012025.pdf",
    "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2171202",
    "https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2088477",
    "https://www.business-standard.com/economy/news/gujarat-remains-top-exporting-state-in-fy25-with-9-83-trn-exports-fieo-125080501577_1.html",
    "https://en.wikipedia.org/wiki/List_of_Indian_states_and_union_territories_by_GDP",
    "https://overpass-api.de/api/status",
    "https://download.geofabrik.de/asia/india.html",
    "https://cea.nic.in/",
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
    for e in WEBFETCH:
        by_url.setdefault(e["url"], e)
    for u in BLOCKED:
        by_url.setdefault(u, {"source": "audit-cited source", "url": u, "retrieved": None, "sha256": None, "bytes": None,
                              "method": "download", "status": "blocked: egress proxy 403 (2026-11-29)", "usedBy": []})
    entries = [by_url[u] for u in by_url]
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"note": __doc__.strip().splitlines()[0], "entries": entries}, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("wrote", OUT, len(entries), "entries")


if __name__ == "__main__":
    main()
