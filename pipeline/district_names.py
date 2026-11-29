"""Canonical district list shared by pipeline/build_districts.py and data/gen/build_districts_data.py.

Boundary source: OpenStreetMap admin_level=5 districts as packaged (with GoI-depiction border patches) by the
`vardhan-maps` npm package (ODbL, (c) OpenStreetMap contributors). This module turns those raw OSM names into
current official names and stable ids, and lists districts that exist officially but have no polygon there.
"""
import re
import unicodedata

# vardhan-maps "state" property -> India Civ state id
OSM_STATE = {
    "Andaman and Nicobar Islands": "AN", "Andhra Pradesh": "AP", "Arunachal Pradesh": "AR", "Assam": "AS",
    "Bihar": "BR", "Chandigarh": "CH", "Chhattisgarh": "CT", "Dadra and Nagar Haveli and Daman and Diu": "DH",
    "Delhi": "DL", "Goa": "GA", "Gujarat": "GJ", "Haryana": "HR", "Himachal Pradesh": "HP",
    "Jammu and Kashmir": "JK", "Jharkhand": "JH", "Karnataka": "KA", "Kerala": "KL", "Ladakh": "LA",
    "Lakshadweep": "LD", "Madhya Pradesh": "MP", "Maharashtra": "MH", "Manipur": "MN", "Meghalaya": "ML",
    "Mizoram": "MZ", "Nagaland": "NL", "Odisha": "OR", "Puducherry": "PY", "Punjab": "PB", "Rajasthan": "RJ",
    "Sikkim": "SK", "Tamil Nadu": "TN", "Telangana": "TG", "Tripura": "TR", "Uttar Pradesh": "UP",
    "Uttarakhand": "UT", "West Bengal": "WB",
}

# (state, cleaned OSM name) -> current official name
NAME_FIX = {
    ("KA", "Coorg"): "Kodagu", ("KA", "Shimoga"): "Shivamogga",
    ("AP", "Konaseema"): "Dr. B. R. Ambedkar Konaseema", ("AP", "Anantapuram"): "Anantapuramu",
    ("AS", "Karimganj"): "Sribhumi", ("AS", "Marigaon"): "Morigaon",
    ("GJ", "Dang"): "Dangs", ("GJ", "Devbhumi Dwaraka"): "Devbhumi Dwarka", ("GJ", "Panchmahal"): "Panchmahals",
    ("MZ", "Saiha"): "Siaha",
    ("TN", "Nilgiris"): "The Nilgiris",
    ("TG", "Medchal–Malkajgiri"): "Medchal-Malkajgiri",
    ("UP", "Sharavasti"): "Shravasti", ("UP", "Mahrajganj"): "Maharajganj",
    ("WB", "Maldah"): "Malda",
}

# Official districts with no polygon in the boundary source (point-only; lat/lon = HQ)
EXTRA = [
    {"state": "PY", "name": "Mahe", "hq": "Mahe", "lat": 11.70, "lon": 75.54},
    {"state": "PY", "name": "Yanam", "hq": "Yanam", "lat": 16.73, "lon": 82.21},
    {"state": "LA", "name": "Changthang", "hq": "Nyoma", "lat": 33.20, "lon": 78.65},
    {"state": "AR", "name": "Itanagar Capital Complex", "hq": "Itanagar", "lat": 27.10, "lon": 93.62},
    # Hansi (Haryana, effective 22 Dec 2025): point from datta07 Haryana sub-district HQ layer (Hansi, SDTCODE11 00396)
    {"state": "HR", "name": "Hansi", "hq": "Hansi", "lat": 29.098, "lon": 75.967},
]


def clean_name(state, raw):
    n = re.sub(r"\s+(district|District)$", "", raw.strip())
    return NAME_FIX.get((state, n), n)


def kebab(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def district_id(state, name):
    return f"{state.lower()}-{kebab(name)}"


def master_from_features(features):
    """[(id, name, state, feature_index or None)] sorted by state id then name; EXTRA appended per state."""
    rows = []
    for i, f in enumerate(features):
        st = OSM_STATE[f["properties"]["state"]]
        nm = clean_name(st, f["properties"]["name"])
        rows.append((district_id(st, nm), nm, st, i))
    for e in EXTRA:
        rows.append((district_id(e["state"], e["name"]), e["name"], e["state"], None))
    rows.sort(key=lambda r: (r[2], r[1]))
    ids = [r[0] for r in rows]
    assert len(ids) == len(set(ids)), "duplicate district ids"
    return rows
