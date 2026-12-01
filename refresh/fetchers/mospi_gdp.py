"""India's real GDP and its growth, every year since 1950-51 and every quarter of the current series (#80).

Source: MoSPI / National Statistics Office national accounts, read from MoSPI's eSankhyiki NAS API
(https://api.mospi.gov.in/api/nas/getNASData, no key; the same data as the National Accounts Statistics and the
quarterly GDP press notes). Indicator 5 = Gross Domestic Product, account 1, constant (real) prices, Rs crore.

Four queries (QUERIES below):
  back_2011_12  annual back series at 2011-12 prices, 1950-51 to 2011-12
  a_2011_12     annual 2011-12 series, 2011-12 to 2025-26 (several revisions per year: the latest is used)
  a_2022_23     annual series at 2022-23 prices (base revised 27 Feb 2026), 2022-23 onwards
  q_2022_23     quarterly series at 2022-23 prices, Q1 2022-23 onwards (the latest quarter's press note adds a row)

Annual growth uses one base per year pair: the 2011-12 base (back series, then the 2011-12 series) to 2022-23,
then the 2022-23 base from 2023-24. Quarterly growth is year on year (a quarter against the same quarter a year
earlier), as MoSPI reports it. Growth is computed from the levels and rounded to one decimal, which matches the
published rates (checked against NAS 2026 Statement 8.18.1 and the Q2 2026-27 press note).

Used by refresh/run.py (feed "mospi-gdp", monthly) and by data/gen/build_gdp.py (first build from saved responses).
"""
import urllib.parse

from .common import get_json

API = "https://api.mospi.gov.in/api/nas/getNASData"
QUERIES = {
    "back_2011_12": {"base_year": "2011-12", "series": "Back", "frequency_code": 1},
    "a_2011_12": {"base_year": "2011-12", "series": "Current", "frequency_code": 1},
    "a_2022_23": {"base_year": "2022-23", "series": "Current", "frequency_code": 1},
    "q_2022_23": {"base_year": "2022-23", "series": "Current", "frequency_code": 2},
}
# later in this list = more final; "Additional Revision" is the 2011-12 series' last word on a year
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
        if not isinstance(r, dict) or not isinstance(r.get("data"), list):
            raise ValueError(f"{key}: no data list in the response")
        total = (r.get("meta_data") or {}).get("totalRecords")
        if isinstance(total, int) and total > len(r["data"]):
            raise ValueError(f"{key}: {total} records but only {len(r['data'])} returned (more than one page)")
        return [d for d in r["data"] if d.get("indicator") == "Gross Domestic Product" and d.get("constant_price") not in (None, "")]

    def latest(rs):
        """year -> (constant-price GDP, revision) keeping the most final revision of each year"""
        out = {}
        for d in rs:
            rev = d.get("revision")
            rank = REVISIONS.index(rev) if rev in REVISIONS else -1
            if d["year"] not in out or rank > out[d["year"]][2]:
                out[d["year"]] = (float(d["constant_price"]), rev, rank)
        return {y: (v, r) for y, (v, r, _) in out.items()}

    back = latest(rows("back_2011_12"))
    s11 = latest(rows("a_2011_12"))
    s22 = latest(rows("a_2022_23"))
    old = {**back, **s11}  # one 2011-12-price series: back series to 2010-11, the 2011-12 series from 2011-12
    years = sorted(set(old) | set(s22), key=fy_start)

    # MoSPI labels years "1998-99" but "1999-2000", so the previous year is found by its start year, not by its label
    label = {fy_start(y): y for y in list(old) + list(s22)}
    annual = []
    for y in years:
        prev = label.get(fy_start(y) - 1)
        # growth from the 2022-23 series once both years are in it, else from the 2011-12 series
        if y in s22 and prev in s22:
            base, cur, before = "2022-23", s22[y], s22[prev][0]
        elif y in old:
            base, cur, before = "2011-12", old[y], old.get(prev, (None,))[0]
        else:
            continue
        row = {"fy": y, "base": base, "gdpCr": round(cur[0]), "growth": round((cur[0] / before - 1) * 100, 1) if before else None}
        if cur[1]:
            row["est"] = SHORT.get(cur[1], cur[1].lower())
        annual.append(row)

    q = {}
    for d in rows("q_2022_23"):
        q[(d["year"], d["quarter"])] = float(d["constant_price"])
    quarterly = []
    for (y, qq) in sorted(q, key=lambda k: (fy_start(k[0]), k[1])):
        prev = next((k for k in q if k[1] == qq and fy_start(k[0]) == fy_start(y) - 1), None)
        g = round((q[(y, qq)] / q[prev] - 1) * 100, 1) if prev else None
        quarterly.append({"fy": y, "q": qq, "months": QUARTER_MONTHS.get(qq, ""), "gdpCr": round(q[(y, qq)]), "growth": g})

    lq = next(r for r in reversed(quarterly) if r["growth"] is not None)
    la = next(r for r in reversed(annual) if r["growth"] is not None)
    return {
        "source": "MoSPI, National Statistics Office: National Accounts (eSankhyiki NAS API), GDP at constant prices",
        "url": "https://esankhyiki.mospi.gov.in/macroindicators?product=nas",
        "unit": "Rs crore at constant prices; growth in % over the previous year (quarters: over the same quarter a year earlier)",
        "bases": {
            "2011-12": "1950-51 to 2022-23: 2011-12 prices (MoSPI back series to 2010-11, then the 2011-12 series)",
            "2022-23": "2023-24 onwards: 2022-23 prices (new base released 27 Feb 2026)",
        },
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
    return (f"Annual 1950-51 to {la['fy']} ({la['est'] or 'latest'}), quarterly to {lq['q']} {lq['fy']} ({lq['months']}); "
            "2011-12 prices to 2022-23, 2022-23 prices after; refreshed monthly")
