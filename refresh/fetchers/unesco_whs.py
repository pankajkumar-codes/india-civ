"""India's UNESCO World Heritage properties and the year each was inscribed (UNESCO open data API, no key; #87).

Feeds the top bar's Heritage sites panel (data/history/heritage.json) and keeps the chip's India-wide count
(indicator unesco_whs_count, nationalTotal) equal to the number of properties. The list must come back whole: as many
records as the API says match, each with an id, name, inscription year and category.
"""
import datetime, urllib.parse
from .common import get_json

API = "https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/records"
FIELDS = "id_no,name_en,date_inscribed,secondary_dates,category,transboundary,danger,states_names"
DATASET = "India's UNESCO World Heritage properties by year inscribed (history/heritage.json)"
FIRST = 1983  # India's first inscriptions


def url():
    return API + "?" + urllib.parse.urlencode({"select": FIELDS, "refine": "states_names:India", "order_by": "date_inscribed,id_no", "limit": 100})


def build(resp):
    if not isinstance(resp, dict) or not isinstance(resp.get("results"), list) or not isinstance(resp.get("total_count"), int):
        raise ValueError(f"unexpected response ({(resp or {}).get('message') if isinstance(resp, dict) else type(resp).__name__})")
    rows = resp["results"]
    if resp["total_count"] != len(rows):
        raise ValueError(f"{len(rows)} records returned of {resp['total_count']}")
    sites = []
    for r in rows:
        if "India" not in (r.get("states_names") or []):
            raise ValueError(f"{r.get('id_no')}: not an Indian property")
        y = str(r.get("date_inscribed") or "")
        if not (r.get("id_no") and r.get("name_en") and y.isdigit() and r.get("category") in ("Cultural", "Natural", "Mixed")):
            raise ValueError(f"incomplete record {r.get('id_no')}")
        ext = sorted({int(x) for x in str(r.get("secondary_dates") or "").replace(";", ",").split(",") if x.strip().isdigit()} - {int(y)})
        sites.append({"id": int(r["id_no"]), "name": r["name_en"].strip(), "year": int(y), "category": r["category"],
                      **({"extended": ext} if ext else {}), **({"transboundary": True} if str(r.get("transboundary")) == "true" else {}),
                      **({"danger": True} if str(r.get("danger")) == "true" else {})})
    sites.sort(key=lambda s: (s["year"], s["name"]))
    return {"source": "UNESCO World Heritage Centre (UNESCO open data, dataset whc001)", "url": "https://whc.unesco.org/en/statesparties/in",
            "total": len(sites), "sites": sites}


def fetch(params):
    return build(get_json(url()))


def validate(new, old):
    errs, s, this_year = [], new.get("sites") or [], datetime.date.today().year
    if len(s) < 40:
        errs.append(f"only {len(s)} properties")
    if new.get("total") != len(s):
        errs.append("total does not match the list")
    if len({x["id"] for x in s}) != len(s):
        errs.append("duplicate property ids")
    if s and (min(x["year"] for x in s) != FIRST or max(x["year"] for x in s) > this_year):
        errs.append("inscription years outside 1983 to this year")
    if old and len(s) < old.get("total", 0) - 1:
        errs.append(f"properties dropped from {old['total']} to {len(s)}")
    return errs


def _indicators():
    import json, os
    p = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data", "indicators.json")
    with open(p, encoding="utf-8") as f:
        doc = json.load(f)
    ind = next((i for i in doc["indicators"] if i["id"] == "unesco_whs_count"), None)
    if ind is None:
        raise ValueError("unesco_whs_count not in indicators.json")
    return p, doc, ind


def states_behind(new, ind):
    """True when a property was inscribed after the state values of unesco_whs_count were last updated"""
    upd = (ind.get("latestRelease") or {}).get("released") or ""
    return bool(upd[:4].isdigit()) and max(x["year"] for x in new["sites"]) > int(upd[:4])


def summary(new):
    msg = f"{new['total']} properties; latest {new['sites'][-1]['name']} ({new['sites'][-1]['year']})"
    try:
        if states_behind(new, _indicators()[2]):
            msg += "; the unesco_whs_count state values need updating"
    except Exception:
        pass
    return msg


def source_entry(new):
    return {"dataset": DATASET, "source": "UNESCO World Heritage Centre, World Heritage List (UNESCO open data platform, dataset whc001)",
            "vintage": f"{new['total']} properties, {FIRST} to {max(x['year'] for x in new['sites'])}; refreshed monthly",
            "url": "https://whc.unesco.org/en/statesparties/in", "license": "UNESCO open data (CC BY-SA 3.0 IGO)"}


def after_write(new):
    """Sources page entry, and the top bar's India-wide count (indicator unesco_whs_count, nationalTotal). The indicator is
    looked up first, so a failure leaves sources.json untouched too (refresh/run.py then restores heritage.json)."""
    import json, os, sys
    p, doc, ind = _indicators()
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "pipeline"))
    from layer_common import upsert_source
    upsert_source([source_entry(new)])
    if ind.get("nationalTotal") != new["total"]:
        ind["nationalTotal"] = new["total"]
        with open(p, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, indent=1)
            f.write("\n")
