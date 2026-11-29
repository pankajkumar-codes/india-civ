"""Source proof (data/provenance.json): for every dataset in data/sources.json, the raw files it was built from,
with their URL, retrieval date, size and SHA-256, so anyone can re-download a file and check it is the same.

Inputs:
  - the raw downloads under pipeline/cache/ (registered below with the URL they came from)
  - data/provenance/*.json, written by the newer pipeline scripts: [{source, url, retrieved, sha256, bytes, usedBy}]
Datasets with no archived raw file are listed as "typed from the publication" so the page says so plainly.

Run after the build scripts: python3 pipeline/provenance.py
"""
import glob, hashlib, json, os, datetime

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

    for pf in sorted(glob.glob(os.path.join(ROOT, "data", "provenance", "*.json"))):
        raw = json.load(open(pf))
        if isinstance(raw, dict):
            raw = raw.get("entries") or raw.get("files") or []
            if isinstance(raw, dict):
                raw = [dict(v, file=v.get("file") or k) for k, v in raw.items()]
        stem = os.path.splitext(os.path.basename(pf))[0]
        for e in raw:
            if not isinstance(e, dict) or not (e.get("sha256") or e.get("url")):
                continue
            n = best(e)
            if not n:
                n = HEAD.get(stem, stem)
            rec = {k: e[k] for k in ("url", "retrieved", "bytes", "sha256") if k in e}
            rec["file"] = e.get("file") or os.path.basename(e.get("url", "")) or e.get("source", "")
            if e.get("note"):
                rec["note"] = e["note"]
            rec["file"] = os.path.basename(rec["file"])
            out.setdefault(n, []).append(rec)
    res = {"generated": datetime.date.today().isoformat(),
           "note": "Raw files each dataset was built from. Re-download the URL and compare its SHA-256 to check it is unchanged. "
                   "Datasets with no file were typed from the named publication and have no archived raw file.",
           "datasets": [{"dataset": k, "files": v} for k, v in out.items()]}
    json.dump(res, open(os.path.join(ROOT, "data", "provenance.json"), "w"), separators=(",", ":"), ensure_ascii=False)
    with_files = sum(1 for v in out.values() if v)
    print(f"{with_files}/{len(out)} datasets with archived raw files, {sum(len(v) for v in out.values())} files")


if __name__ == "__main__":
    main()
