"""Extract places of worship inside India's bounding box from the Overture Maps Places theme.

Overture publishes Places as GeoParquet on a public S3 bucket (CDLA-Permissive-2.0; sources include
Meta, Microsoft, Foursquare and OpenStreetMap). The files are ~12 GB in all, so this script reads only
each file's footer, keeps the row groups whose bbox statistics overlap India's bounding box, and reads
just a few columns of those row groups over HTTP range requests. Rows are kept when Overture's
taxonomy puts them under a place-of-worship category (see WORSHIP below).

Output: pipeline/cache/cities/src/overture_worship_india.csv  (lon, lat, category, confidence, name)
        pipeline/cache/cities/src/overture_worship_india.meta.json  (release, file keys + ETags, bytes read)

Usage:  python3 pipeline/fetch_overture_worship.py [--explore]
"""
import csv, io, json, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

import pyarrow.parquet as pq

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_DIR = os.path.join(ROOT, "pipeline", "cache", "cities", "src")
RELEASE = "2026-11-18.0"
BUCKET = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/"
PREFIX = "release/%s/theme=places/type=place/" % RELEASE
LON0, LON1, LAT0, LAT1 = 67.0, 98.5, 5.5, 37.6   # same box as data/world.json
COLS = ["bbox", "basic_category", "taxonomy", "names", "confidence", "operating_status"]
# A row is kept when "place_of_worship" is an element of its Overture taxonomy.hierarchy, e.g.
# cultural_and_historic/place_of_worship/hindu_place_of_worship. ("religious_organization", which covers
# offices and trusts, is not counted.)
WORSHIP = {"place_of_worship"}


class HttpRange(io.RawIOBase):
    """Seekable read-only file over HTTP Range requests (enough for pyarrow's Parquet reader)."""
    def __init__(self, url, size):
        self.url, self.size, self.pos, self.nread = url, size, 0, 0
    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.pos
    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else (self.pos + off if whence == 1 else self.size + off)
        return self.pos
    def read(self, n=-1):
        if n is None or n < 0: n = self.size - self.pos
        if n == 0 or self.pos >= self.size: return b""
        end = min(self.size, self.pos + n) - 1
        for attempt in range(4):
            try:
                req = urllib.request.Request(self.url, headers={"Range": "bytes=%d-%d" % (self.pos, end)})
                d = urllib.request.urlopen(req, timeout=180).read()
                break
            except Exception:
                if attempt == 3: raise
        self.pos += len(d); self.nread += len(d)
        return d
    def readinto(self, b):
        d = self.read(len(b)); b[:len(d)] = d; return len(d)


def list_files():
    url = BUCKET + "?list-type=2&prefix=" + urllib.request.quote(PREFIX)
    t = urllib.request.urlopen(url, timeout=60).read().decode()
    out = []
    for k, e, s in re.findall(r"<Key>(.*?)</Key>.*?<ETag>(.*?)</ETag>.*?<Size>(\d+)</Size>", t, re.S):
        if k.endswith(".parquet"):
            out.append({"key": k, "etag": e.replace("&quot;", "").replace('"', ""), "size": int(s)})
    return out


def scan(f, explore=False):
    fh = HttpRange(BUCKET + f["key"], f["size"])
    pf = pq.ParquetFile(fh)
    md = pf.metadata
    names = [md.schema.column(i).path for i in range(md.num_columns)]
    ix = {n: i for i, n in enumerate(names)}
    rows, groups = [], 0
    for rg in range(md.num_row_groups):
        r = md.row_group(rg)
        def mm(n):
            s = r.column(ix[n]).statistics
            return (s.min, s.max)
        xmin, ymin, xmax, ymax = mm("bbox.xmin"), mm("bbox.ymin"), mm("bbox.xmax"), mm("bbox.ymax")
        if xmax[1] < LON0 or xmin[0] > LON1 or ymax[1] < LAT0 or ymin[0] > LAT1:
            continue
        groups += 1
        t = pf.read_row_group(rg, columns=COLS).to_pylist()
        for x in t:
            b = x["bbox"]
            lon, lat = (b["xmin"] + b["xmax"]) / 2, (b["ymin"] + b["ymax"]) / 2
            if not (LON0 <= lon <= LON1 and LAT0 <= lat <= LAT1):
                continue
            tax = x.get("taxonomy") or {}
            hier = tax.get("hierarchy") or []
            cat = x.get("basic_category") or tax.get("primary") or ""
            if explore:
                rows.append((cat, "/".join(hier)))
                continue
            if any(h in WORSHIP for h in hier):
                if (x.get("operating_status") or "open") != "open" and x.get("operating_status") is not None:
                    continue
                rows.append((round(lon, 5), round(lat, 5), hier[-1], x.get("confidence"),
                             ((x.get("names") or {}).get("primary") or "").replace("\n", " ")))
        if explore and groups >= 3:
            break
    return rows, groups, fh.nread


def main():
    explore = "--explore" in sys.argv
    files = list_files()
    os.makedirs(OUT_DIR, exist_ok=True)
    if explore:
        from collections import Counter
        for f in files[::-1]:
            rows, g, nb = scan(f, explore=True)
            if rows: break
        c = Counter(h for _, h in rows)
        for k, v in c.most_common(400):
            if any(w in k for w in ["relig", "worship", "temple", "mosque", "church", "shrine", "gurud"]):
                print(v, k)
        print("groups", g, "bytes", nb, "rows", len(rows))
        return
    allrows, meta = [], []
    with ThreadPoolExecutor(max_workers=8) as ex:
        for f, (rows, g, nb) in zip(files, ex.map(scan, files)):
            allrows += rows
            meta.append({**f, "rowGroupsRead": g, "bytesRead": nb, "rowsKept": len(rows)})
            print(f["key"].rsplit("/", 1)[1][:10], g, nb, len(rows), flush=True)
    allrows.sort()
    with open(os.path.join(OUT_DIR, "overture_worship_india.csv"), "w", newline="") as fo:
        w = csv.writer(fo)
        w.writerow(["lon", "lat", "category", "confidence", "name"])
        w.writerows(allrows)
    json.dump({"release": RELEASE, "bucket": BUCKET, "prefix": PREFIX, "bbox": [LON0, LAT0, LON1, LAT1],
               "worshipCategories": sorted(WORSHIP), "files": meta}, open(os.path.join(OUT_DIR, "overture_worship_india.meta.json"), "w"), indent=1)
    print("kept", len(allrows))


if __name__ == "__main__":
    main()
