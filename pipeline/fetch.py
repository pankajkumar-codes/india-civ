"""Download & cache all raw inputs under pipeline/cache/. Idempotent (skips files already present)."""
import math, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")

NE_BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
NE_FILES = ["ne_10m_rivers_lake_centerlines", "ne_10m_lakes", "ne_10m_admin_0_countries",
            "ne_10m_coastline", "ne_10m_land", "ne_10m_minor_islands"]
DM_BASE = "https://raw.githubusercontent.com/datameet/maps/master/States/"
DM_FILES = ["Admin2.shp", "Admin2.dbf", "Admin2.shx", "Admin2.prj"]
TILE_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
DEM_Z = 7
BBOX = (67.0, 5.5, 98.5, 37.6)


def tile_range(z=DEM_Z, bbox=BBOX):
    n = 2 ** z
    def tx(lon): return int((lon + 180) / 360 * n)
    def ty(lat):
        r = math.radians(lat)
        return int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n)
    # pad by one tile so per-cell sampling near the bbox edge stays inside the mosaic
    return (tx(bbox[0]) - 1, tx(bbox[2]) + 1, ty(bbox[3]) - 1, ty(bbox[1]) + 1)


def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for attempt in range(4):
        try:
            data = urllib.request.urlopen(url, timeout=60).read()
            with open(path + ".part", "wb") as f:
                f.write(data)
            os.replace(path + ".part", path)
            return path
        except Exception as e:  # retry transient proxy errors
            err = e
    raise RuntimeError(f"failed {url}: {err}")


def main():
    jobs = [(NE_BASE + f + ".geojson", os.path.join(CACHE, "ne", f + ".geojson")) for f in NE_FILES]
    jobs += [(DM_BASE + f, os.path.join(CACHE, "datameet", f)) for f in DM_FILES]
    x0, x1, y0, y1 = tile_range()
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            jobs.append((TILE_URL.format(z=DEM_Z, x=x, y=y), os.path.join(CACHE, "dem", str(DEM_Z), f"{x}_{y}.png")))
    with ThreadPoolExecutor(16) as ex:
        list(ex.map(lambda j: get(*j), jobs))
    print(f"fetched/cached {len(jobs)} files", file=sys.stderr)


if __name__ == "__main__":
    main()
