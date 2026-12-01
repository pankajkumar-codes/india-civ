#!/usr/bin/env python3
"""Fetch and parse the newer official state tables that replace typed-in values in data/indicators.json.

Writes data/provenance/official_2026.json: per table {url, retrieved, sha256, bytes, table, values{state: v}}.
adv_indicators.py reads it (provenance "fetched"). Downloaded files are cached in pipeline/cache/official/.

Tables:
  - CEA installed capacity as on 31 Aug 2026, location-wise by state (National Power Portal, five regional PDFs):
    "Total of <state>" row, Grand Total column (MW).
  - PLFS Annual Report 2025 (calendar year 2025, MoSPI, published 29 May 2026), Appendix A:
    Table 18.0 unemployment rate, usual status (ps+ss), age 15+, rural+urban persons;
    Table 16.0 labour force participation rate, usual status (ps+ss), age 15+, rural+urban females.
  - NFHS-6 (2023-24) India and State/UT fact sheets (IIPS, May 2026): six key indicators, NFHS-6 total column.
    Values the sheet prints in brackets (few cases) or as * (suppressed) are left out. Manipur was not surveyed.

Run: python3 data/gen/fetch_official.py   (needs pdfplumber)

data/provenance/official_2026b.json (Dec 2026, issue #27) has the same per-table layout ({table, files[{url, landing?,
retrieved, sha256, bytes, page?}], values}) but was not written by this script: the Indian government hosts it reads
from are not reachable from the build machine, so each file was fetched in a desktop browser on 1 Dec 2026 from its
official URL, hashed there (SHA-256 of the exact bytes) and parsed in the page (pdf.js for PDFs, the XLSX sheet XML
for RBI tables), and only the parsed values were kept. Its tables:
  - SRS Statistical Report 2024 (ORGI), Statement 46: IMR, total.
  - ISFR 2023 (FSI): forest cover as % of geographical area (Vol. 2 state tables; India from Vol. 1 Table 2.4).
  - AISHE Final Report 2023-24: Table 19 GER (18-23) and Table 4 colleges per lakh population (18-23).
  - HCES 2023-24 Fact Sheet (MoSPI), Statement 7: average MPCE, rural and urban.
  - RBI Handbook of Statistics on Indian States 2025-26: Table 21 GSDP and Table 19 per-capita NSDP, current prices.
  - RBI Handbook of Statistics on the Indian Economy 2025-26: Table 133 (Rs per USD) and Table 1 (GDP).
  - CEA installed capacity as on 31 Oct 2026 by mode, and MNRE state-wise RE capacity as on 31.10.2026.
  - DPIIT quarterly FDI fact sheet to March 2026: top 10 states, FDI equity inflow by year.
  - MoPSW cargo handled at major and non-major ports, March 2026 reports: 2024-25 and 2025-26 by port.
To check that a published file is unchanged: python3 data/gen/fetch_official.py --verify-b
(re-downloads each file into pipeline/cache/official/b/ and compares its size and SHA-256 with the record).
"""
import datetime, hashlib, json, os, re, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
CACHE = os.path.join(ROOT, "pipeline", "cache", "official")
OUT = os.path.join(ROOT, "data", "provenance", "official_2026.json")
UA = "Mozilla/5.0 (indiaciv data pipeline)"

NPP = "https://npp.gov.in/public-reports/cea/monthly/installcap/2026/AUG/"
CEA_FILES = [f"capacity2-{r}-2026-08.pdf" for r in ("Northern", "Western", "Southern", "Eastern", "North-Eastern")]
PLFS_URL = ("https://www.mospi.gov.in/uploads/publications_reports/publications_reports1780040415321_"
            "0624fb13-fb47-40bc-b470-7c7e9635c3ef_PLFS_2025_F_REV_29052026.pdf")

