"""Migrants by district and state (Census of India 2011, table D-02).

Run:  python3 pipeline/build_migration.py [--refresh]

Why 2011: it is the latest source with district (and state) figures. The PLFS "Migration in India 2020-21" report
(MoSPI) gives all-India rates only (28.9% of people were migrants), so it is cited as a national check, not mapped.

Input (pipeline/cache/layers/migration/, recorded in data/provenance/layers.json)
  - D-02 "Migrants classified by place of last residence, sex and duration of residence in place of enumeration",
    one XLSX per state/UT, from the Census of India NADA catalogue (censusindia.gov.in/nada, ids 10744-10778).
Measures (persons, all durations, place of enumeration Total)
  - all:   migrants by last residence (anyone whose last residence was elsewhere) as % of the 2011 population
  - inter: migrants whose last residence was in another state, as % of the 2011 population
Population is the Census 2011 total of the same area (districts.json census2011). State values are summed from the
district rows, because the 2011 state rows of J&K and Andhra Pradesh also cover today's Ladakh and Telangana.
Output: "migration" section of data/layers.json
"""
import os, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import layer_fetch as F  # noqa: E402
from layer_common import DistrictMatcher, DISTRICTS, DIST_BY_ID, upsert_source, log  # noqa: E402
from layers_file import put_section  # noqa: E402

BASE = "https://censusindia.gov.in/nada/index.php/catalog/"
# NADA catalogue ids of the 35 state/UT D-02 tables (10743 is the India table, not needed)
IDS = range(10744, 10779)
SRC = "Census of India 2011, table D-02 (migrants by place of last residence), Office of the Registrar General"
CODE_STATE = {  # Census 2011 state codes -> indiaciv state id (Ladakh's districts are under J&K in 2011)
    "01": "JK", "02": "HP", "03": "PB", "04": "CH", "05": "UT", "06": "HR", "07": "DL", "08": "RJ", "09": "UP", "10": "BR",
    "11": "SK", "12": "AR", "13": "NL", "14": "MN", "15": "MZ", "16": "TR", "17": "ML", "18": "AS", "19": "WB", "20": "JH",
    "21": "OR", "22": "CT", "23": "MP", "24": "GJ", "25": "DH", "26": "DH", "27": "MH", "28": "AP", "29": "KA", "30": "GA",
    "31": "LD", "32": "KL", "33": "TN", "34": "PY", "35": "AN",
}
# 2011 Andhra Pradesh districts that are in Telangana today (Census 2011 state code 28)
TG_2011 = {"Adilabad", "Nizamabad", "Karimnagar", "Medak", "Hyderabad", "Rangareddy", "Mahbubnagar", "Nalgonda", "Warangal", "Khammam"}
ALIASES = {("PY", "Mahe"): "Puducherry", ("PY", "Yanam"): "Puducherry"}  # LGD: sub-districts of Puducherry


def download():
    """Resolve each catalogue page to its XLSX and fetch it (cached)."""
    import re, urllib.request
    paths = []
    for cid in IDS:
        rel = f"migration/d02_{cid}.xlsx"
        req = urllib.request.Request(BASE + str(cid), headers={"User-Agent": F.UA})
        html = urllib.request.urlopen(req, timeout=90).read().decode("utf-8", "replace")
        m = re.search(r'(https://censusindia\.gov\.in/nada/index\.php/catalog/\d+/download/\d+/[^"]+\.xlsx)', html, re.I)
        if not m:
            raise SystemExit(f"no XLSX link on catalogue page {cid}")
        url = m.group(1)
        paths.append(F.get(url, rel, SRC + f" (NADA catalogue {cid})", "migration"))
    return paths


def main():
    import openpyxl
    M = DistrictMatcher(aliases=ALIASES, census2011=True, fuzzy=0.86)
    pop_d = {d["id"]: d["census2011"]["population"] for d in DISTRICTS if d.get("census2011")}
    acc = defaultdict(lambda: [0, 0])  # did -> [all migrants, inter-state]
    for p in download():
        ws = openpyxl.load_workbook(p, read_only=True).active
        for r in ws.iter_rows(min_row=6, values_only=True):
            if not r[0] or r[6] != "Total" or r[5] != "Total":
                continue
            kind = 0 if r[4] == "Total" else 1 if r[4] == "States in India beyond the state of enumeration" else None
            if kind is None:
                continue
            sc, dc, name, n = str(r[1]).zfill(2), str(r[2]).zfill(3), str(r[3]).strip(), int(r[7])
            st = CODE_STATE[sc]
            if dc == "000":  # state rows: 2011 J&K and Andhra Pradesh include today's Ladakh and Telangana, so
                continue     # state values are summed from districts below instead
            if st == "JK" and name in ("Leh(Ladakh)", "Leh (Ladakh)", "Kargil"):
                st = "LA"
            if st == "AP" and name in TG_2011:
                st = "TG"
            did = M(st, name)
            if did:
                acc[did][kind] += n
    M.report("migration")
    d = {k: [round(100 * a / pop_d[k], 1), round(100 * b / pop_d[k], 1)] for k, (a, b) in sorted(acc.items()) if k in pop_d}
    pop_s = defaultdict(int)
    for dd in DISTRICTS:
        if dd.get("census2011"):
            pop_s[dd["state"]] += dd["census2011"]["population"]
    st_acc = defaultdict(lambda: [0, 0])
    for k, (a, b) in acc.items():
        st_acc[DIST_BY_ID[k]["state"]][0] += a
        st_acc[DIST_BY_ID[k]["state"]][1] += b
    s = {st: [round(100 * a / pop_s[st], 1), round(100 * b / pop_s[st], 1)] for st, (a, b) in sorted(st_acc.items()) if pop_s.get(st)}
    log(f"migration 2011: {len(d)} districts, {len(s)} states; India migrants "
        f"{100 * sum(v[0] for v in st_acc.values()) / sum(pop_s.values()):.1f}%")
    put_section("migration", {"year": 2011, "fields": ["all", "inter"], "d": d, "s": s,
                              "method": "Migrants by place of last residence (all durations) as % of the 2011 population; inter = last residence in another state",
                              "check": "PLFS 2020-21 (MoSPI, Migration in India 2020-21): all-India migration rate 28.9%"})
    upsert_source([{"dataset": "Migration (layers.json migration)", "source": SRC + "; national check: MoSPI, Migration in India 2020-21 (PLFS)",
                    "vintage": "Census 2011 (latest district and state figures); PLFS 2020-21 has all-India figures only",
                    "url": "https://censusindia.gov.in/nada/index.php/catalog/10743", "license": "Census of India (Government of India open data)"}])


if __name__ == "__main__":
    main()
