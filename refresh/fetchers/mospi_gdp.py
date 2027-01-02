"""India's real GDP and its growth, every year since 1950-51 and every quarter of the current series (#80).

Source: MoSPI / National Statistics Office national accounts, read from MoSPI's eSankhyiki NAS API
(https://api.mospi.gov.in/api/nas/getNASData, no key; the same data as the National Accounts Statistics and the
quarterly GDP press notes). Indicator 5 = Gross Domestic Product, account 1, constant (real) prices, Rs crore.

Three queries (QUERIES below), all at 2022-23 prices:
  back_2022_23  annual back series, 1950-51 to 2022-23 (released 31 Dec 2026; it replaced the 2011-12-price series,
                which the API no longer returns, #121)
  a_2022_23     annual series, 2022-23 onwards, with each year's revision status
  q_2022_23     quarterly series, Q1 2022-23 onwards (the latest quarter's press note adds a row)

The API answers a withdrawn base year with success and no rows. BASE is fixed on purpose, because a new base year
rewrites past growth rates: when MoSPI withdraws this one, the refresh fails and keeps the last good file until someone
has looked at the new series. While MoSPI serves both, the feed stays on BASE without an error, and base_year.py opens
an issue.

A year in both annual series is taken from a_2022_23, which MoSPI keeps revising. Quarterly growth is year on year (a
quarter against the same quarter a year earlier), as MoSPI reports it. Growth is computed from the levels and rounded
to one decimal, which matches the published rates.

Used by refresh/run.py (feed "mospi-gdp", monthly) and by data/gen/build_gdp.py (the same file from saved responses).
"""
import urllib.parse

from .common import get_json

API = "https://api.mospi.gov.in/api/nas/getNASData"
BASE = "2022-23"  # the price base of every series used
QUERIES = {
    "back_2022_23": {"base_year": "2022-23", "series": "Back", "frequency_code": 1},
    "a_2022_23": {"base_year": "2022-23", "series": "Current", "frequency_code": 1},
    "q_2022_23": {"base_year": "2022-23", "series": "Current", "frequency_code": 2},
}
# later in this list = more final
REVISIONS = ["First Advance Estimates", "Second Advance Estimates", "Provisional Estimates", "First Revised Estimates",
             "Second Revised Estimates", "Third Revised Estimates", "Final Estimates", "Additional Revision"]
SHORT = {"First Advance Estimates": "first advance estimate", "Second Advance Estimates": "second advance estimate",
         "Provisional Estimates": "provisional estimate", "First Revised Estimates": "first revised estimate",
         "Second Revised Estimates": "second revised estimate", "Third Revised Estimates": "third revised estimate",
         "Final Estimates": "final estimate", "Additional Revision": "revised"}
QUARTER_MONTHS = {"Q1": "Apr–Jun", "Q2": "Jul–Sep", "Q3": "Oct–Dec", "Q4": "Jan–Mar"}


def url(key):
    q = {"indicator_code": 5, "account_code": 1, **QUERIES[key], "page": 1, "limit": 200}  # the API caps limit at 200
    return API + "?" + urllib.parse.urlencode(q)


def fy_start(fy):
    return int(fy[:4])


def build(raw):
    """raw: {query key: API response} -> the data written to data/gdp.json"""
    def rows(key):
        r = raw[key]
        if not isinstance(r, dict) or r.get("statusCode") is not True or not isinstance(r.get("data"), list) or not r["data"]:
            raise ValueError(f"{key}: no data in the response ({(r or {}).get('msg') if isinstance(r, dict) else type(r).__name__}); "
                             f"if this repeats, check whether MoSPI replaced the {BASE} base year")
        meta = r.get("meta_data") or {}
        total, pages = meta.get("totalRecords"), meta.get("totalPages", 1)
        if not isinstance(total, int):
            raise ValueError(f"{key}: the response does not say how many records there are")
        if total > len(r["data"]) or pages != 1:
            raise ValueError(f"{key}: {total} records on {pages} pages but only {len(r['data'])} returned")
        other = {d.get("base_year") for d in r["data"]} - {BASE}
        if other:  # levels at another year's prices must never be mixed in or labelled as BASE prices
            raise ValueError(f"{key}: rows with base year {', '.join(sorted(map(str, other)))}, expected {BASE}")
        out = [d for d in r["data"] if d.get("indicator") == "Gross Domestic Product" and d.get("constant_price") not in (None, "")]
        if not out:
            raise ValueError(f"{key}: no GDP rows")
        return out

    def latest(rs):
        """year -> (constant-price GDP, revision) keeping the most final revision of each year"""
        out = {}
        for d in rs:
            rev = d.get("revision")
            if rev is not None and rev not in REVISIONS:  # a new label: fail and keep the last good file rather than guess its rank
                raise ValueError(f"unknown revision {rev!r} for {d['year']}")
            rank = REVISIONS.index(rev) if rev in REVISIONS else -1
            if d["year"] not in out or rank > out[d["year"]][2]:
                out[d["year"]] = (float(d["constant_price"]), rev, rank)
        return {y: (v, r) for y, (v, r, _) in out.items()}

    gdp = {**latest(rows("back_2022_23")), **latest(rows("a_2022_23"))}
    annual, before = [], None  # before: (start year, GDP) of the previous row
    for y in sorted(gdp, key=fy_start):
        v, rev = gdp[y]
        # by start year, not label: MoSPI writes "1998-99" but "1999-2000"
        growth = round((v / before[1] - 1) * 100, 1) if before and before[0] == fy_start(y) - 1 else None
        row = {"fy": y, "base": BASE, "gdpCr": round(v), "growth": growth}
        if rev:
            row["est"] = SHORT.get(rev, rev.lower())
        annual.append(row)
        before = (fy_start(y), v)

    q = {}
    for d in rows("q_2022_23"):
        q[(d["year"], d["quarter"])] = float(d["constant_price"])
    quarterly = []
    for (y, qq) in sorted(q, key=lambda k: (fy_start(k[0]), k[1])):
        prev = next((k for k in q if k[1] == qq and fy_start(k[0]) == fy_start(y) - 1), None)
        g = round((q[(y, qq)] / q[prev] - 1) * 100, 1) if prev else None
        quarterly.append({"fy": y, "q": qq, "months": QUARTER_MONTHS.get(qq, ""), "gdpCr": round(q[(y, qq)]), "growth": g})

    lq = next((r for r in reversed(quarterly) if r["growth"] is not None), None)
    la = next((r for r in reversed(annual) if r["growth"] is not None), None)
    if not lq or not la:
        raise ValueError("no quarter with a growth rate" if not lq else "no year with a growth rate")
    return {
        "source": "MoSPI, National Statistics Office: National Accounts (eSankhyiki NAS API), GDP at constant prices",
        "url": "https://esankhyiki.mospi.gov.in/macroindicators?product=nas",
        "unit": "Rs crore at constant prices; growth in % over the previous year (quarters: over the same quarter a year earlier)",
        "bases": {BASE: f"All years and quarters are at {BASE} prices (MoSPI back series to 2021-22, released 31 Dec 2026)"},
        "latestQuarter": {"fy": lq["fy"], "q": lq["q"], "months": lq["months"], "growth": lq["growth"]},
        "latestYear": {"fy": la["fy"], "growth": la["growth"], "est": la.get("est", "")},
        "annual": annual,
        "quarterly": quarterly,
    }


