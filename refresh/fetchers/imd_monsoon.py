"""IMD district-wise southwest-monsoon rainfall (season to date, departure from normal).

Reads the daily IMD "District Rainfall Distribution" report as parsed to CSV by the open
sayantan-aquacarta/rainfall-pipeline project on GitHub (no key needed), using the same parser as
pipeline/build_monsoon.py. During June-September this picks up the latest report; from October to May
it keeps the final report of the last season (so a monthly run is a no-op until the next monsoon starts).
"""
import os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))


def fetch(params):
    import build_monsoon as BM
    _date, _url, b = BM.find_season_report()
    return BM.parse(b)


def after_write(new):
    """Keep the sources.json vintage (shown under the lens legend) in step with the season just written."""
    import build_monsoon as BM
    BM.write_source(new)


def validate(new, old):
    errs = []
    d = new.get("d", {})
    if len(d) < int(0.8 * 700):
        errs.append(f"only {len(d)} districts matched")
    for k, v in d.items():
        a, n, dep = v[0], v[1], v[2]
        if a < 0 or n < 0 or not (-100 <= dep <= 2000):
            errs.append(f"{k}: implausible {v}"); break
    if old:
        if new.get("season", "") < old.get("season", ""):
            errs.append(f"season went backwards ({old.get('season')} -> {new.get('season')})")
        elif new.get("season") == old.get("season") and new.get("periodEnd", "") < old.get("periodEnd", ""):
            errs.append(f"report date went backwards ({old.get('periodEnd')} -> {new.get('periodEnd')})")
    return errs
