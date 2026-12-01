"""Source proof (data/provenance.json): for every dataset in data/sources.json, the raw files it was built from,
with their URL, retrieval date, size and SHA-256, so anyone can re-download a file and check it is the same.

Inputs:
  - the raw downloads under pipeline/cache/ (registered below with the URL they came from)
  - data/provenance/*.json, written by the newer pipeline scripts: [{source, url, retrieved, sha256, bytes, usedBy}]
Datasets with no archived raw file are listed as "typed from the publication" so the page says so plainly.

Run after the build scripts: python3 pipeline/provenance.py
Without pipeline/cache/ (a fresh clone), the rows that came from the cache are kept from the current
data/provenance.json, so the script can still be re-run to pick up new data/provenance/*.json records.
"""
import glob, hashlib, json, os, datetime, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, "cache")

# (glob under pipeline/cache, URL template ({name} = file name), sources.json dataset prefix)
REG = [
    ("ne/*.geojson", "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/{name}", "Rivers, lakes, coastline"),
    ("ne/ne_10m_rivers_lake_centerlines.geojson", "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/{name}", "Rivers (3D)"),
    ("datameet/Admin2.*", "https://raw.githubusercontent.com/datameet/maps/master/States/{name}", "State and UT boundaries"),
    ("districts/vardhan-maps-*.tgz", "https://registry.npmjs.org/vardhan-maps/-/{name}", "District boundaries"),
    ("districts/src/District_*.csv", "https://raw.githubusercontent.com/yashveeeeeeer/india-geodata/main/data/census/historical/{name}", "District list"),
    ("districts/src/New_districts_*.csv", "https://raw.githubusercontent.com/yashveeeeeeer/india-geodata/main/data/census/historical/{name}", "District list"),
    ("districts/src/nfhs5_districts.csv", "https://raw.githubusercontent.com/jvargh7/nfhs5_factsheets/main/data%20for%20analysis/districts.csv", "District health"),
    ("districts/src/census2011_religion_25col.csv", "", "District religion"),
    ("districts/src/pca/*", "https://github.com/pigshell/india-census-2011", "District population"),
    ("districts/src/hq/*", "https://github.com/datta07/INDIAN-SHAPEFILES", "District headquarters"),
    ("routes/dm_*.json", "https://raw.githubusercontent.com/datameet/railways/master/{name2}", "Rail network"),
    ("routes/of_*.dat", "https://raw.githubusercontent.com/jpatokal/openflights/master/data/{name2}", "Domestic air routes"),
]
# data/provenance/*.json records whose usedBy names a layer: the sources.json dataset prefix they belong to
USED_BY = {"data/elhist.json": "Election history", "data/gdp.json": "India GDP", "migration": "Migration", "groundwater": "Groundwater", "data/indicators.json#iit_iim": "indicators.json: IITs, IIMs"}
# datasets built from a file too large to archive: a row naming it, with the extract date from the data file
OSM_URL = "https://download.geofabrik.de/asia/india.html"
# sources.json datasets that were split or renamed: old name -> the new name that keeps its cache rows
# (the old NFHS entry's raw files would be NFHS-5 2019-21 files, so they stay with the NFHS-5 entry)
RENAMED = {"indicators.json: NFHS-5 indicators (TFR, SRB, bank account, clean fuel, internet, stunting, anaemia, births, immunisation)":
           "indicators.json: NFHS-5 indicators (SRB, clean fuel, anaemia)"}
# data/provenance/official_2026*.json hold one record per table ({table, files[{url, retrieved, sha256, bytes}], values});
# the sources.json dataset each table feeds (tables not listed, e.g. the superseded CEA Aug 2026 totals, are skipped)
TABLE_DS = {"plfs2025_": ["indicators.json: unemployment, female LFPR"], "nfhs6_": ["indicators.json: NFHS-6 indicators"],
            "srs2024_": ["indicators.json: IMR"], "isfr2023_": ["indicators.json: forest cover"], "aishe2324_": ["indicators.json: GER"],
            "hces2324_": ["indicators.json: monthly per-capita consumption"],
            "hsis_gsdp": ["indicators.json: GSDP", "State GSDP (gsdpUsdBn)"], "hsis_": ["indicators.json: GSDP"],
            "rbi_hsie_usd_inr": ["indicators.json: GSDP", "State GSDP (gsdpUsdBn)"], "rbi_hsie_": ["indicators.json: GSDP"],
            "mnre_re_oct2026": ["indicators.json: installed capacity by source"],
            "cea_oct2026_": ["indicators.json: installed capacity by source"], "dpiit_fdi_": ["indicators.json: FDI equity inflows"],
            "mopsw_port_cargo_": ["indicators.json: port cargo by state"]}
