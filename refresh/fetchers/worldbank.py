"""World Bank Indicators API (no key needed). Returns latest non-null value per indicator."""
from .common import get_json

BASE = "https://api.worldbank.org/v2/country/{c}/indicator/{i}?format=json&per_page=70"

# Plausible ranges for India; values outside are rejected (keeps last good data).
RANGES = {
    "population": (1.2e9, 1.7e9), "gdp_usd": (2e12, 1.5e13), "gdp_per_capita_usd": (1500, 12000),
    "gdp_growth_pct": (-12, 15), "life_expectancy": (60, 85), "literacy_adult_pct": (60, 100),
    "electricity_access_pct": (80, 100), "internet_users_pct": (10, 100), "forest_area_pct": (15, 35),
    "urban_pct": (30, 60),
}

def fetch(params):
    out = {}
    for key, code in params["indicators"].items():
        data = get_json(BASE.format(c=params["country"], i=code))
        rows = data[1] if isinstance(data, list) and len(data) > 1 and data[1] else []
        latest = next((r for r in rows if r.get("value") is not None), None)
        if latest:
            out[key] = {"value": latest["value"], "year": latest["date"], "code": code,
                        "source": "World Bank, World Development Indicators"}
    return out

def validate(new, old):
    errs = []
    if len(new) < 5:
        errs.append(f"only {len(new)} indicators returned")
    for k, v in new.items():
        lo, hi = RANGES.get(k, (float("-inf"), float("inf")))
        if not (lo <= v["value"] <= hi):
            errs.append(f"{k}={v['value']} outside plausible range {lo}..{hi}")
        if old and k in old and int(v["year"]) < int(old[k]["year"]):
            errs.append(f"{k} year went backwards ({old[k]['year']} -> {v['year']})")
    return errs
