#!/usr/bin/env python3
"""First build of data/gdp.json (India's real GDP growth, annual since 1950-51 and quarterly; #80).

The monthly refresh (feed "mospi-gdp", refresh/fetchers/mospi_gdp.py) keeps data/gdp.json up to date by calling MoSPI's
eSankhyiki NAS API itself. This script makes the same file from saved copies of the four API responses, with the same
code, and records each response's URL, retrieval date, size and SHA-256 in data/provenance/gdp.json.

Indian government hosts are not reachable from the build machine, so on 1 Dec 2026 the responses were downloaded on a
desktop PC with curl (the URLs are refresh/fetchers/mospi_gdp.url(key)) and copied here byte for byte. Nothing was
typed in. The values were cross-checked: the 2011-12-price levels for 1950-51 to 2022-23 match the Economic Survey
2025-26 Statistical Appendix Table 1.7 to within 0.0002%, and the quarterly growth rates match NAS 2026 Statement
8.18.1 and the press note on Q2 2026-27 GDP (30 Nov 2026: 7.9%).

Run: python3 data/gen/build_gdp.py <dir with back_2011_12.json a_2011_12.json a_2022_23.json q_2022_23.json> [YYYY-MM-DD]
Then: python3 pipeline/provenance.py
"""
import datetime, hashlib, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "refresh"))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
from fetchers import mospi_gdp as M  # noqa: E402
from layer_common import upsert_source  # noqa: E402


def main(src, retrieved):
    raw, recs = {}, []
    for k in M.QUERIES:
        p = os.path.join(src, k + ".json")
        b = open(p, "rb").read()
        raw[k] = json.loads(b)
        recs.append({"source": f"MoSPI eSankhyiki NAS API, GDP at constant prices ({k})", "url": M.url(k), "file": k + ".json",
                     "retrieved": retrieved, "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest(), "usedBy": ["data/gdp.json"]})
    data = M.build(raw)
    errs = M.validate(data, None)
    if errs:
        sys.exit("; ".join(errs))
    with open(os.path.join(ROOT, "data", "gdp.json"), "w") as f:
        json.dump({"feed": "mospi-gdp", "fetchedAt": retrieved + "T00:00:00+00:00", "data": data}, f, indent=1, ensure_ascii=False)
    with open(os.path.join(ROOT, "data", "provenance", "gdp.json"), "w") as f:
        json.dump({"_doc": "Raw MoSPI API responses behind the first data/gdp.json (data/gen/build_gdp.py). Later monthly refreshes "
                           "call the same URLs (refresh/fetchers/mospi_gdp.py).", "entries": recs}, f, indent=1, ensure_ascii=False)
        f.write("\n")
    upsert_source([M.source_entry(data)])
    print(f"{len(data['annual'])} years, {len(data['quarterly'])} quarters; latest {data['latestQuarter']}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else datetime.date.today().isoformat())