# audit records of files whose values were later replaced by a newer table: listed under the audit heading,
# not as a file the dataset is built from
SUPERSEDED = {"https://cea.nic.in/wp-content/uploads/installed/2026/08/IC_Aug_2026.pdf"}
DEM_GLOB = "dem/*/*.png"
DEM_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"


def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def day(p):
    return datetime.datetime.fromtimestamp(os.path.getmtime(p), datetime.timezone.utc).strftime("%Y-%m-%d")


def main():
    sources = json.load(open(os.path.join(ROOT, "data", "sources.json")))
    names = [s["dataset"] for s in sources]

    def match(prefix):
        p = prefix.lower()
        for n in names:
            if n.lower().startswith(p) or p in n.lower():
                return n
        return None

    out = {n: [] for n in names}
    seen = set()
    prov_path = os.path.join(ROOT, "data", "provenance.json")
    old_prov = json.load(open(prov_path)) if os.path.exists(prov_path) else None
    if not os.path.isdir(CACHE) and old_prov:
        # no cache here: keep the existing rows (cache rows cannot be recomputed); the record files are re-added below
        print("pipeline/cache/ not found: keeping the cache rows from data/provenance.json")
        # cache rows are the ones whose file is a path under pipeline/cache/ (REG and DEM above); every other row
        # (data/provenance/*.json records, the LGD snapshot, OSM) is rebuilt below, so an old one is not carried over
        for d in old_prov["datasets"]:
            n = RENAMED.get(d["dataset"], d["dataset"])
            if n in out:
                out[n] += [f for f in d["files"] if "/" in f.get("file", "") and not f["file"].startswith("data/")]
    for pat, url, ds in REG:
        n = match(ds)
        if not n:
            continue
        files = [p for p in sorted(glob.glob(os.path.join(CACHE, pat))) if os.path.isfile(p)]
        if len(files) > 6:  # many small files from one repo: one manifest row
            hs = [sha(p) for p in files]
            out[n].append({"file": f"{os.path.dirname(pat)}/ ({len(files)} files)", "url": url.split("{")[0] if url else "",
                           "retrieved": max(day(p) for p in files), "bytes": sum(os.path.getsize(p) for p in files),
                           "sha256": hashlib.sha256("".join(hs).encode()).hexdigest(), "note": "manifest hash: SHA-256 of the concatenated per-file SHA-256s, files sorted by name"})
            continue
        for p in files:
            base = os.path.basename(p)
            name2 = base.split("_", 1)[1] if base.startswith(("dm_", "of_")) else base
            key = (n, p)
            if key in seen:
                continue
            seen.add(key)
            out[n].append({"file": os.path.relpath(p, CACHE), "url": url.format(name=base, name2=name2) if url else "",
                           "retrieved": day(p), "bytes": os.path.getsize(p), "sha256": sha(p)})
    # terrain tiles: one manifest entry (hash of the sorted per-tile hashes) instead of hundreds of rows
    tiles = sorted(glob.glob(os.path.join(CACHE, DEM_GLOB)))
    n = match("Elevation")
    if tiles and n:
        hs = [sha(p) for p in tiles]
        out[n].append({"file": f"dem/ ({len(tiles)} tiles)", "url": DEM_URL, "retrieved": max(day(p) for p in tiles),
                       "bytes": sum(os.path.getsize(p) for p in tiles), "sha256": hashlib.sha256("".join(hs).encode()).hexdigest(),
                       "note": "manifest hash: SHA-256 of the concatenated per-tile SHA-256s, tiles sorted by z/x_y"})
    # entries written by the newer pipeline scripts
    import re
    tok = lambda t: {w for w in re.findall(r"[a-z0-9]+", t.lower()) if len(w) > 3 and w not in STOP}
    STOP = {"json", "data", "with", "from", "india", "indian", "census", "state", "states", "district", "districts", "cities", "city", "2011", "by", "the"}
    dtok = {s["dataset"]: tok(s["dataset"] + " " + s.get("source", "")) for s in sources}
    HEAD = {"audit": "Audit fixes, Nov 2026 (other files checked)", "cities": "City yields (other files)", "layers": "New data layers (other files)"}

    def best(e):
        et = tok(e.get("source", "") + " " + " ".join(e.get("usedBy") or []) + " " + e.get("url", ""))
        sc = sorted(((len(et & t), n) for n, t in dtok.items()), reverse=True)
        return sc[0][1] if sc and sc[0][0] >= 3 else None

    def used_by(e):
        for u in e.get("usedBy") or []:
            if u in USED_BY:
                return match(USED_BY[u])
        return None

    for pf in sorted(glob.glob(os.path.join(ROOT, "data", "provenance", "*.json"))):
        raw = json.load(open(pf))
        if isinstance(raw, dict):
            raw = raw.get("entries") or raw.get("files") or []
            if isinstance(raw, dict):
                raw = [dict(v, file=v.get("file") or k) for k, v in raw.items()]
        stem = os.path.splitext(os.path.basename(pf))[0]
        if stem.startswith("official_2026"):
            tables = json.load(open(pf))
            for key, t in tables.items():
                pre = next((p for p in TABLE_DS if key.startswith(p)), None)  # first (most specific) prefix wins
                for n in filter(None, (match(x) for x in (TABLE_DS[pre] if pre else []))):
                    for f in t.get("files", []):
                        rec = {k: f[k] for k in ("url", "retrieved", "bytes", "sha256") if k in f}
                        rec["file"] = urllib.parse.unquote(os.path.basename(f["url"].split("?")[0]))
                        rec["note"] = f"values in {os.path.relpath(pf, ROOT)} ({key})"
                        out.setdefault(n, []).append(rec)
            continue
        for e in raw:
            if not isinstance(e, dict) or not (e.get("sha256") or e.get("url")):
                continue
            n = None if e.get("url") in SUPERSEDED else (used_by(e) or best(e))
            if not n:
                n = HEAD.get(stem, stem)
            rec = {k: e[k] for k in ("url", "retrieved", "bytes", "sha256") if k in e}
            rec["file"] = e.get("file") or os.path.basename(e.get("url", "")) or e.get("source", "")
            if e.get("note"):
                rec["note"] = e["note"]
            rec["file"] = os.path.basename(rec["file"])
            out.setdefault(n, []).append(rec)
    # the LGD district list is archived in the repo itself
    lgd = os.path.join(ROOT, "data", "provenance", "lgd_districts.json")
    n = match("Official district count")
    if n and os.path.exists(lgd):
        out[n].append({"file": "data/provenance/lgd_districts.json", "url": "https://lgdirectory.gov.in/",
                       "retrieved": json.load(open(lgd)).get("read"), "bytes": os.path.getsize(lgd), "sha256": sha(lgd),
                       "note": "the LGD web service's district list, saved in this repository"})
    # OpenStreetMap: the 1.7 GB extract is not archived; name it and its date
    for prefix, fn, key in (("Highways and main roads", "roadnet.json", "date"), ("Rail: Dedicated Freight Corridors", "railnet.json", "osm")):
        n, f = match(prefix), os.path.join(ROOT, "data", fn)
        if n and os.path.exists(f):
            v = json.load(open(f)).get(key)
            out[n].append({"file": "india-latest.osm.pbf", "url": OSM_URL, "retrieved": v.get("date") if isinstance(v, dict) else v,
                           "note": "Geofabrik India extract, about 1.7 GB: not archived; read by pipeline/extract_osm.py"})
    # one row per file: a row kept from the old provenance.json is replaced by the same file's row rebuilt above
    # (from data/provenance/*.json, the LGD snapshot or the OSM date), so a new hash or date replaces the old one
    for n, rows in out.items():
        uniq = {}
        for r in rows:
            uniq[(r.get("file"), r.get("url"))] = r
        out[n] = list(uniq.values())
    datasets = [{"dataset": k, "files": v} for k, v in out.items()]
    # keep the old date when nothing changed, so a re-run leaves the file as it is
    same = old_prov is not None and old_prov.get("datasets") == datasets
    res = {"generated": old_prov["generated"] if same else datetime.date.today().isoformat(),
           "note": "Raw files each dataset was built from. Re-download the URL and compare its SHA-256 to check it is unchanged. "
                   "Datasets with no file were typed from the named publication and have no archived raw file.",
           "datasets": datasets}
    json.dump(res, open(os.path.join(ROOT, "data", "provenance.json"), "w"), separators=(",", ":"), ensure_ascii=False)
    with_files = sum(1 for v in out.values() if v)
    print(f"{with_files}/{len(out)} datasets with archived raw files, {sum(len(v) for v in out.values())} files")


if __name__ == "__main__":
    main()