STATE = {  # names as printed in these tables -> indiaciv state id
    "Andhra Pradesh": "AP", "Arunachal Pradesh": "AR", "Assam": "AS", "Bihar": "BR", "Chhattisgarh": "CT", "Delhi": "DL",
    "Goa": "GA", "Gujarat": "GJ", "Haryana": "HR", "Himachal Pradesh": "HP", "Jharkhand": "JH", "Karnataka": "KA",
    "Kerala": "KL", "Madhya Pradesh": "MP", "Maharashtra": "MH", "Manipur": "MN", "Meghalaya": "ML", "Mizoram": "MZ",
    "Nagaland": "NL", "Odisha": "OR", "Punjab": "PB", "Rajasthan": "RJ", "Sikkim": "SK", "Tamil Nadu": "TN",
    "Telangana": "TG", "Tripura": "TR", "Uttarakhand": "UT", "Uttar Pradesh": "UP", "West Bengal": "WB",
    "Chhatisgarh": "CT", "Dadra and Nagar Haveli and Daman": "DH", "Andaman & Nicobar Islands": "AN",
    "Andaman & N. Island": "AN", "Andaman & Nicobar": "AN", "Andaman and Nicobar Islands": "AN", "Chandigarh": "CH",
    "Dadra & Nagar Haveli & Daman & Diu": "DH", "Dadra and Nagar Haveli and Daman and Diu": "DH", "DNH & DD": "DH",
    "Jammu & Kashmir": "JK", "Jammu and Kashmir": "JK", "Ladakh": "LA", "Lakshadweep": "LD", "Puducherry": "PY",
}


def fetch(url, name):
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, name)
    if not os.path.exists(p):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=180) as r:
            data = r.read()
        if not data.startswith(b"%PDF"):
            raise SystemExit(f"not a PDF: {url}")
        with open(p, "wb") as f:
            f.write(data)
    return p


def meta(url, p):
    b = open(p, "rb").read()
    return {"url": url, "retrieved": datetime.date.today().isoformat(), "sha256": hashlib.sha256(b).hexdigest(), "bytes": len(b)}


def cea():
    import pdfplumber
    vals, files = {}, []
    for fn in CEA_FILES:
        p = fetch(NPP + fn, fn)
        files.append(meta(NPP + fn, p))
        with pdfplumber.open(p) as pdf:
            lines = [l for pg in pdf.pages for l in (pg.extract_text() or "").split("\n")]
        for k, l in enumerate(lines):
            m = re.match(r"^Total of (.+)$", l.strip())
            if not m or m.group(1).strip() not in STATE:
                continue
            nums = re.findall(r"-?[\d.]+", lines[k - 1])  # the totals row is printed just above its label
            vals[STATE[m.group(1).strip()]] = round(float(nums[-1]))
    return {"table": "CEA installed capacity (location-wise, state-wise) as on 31/08/2026, Grand Total, MW",
            "files": files, "values": dict(sorted(vals.items()))}


def plfs():
    import pdfplumber
    p = fetch(PLFS_URL, "plfs_2025_annual_report.pdf")
    out = {}
    with pdfplumber.open(p) as pdf:
        for page in pdf.pages:
            t = page.extract_text() or ""
            if "age group: 15 years and above" not in t and "age group:15 years and above" not in t:
                continue
            key = ("ur" if "Table (18.0)" in t else "flfpr" if "Table (16.0)" in t else None)
            if not key:
                continue
            vals = {}
            for l in t.split("\n"):
                m = re.match(r"^([A-Za-z&. ]+?)\s+((?:[\d.]+\s+){2,8}[\d.]+)$", l.strip())
                if not m:
                    continue
                name, nums = m.group(1).strip(), [float(x) for x in m.group(2).split()]
                st = "IN" if name.lower() == "all india" else STATE.get(name)
                if st:
                    # last three columns are rural+urban male, female, person
                    vals[st] = nums[-1] if key == "ur" else nums[-2]
            out[key] = vals
    m = meta(PLFS_URL, p)
    return ({"table": "PLFS Annual Report 2025, Appendix A Table 18.0: unemployment rate, usual status (ps+ss), 15+, rural+urban persons",
             "files": [m], "values": dict(sorted(out["ur"].items()))},
            {"table": "PLFS Annual Report 2025, Appendix A Table 16.0: LFPR, usual status (ps+ss), 15+, rural+urban females",
             "files": [m], "values": dict(sorted(out["flfpr"].items()))})


# ---------------------------------------------------------------- NFHS-6 (2023-24) state fact sheets
NFHS6_URL = ("https://www.nfhsiips.in/nfhsuser/assets/National%20Family%20Health%20Survey%20(NFHS-6)%202023-2024"
             "%20Fact%20Sheets.pdf")