def fetch(params):
    return build({k: get_json(url(k), timeout=60) for k in QUERIES})


def validate(new, old):
    errs = []
    a, q = new.get("annual", []), new.get("quarterly", [])
    if not a or a[0]["fy"] != "1950-51":
        errs.append("annual series does not start in 1950-51")
    fys = [fy_start(r["fy"]) for r in a]
    if fys and fys != list(range(fys[0], fys[0] + len(fys))):
        errs.append("annual series has gaps")
    if len(a) < 75:
        errs.append(f"only {len(a)} years")
    if len(q) < 16:
        errs.append(f"only {len(q)} quarters")
    for r in a[1:]:  # every year after the first has a growth rate (a gap here means a year label did not match)
        if r["growth"] is None:
            errs.append(f"{r['fy']}: no growth rate")
    if q and any(r["growth"] is None for r in q[4:]):
        errs.append("a quarter after the first year has no growth rate")
    qs = [fy_start(r["fy"]) * 4 + int(r["q"][1]) - 1 for r in q]
    if qs and qs != list(range(qs[0], qs[0] + len(qs))):  # one quarter after another, Q4 rolling over to the next Q1
        errs.append("quarterly series has gaps")
    for r in a:  # also checks the committed file (data/validate.py); build() checks the API's own base_year
        if r["base"] != BASE:
            errs.append(f"{r['fy']}: not at {BASE} prices")
    for r in a + q:
        if not (r["gdpCr"] > 0):
            errs.append(f"{r['fy']} {r.get('q', '')}: GDP not positive")
        if r["growth"] is not None and not (-15 <= r["growth"] <= 25):
            errs.append(f"{r['fy']} {r.get('q', '')}: growth {r['growth']}% outside -15..25")
    if old and old.get("quarterly") and q:
        key = lambda r: (fy_start(r["fy"]), r["q"])
        if key(q[-1]) < key(old["quarterly"][-1]):
            errs.append(f"latest quarter went backwards ({old['quarterly'][-1]['fy']} {old['quarterly'][-1]['q']} -> {q[-1]['fy']} {q[-1]['q']})")
    if old and old.get("annual") and a and fy_start(a[-1]["fy"]) < fy_start(old["annual"][-1]["fy"]):
        errs.append("latest year went backwards")
    return errs[:10]


DATASET = "India GDP growth since 1950-51, annual and quarterly (gdp.json)"


def source_entry(new):
    return {"dataset": DATASET, "source": "MoSPI, National Statistics Office: National Accounts Statistics (eSankhyiki NAS API); GDP at constant prices",
            "vintage": vintage(new), "url": "https://esankhyiki.mospi.gov.in/macroindicators?product=nas",
            "license": "Government of India open data (no licence stated; attribute MoSPI)"}


def after_write(new):
    """Keep the Sources page vintage in step with the quarter just written."""
    import os, sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "pipeline"))
    from layer_common import upsert_source
    upsert_source([source_entry(new)])


def vintage(new):
    lq, la = new["latestQuarter"], new["latestYear"]
    return (f"Annual {new['annual'][0]['fy']} to {la['fy']} ({la['est'] or 'latest'}), quarterly to {lq['q']} {lq['fy']} ({lq['months']}); "
            f"{BASE} prices; refreshed monthly")


def summary(new):
    """status message for the refresh (refresh/run.py)"""
    lq = new["latestQuarter"]
    return f"{len(new['annual'])} years, {len(new['quarterly'])} quarters; latest {lq['q']} {lq['fy']} {lq['growth']}%"
