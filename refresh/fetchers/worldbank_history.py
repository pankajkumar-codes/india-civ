"""India's population, farm output and industry output for every year since 1960 (World Bank WDI API, no key; #87).

Feeds the top bar's Population, Food and Production panels (data/history/national.json). Each series must come back
whole: one page, as many rows as the API says it has, starting in 1960 with no gaps. Anything else fails the feed and
the last good file stays.
"""
import datetime
from .common import get_json

API = "https://api.worldbank.org/v2/country/IND/indicator/{code}?format=json&per_page=100"
# key -> (indicator code, what it measures, unit)
SERIES = {
    "population": ("SP.POP.TOTL", "Population, total", "people"),
    "agri": ("NV.AGR.TOTL.CD", "Agriculture, forestry, and fishing, value added", "current US$"),
    "ind": ("NV.IND.TOTL.CD", "Industry (including construction), value added", "current US$"),
}
DATASET = "India population, farm output and industry output by year since 1960 (history/national.json)"
FIRST = 1960


def url(key):
    return API.format(code=SERIES[key][0])


def series(key, resp):
    code = SERIES[key][0]
    if not (isinstance(resp, list) and len(resp) == 2 and isinstance(resp[0], dict) and isinstance(resp[1], list)):
        msg = resp[0].get("message") if isinstance(resp, list) and resp and isinstance(resp[0], dict) else None
        raise ValueError(f"{code}: unexpected response ({msg or type(resp).__name__})")
    meta, rows = resp
    if meta.get("pages") != 1 or meta.get("total") != len(rows):
        raise ValueError(f"{code}: {len(rows)} rows on page 1 of {meta.get('pages')}, total {meta.get('total')}")
    pts = []
    for r in rows:
        if (r.get("indicator") or {}).get("id") != code or (r.get("country") or {}).get("id") != "IN":
            raise ValueError(f"{code}: row for {r.get('indicator')} / {r.get('country')}")
        if r.get("value") is not None:
            pts.append([int(r["date"]), r["value"]])
    pts.sort()
    return {"code": code, "name": SERIES[key][1], "unit": SERIES[key][2], "lastUpdated": meta.get("lastupdated"), "points": pts}


def build(raw):
    """raw: {series key: API response} -> the data written to data/history/national.json"""
    return {"source": "World Bank, World Development Indicators", "url": "https://data.worldbank.org/country/india",
            "series": {k: series(k, raw[k]) for k in SERIES}}


def fetch(params):
    return build({k: get_json(url(k)) for k in SERIES})


def validate(new, old):
    errs, this_year = [], datetime.date.today().year
    for k in SERIES:
        s = (new.get("series") or {}).get(k)
        if not s or not s.get("points"):
            errs.append(f"{k}: missing"); continue
        p = s["points"]; years = [y for y, _ in p]
        if years[0] != FIRST:
            errs.append(f"{k}: starts in {years[0]}, not {FIRST}")
        if years != list(range(years[0], years[-1] + 1)):
            errs.append(f"{k}: gaps in the years")
        if years[-1] < this_year - 3:
            errs.append(f"{k}: latest year {years[-1]} is too old")
        if any(not (v > 0) for _, v in p):
            errs.append(f"{k}: a value is not positive")
        if old and k in old.get("series", {}) and old["series"][k]["points"] and years[-1] < old["series"][k]["points"][-1][0]:
            errs.append(f"{k}: latest year went backwards")
    pop = (new.get("series") or {}).get("population", {}).get("points") or []
    if pop and not (3.5e8 < pop[0][1] < 5e8 and 1.2e9 < pop[-1][1] < 1.7e9):
        errs.append("population outside plausible range")
    if any(b[1] <= a[1] for a, b in zip(pop, pop[1:])):
        errs.append("population fell in a year")
    return errs


def summary(new):
    p = new["series"]["population"]["points"]
    return f"{len(p)} years, {p[0][0]} to {p[-1][0]}; " + ", ".join(f"{k} to {s['points'][-1][0]}" for k, s in new["series"].items() if k != "population")


def vintage(new):
    s = new["series"]
    return (f"{FIRST} to {max(v['points'][-1][0] for v in s.values())} (population to {s['population']['points'][-1][0]}), "
            f"World Bank update of {max(v['lastUpdated'] or '' for v in s.values())}; refreshed monthly")


def source_entry(new):
    return {"dataset": DATASET, "source": "World Bank, World Development Indicators: " + "; ".join(f"{v['name']} ({v['code']})" for v in new["series"].values()),
            "vintage": vintage(new), "url": "https://data.worldbank.org/country/india", "license": "CC BY 4.0"}


def after_write(new):
    import os, sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "pipeline"))
    from layer_common import upsert_source
    upsert_source([source_entry(new)])