# indicator id in indicators.json -> label pattern on the fact sheet (NFHS-6 numbering differs from NFHS-5)
NFHS6_KEYS = {
    "tfr": r"total fertility rate \(children per woman\)",
    "women_bank_account_pct": r"women having a bank or savings account",
    "women_internet_use_pct": r"^\s*\d+\s*\.\s*women who have ever used the internet",
    "stunting_pct": r"children under 5 years who are stunted",
    "institutional_births_pct": r"^\s*\d+\s*\.\s*institutional births",
    "full_immunization_pct": r"fully vaccinated based on information from either",
}
_NUM = r"\(?\d+(?:\.\d+)?\)?|\*|na"
_NUMLINE = re.compile(rf"^(?:(?:{_NUM})\s+)+(?:{_NUM})$", re.I)
_TRAIL = re.compile(rf"((?:\s+(?:{_NUM})){{2,4}})\s*$", re.I)


def _nfhs6_value(lines, k):
    """NFHS-6 total for the indicator starting at lines[k]: the second-to-last of its numbers (the last is NFHS-5)."""
    m = _TRAIL.search(lines[k])
    nums = m.group(1).split() if m else None
    j = k + 1
    while nums is None and j < len(lines) and j <= k + 3:
        if _NUMLINE.match(lines[j].strip()):
            nums = lines[j].split()
        j += 1
    if not nums or len(nums) < 2:
        return None
    v = nums[-2]
    if v in ("*", "na", "NA") or v.startswith("("):  # suppressed or based on few cases
        return None
    return float(v)


def nfhs6():
    import pdfplumber
    p = fetch(NFHS6_URL, "nfhs6_india_state_factsheets.pdf")
    out = {}
    with pdfplumber.open(p) as pdf:
        for page in pdf.pages:
            t = page.extract_text() or ""
            m = re.match(r"^\s*(.+?)\s+-\s+K\s*e\s*y\s+Indicators", t)
            if not m:
                continue
            place = re.sub(r"\s+", "", m.group(1)).lower()
            st = "IN" if place == "india" else NFHS6_STATE.get(place)
            if not st:
                raise SystemExit(f"NFHS-6: unknown place {m.group(1)!r}")
            lines = t.split("\n")
            for k, l in enumerate(lines):
                for key, pat in NFHS6_KEYS.items():
                    if key not in out.get(st, {}) and re.search(pat, l, re.I):
                        v = _nfhs6_value(lines, k)
                        if v is not None:
                            out.setdefault(st, {})[key] = v
    m = meta(NFHS6_URL, p)
    return {key: {"table": f"NFHS-6 (2023-24) India and State/UT fact sheets (IIPS, May 2026), key indicator '{pat}', total column",
                  "files": [m], "values": dict(sorted((st, v[key]) for st, v in out.items() if key in v))}
            for key, pat in NFHS6_KEYS.items()}


NFHS6_STATE = {re.sub(r"\s+", "", k).lower(): v for k, v in STATE.items()}
NFHS6_STATE.update({"nctofdelhi": "DL", "andamanandnicobarislands": "AN",
                    "dadra&nagarhavelianddaman&diu": "DH", "jammuandkashmir": "JK"})


def main():
    ur, fl = plfs()
    res = {"cea_aug2026": cea(), "plfs2025_ur": ur, "plfs2025_flfpr": fl}
    res.update({"nfhs6_" + k: v for k, v in nfhs6().items()})
    for k, v in res.items():
        print(f"{k}: {len(v['values'])} values, e.g. {list(v['values'].items())[:3]}")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
        f.write("\n")


def verify_b():
    """Re-download every file recorded in official_2026b.json and compare size and SHA-256."""
    recs = json.load(open(os.path.join(ROOT, "data", "provenance", "official_2026b.json"), encoding="utf-8"))
    seen, bad = {}, 0
    for t in recs.values():
        for f in t["files"]:
            seen[f["url"]] = f
    d = os.path.join(CACHE, "b")
    os.makedirs(d, exist_ok=True)
    for url, f in seen.items():
        p = os.path.join(d, hashlib.sha256(url.encode()).hexdigest()[:16] + "_" + os.path.basename(url.split("?")[0]))
        if not os.path.exists(p):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=180) as r, open(p, "wb") as out:
                    out.write(r.read())
            except Exception as e:  # noqa: BLE001
                print(f"UNREACHABLE {url}: {e}")
                bad += 1
                continue
        m = meta(url, p)
        ok = m["sha256"] == f["sha256"] and m["bytes"] == f["bytes"]
        bad += not ok
        print(("OK        " if ok else "CHANGED   ") + url)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(verify_b() if "--verify-b" in sys.argv else main())
