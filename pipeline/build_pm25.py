"""Annual mean PM2.5 by district, satellite-derived (ACAG SatPM V6.GL.03, 2024).

Run:  python3 pipeline/build_pm25.py [--refresh]

Inputs (pipeline/cache/layers/pm25/, recorded in data/provenance/layers.json)
  - V6GL03.CNNPM25.0p10.GL.202401-202412.nc: annual-mean surface PM2.5 for 2024 on a 0.1 degree global grid, Atmospheric Composition Analysis Group, Washington University in St. Louis (satpm.org), from the
    public AWS bucket s3://satpmdata. Method: CNN-based hybrid of satellite AOD, GEOS-Chem and ground monitors.
  - IndiaPM25-V6GL03-Annual-REGIONAL-1998-2024-wThresFrac.csv: ACAG's own population-weighted state means.

Method
  - District value = mean of the grid value at the centre of each of the district's map hexes (8 km hexes, nearest
    0.1 degree cell), i.e. an area mean, not population-weighted. Districts too small to own a hex use the grid
    value at their HQ point.
  - State value = ACAG's population-weighted mean for 2024 (from the region summary table).
Output: "pm25" section of data/layers.json
"""
import csv, json, os, sys
from collections import defaultdict

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import layer_fetch as F  # noqa: E402
from layer_common import state_id, world_grid, DISTRICTS, upsert_source, log  # noqa: E402
from layers_file import put_section  # noqa: E402

YEAR = 2024
S3 = "https://satpmdata.s3.amazonaws.com/V6GL03/"
NC = f"CNNPM25c0p10/Annual/GL/V6GL03.CNNPM25.0p10.GL.{YEAR}01-{YEAR}12.nc"
SUMMARY = "RegionSummaries/IndiaPM25-V6GL03-Annual-REGIONAL-1998-2024-wThresFrac.csv"
SRC = "ACAG / Washington University in St. Louis, SatPM V6.GL.03 (CNN hybrid PM2.5)"


def main():
    import netCDF4
    p = F.get(S3 + NC, "pm25/" + os.path.basename(NC), SRC + f", annual {YEAR}, 0.10 deg, global (CC BY 4.0)", "pm25")
    ds = netCDF4.Dataset(p)
    pm = np.ma.filled(ds["PM25"][:], np.nan).astype(float)
    pm[pm < 0] = np.nan  # fill value -999 (sea, no data)
    la, lo = np.asarray(ds["lat"][:], float), np.asarray(ds["lon"][:], float)
    dla, dlo = la[1] - la[0], lo[1] - lo[0]

    def sample(lon, lat):
        i = np.clip(np.rint((np.asarray(lat) - la[0]) / dla).astype(int), 0, la.size - 1)
        j = np.clip(np.rint((np.asarray(lon) - lo[0]) / dlo).astype(int), 0, lo.size - 1)
        return pm[i, j]

    G = world_grid()
    india = np.nonzero(G["district"] > 0)[0]
    vals = sample(G["lon"][india], G["lat"][india])
    acc = defaultdict(list)
    for c, v in zip(india, vals):
        if np.isfinite(v):
            acc[G["districts"][G["district"][c] - 1]].append(v)
    d = {k: round(float(np.mean(v)), 1) for k, v in acc.items()}
    pts = 0
    for dd in DISTRICTS:
        if dd["id"] not in d and isinstance(dd.get("lat"), (int, float)):
            v = float(sample(dd["lon"], dd["lat"]))
            if np.isfinite(v):
                d[dd["id"]] = round(v, 1); pts += 1
    log(f"PM2.5 {YEAR}: {len(d)}/{len(DISTRICTS)} districts ({pts} from HQ point); range {min(d.values())}..{max(d.values())}")

    sp = F.get(S3 + SUMMARY, "pm25/" + os.path.basename(SUMMARY), SRC + ", India state population-weighted means 1998-2024 (CC BY 4.0)", "pm25")
    s, miss = {}, []
    with open(sp, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["Year"] != str(YEAR):
                continue
            st = state_id(r["Region"])
            if st:
                s[st] = round(float(r["Population-Weighted PM2.5 [ug/m3]"]), 1)
            else:
                miss.append(r["Region"])
    log(f"state rows {len(s)}; unmatched regions {miss}")
    put_section("pm25", {"year": YEAR, "unit": "µg/m³", "d": dict(sorted(d.items())), "s": dict(sorted(s.items())),
                         "method": "District: area mean of the 0.1° annual grid sampled at each map hex; state: ACAG population-weighted mean"})
    upsert_source([{"dataset": "Air quality: PM2.5 annual mean (layers.json pm25)", "source": SRC + "; satellite AOD + GEOS-Chem + ground monitors, via the public AWS bucket s3://satpmdata",
                    "vintage": f"Annual mean {YEAR}; district = area mean over map hexes (0.1° grid), state = ACAG population-weighted mean",
                    "url": "https://sites.wustl.edu/acag/datasets/surface-pm2-5/", "license": "CC BY 4.0 (cite Shen et al., satpm.org)"}])


if __name__ == "__main__":
    main()
