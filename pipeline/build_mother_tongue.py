"""Largest mother tongue by district (Census 2011, table C-16).

Run:  python3 pipeline/build_mother_tongue.py [--refresh]

Input (pipeline/cache/layers/mothertongue/, recorded in data/provenance/layers.json)
  census_2011_district_languages.rda from the saketlab/censusindia R package (v0.4.0, GitHub): Census of India 2011
  C-16 "Population by mother tongue", district level, total/rural/urban, one row per district x mother tongue
  (640 Census-2011 districts). Read with pyreadr.

Method
  - Total-sector rows. Mother tongues as listed in C-16 (e.g. Bhojpuri and Hindi are separate mother tongues even
    though C-16 groups both under the Hindi language). Share = speakers / all speakers listed for the district
    (the package drops C-16's unnamed "Others" rows, so shares in some north-eastern districts are of named
    mother tongues only).
  - Census-2011 districts are matched to the repo's districts by state + name (data/gen/districts_aliases.py).
    Districts formed after 2011 show their parent district's 2011 figures in the app (labelled).
Output: "motherTongue" section of data/layers.json: langs[], d[id] = [top lang idx, share %, 2nd lang idx, share %]
"""
import ast, os, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import layer_fetch as F  # noqa: E402
from layer_common import DistrictMatcher, DISTRICTS, upsert_source, log  # noqa: E402
from layers_file import put_section  # noqa: E402

URL = "https://raw." + "githubusercontent.com/saketlab/censusindia/main/data/census_2011_district_languages.rda"


def census_tables():
    """Census-2011 state code -> current state id, and the 2011 AP districts now in Telangana, as defined in
    data/gen/build_districts_data.py (read without running that script)."""
    src = open(os.path.join(ROOT, "data", "gen", "build_districts_data.py"), encoding="utf-8").read()
    vals = {}
    for node in ast.parse(src).body:
        if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name) and node.targets[0].id in ("SC", "TG_2011"):
            vals[node.targets[0].id] = ast.literal_eval(node.value)
    return vals["SC"], vals["TG_2011"]


def main():
    import pyreadr
    p = F.get(URL, "mothertongue/census_2011_district_languages.rda", "Census of India 2011 C-16 (district), digitised in saketlab/censusindia R package v0.4.0", "mother_tongue")
    df = pyreadr.read_r(p)["census_2011_district_languages"]
    df = df[df["sector"] == "total"]
    SC, TG = census_tables()
    # LGD (30 Nov 2026) counts Mahe and Yanam as sub-districts of Puducherry district: their speakers are added to it
    M = DistrictMatcher(aliases={("PY", "Mahe"): "Puducherry", ("PY", "Yanam"): "Puducherry"}, census2011=True, fuzzy=0.86)
    by = defaultdict(dict)
    for (sc, dc, name), g in df.groupby(["state_code", "district_code", "district"]):
        st = SC[int(sc)]
        if st == "JK" and name in ("Leh(Ladakh)", "Kargil", "Leh (Ladakh)", "Leh"):
            st = "LA"
        if st == "AP" and name in TG:
            st = "TG"
        did = M(st, name)
        if not did:
            continue
        assert did not in by or did == "py-puducherry", (did, name)
        for lang, n in zip(g["language_name"], g["speakers"].astype(float)):
            by[did][lang] = by[did].get(lang, 0.0) + n
    M.report("mother tongue")
    langs_count = defaultdict(int)
    rows = {}
    for did, sp in by.items():
        tot = sum(sp.values())
        top = sorted(sp.items(), key=lambda t: -t[1])[:2]
        rows[did] = [(top[0][0], 100 * top[0][1] / tot), (top[1][0], 100 * top[1][1] / tot) if len(top) > 1 else (None, 0)]
        langs_count[top[0][0]] += 1
    langs = sorted({r[0][0] for r in rows.values()} | {r[1][0] for r in rows.values() if r[1][0]}, key=lambda l: (-langs_count.get(l, 0), l))
    li = {l: i for i, l in enumerate(langs)}
    d = {k: [li[a], round(sa, 1), li[b] if b else -1, round(sb, 1)] for k, ((a, sa), (b, sb)) in sorted(rows.items())}
    mt, tot = M.rate()
    log(f"mother tongue: Census-2011 districts {tot}, matched {mt} ({100 * mt / tot:.1f}%); repo districts with own 2011 data {len(d)}/{len(DISTRICTS)}; "
        f"top languages: {[(l, langs_count[l]) for l in langs[:12]]}")
    put_section("motherTongue", {"year": 2011, "langs": langs, "topCount": [langs_count.get(l, 0) for l in langs], "d": d,
                                 "note": "Largest mother tongue (C-16 mother-tongue level) and its share of listed speakers; post-2011 districts use their parent's figures."})
    upsert_source([{"dataset": "Mother tongue by district (layers.json motherTongue)", "source": "Census of India 2011, table C-16 Population by mother tongue (district), as digitised in the saketlab/censusindia R package v0.4.0",
                    "vintage": "Census 2011 (640 districts); districts formed later show their parent district", "url": "https://github.com/saketlab/censusindia",
                    "license": "Census of India (Government of India open data); package code MIT"}])


if __name__ == "__main__":
    main()
