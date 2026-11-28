"""Download the raw inputs for data/districts.json into pipeline/cache/districts/src/ (idempotent).

All are machine-readable public datasets mirrored on GitHub:
  - Census 2011 Primary Census Abstract, district Total/Rural/Urban rows, one CSV per state
    (pigshell/india-census-2011, scraped from censusindia.gov.in PCA tables)
  - Census 2011 district religion counts (widely mirrored "india-districts-census-2011.csv", 25-column cut)
  - NFHS-5 (2019-21) district factsheet indicators (jvargh7/nfhs5_factsheets, parsed from IIPS/MoHFW PDFs)
  - District change history 1951-2024 (yashveeeeeeer/india-geodata, from FLAME University India State Stories)
  - District headquarters points (datta07/INDIAN-SHAPEFILES, ~2019)
"""
import os, sys, urllib.parse, urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "pipeline", "cache", "districts", "src")
GH = "https://raw.githubusercontent.com/"

FILES = {
    "census2011_religion_25col.csv":
        GH + "Udhay2898/HandsOnPractice_Pandas/main/Data%20Sets/india-districts-census-2011.csv",
    "nfhs5_districts.csv": GH + "jvargh7/nfhs5_factsheets/main/data%20for%20analysis/districts.csv",
}
for f in ["District_Timeseries_1951-2024.csv", "District_splits_and_carveouts_1951_to_2024.csv",
          "New_districts_created_1951_to_2024.csv", "District_name_changes_1951_to_2021.csv"]:
    FILES[f] = GH + "yashveeeeeeer/india-geodata/main/data/census/historical/" + f
for i in range(1, 36):
    FILES[f"pca/{i:02d}.csv"] = GH + f"pigshell/india-census-2011/master/pca/{i:02d}.csv"

# datta07/INDIAN-SHAPEFILES: STATES/<folder>/<prefix> District Hq.geojson (+ "Sub District Hq")
HQ_FOLDERS = {
    "ANDAMAN & NICOBAR": "ANDAMAN & NICOBAR", "ANDHRA PRADESH": "ANDHRA PRADESH",
    "ARUNACHAL PRADESH": "ARUNACHAL PRADESH", "ASSAM": "ASSAM", "BIHAR": "BIHAR", "CHANDIGARH": "CHANDIGARH",
    "CHHATTISGARH": "CHHATTISGARH", "DADRA & NAGAR HAVELI": "DADRA & NAGAR HAVE", "DAMAN & DIU": "DAMAN & DIU",
    "DELHI": "DELHI", "GOA": "GOA", "GUJARAT": "GUJARAT", "HARYANA": "HARYANA",
    "HIMACHAL PRADESH": "HIMACHAL PRADESH", "JAMMU & KASHMIR": "JAMMU & KASHMIR", "JHARKHAND": "JHARKHAND",
    "KARNATAKA": "KARNATAKA", "KERALA": "KERALA", "LAKSHADWEEP": "LAKSHADWEEP",
    "MADHYA PRADESH": "MADHYA PRADESH", "MAHARASHTRA": "MAHARASHTRA", "MANIPUR": "MANIPUR",
    "MEGHALAYA": "MEGHALAYA", "MIZORAM": "MIZORAM", "NAGALAND": "NAGALAND", "ORISSA": "ORISSA",
    "PUDUCHERRY": "PONDICHERRY", "PUNJAB": "PUNJAB", "RAJASTHAN": "RAJASTHAN", "TAMIL NADU": "TAMIL NADU",
    "TELANGANA": "TELANGANA", "TRIPURA": "TRIPURA", "UTTAR PRADESH": "UTTAR PRADESH",
    "UTTARAKHAND": "UTTARANCHAL", "WEST BENGAL": "WEST BENGAL",
}
ALT = {}  # local name -> alternative upstream URL (file prefix differs between district and sub-district files)
for folder, prefix in HQ_FOLDERS.items():
    for kind in ["District Hq", "Sub District Hq"]:
        path = f"STATES/{folder}/{prefix} {kind}.geojson"
        local = "hq/" + f"{prefix} {kind}".replace(" ", "_").replace("&", "_") + ".geojson"
        FILES[local] = GH + "datta07/INDIAN-SHAPEFILES/master/" + urllib.parse.quote(path)
        if prefix != folder:
            ALT[local] = GH + "datta07/INDIAN-SHAPEFILES/master/" + urllib.parse.quote(f"STATES/{folder}/{folder} {kind}.geojson")


def main():
    missing = []
    for local, url in FILES.items():
        p = os.path.join(SRC, local)
        if os.path.exists(p) and os.path.getsize(p) > 0:
            continue
        os.makedirs(os.path.dirname(p), exist_ok=True)
        for u in [url] + ([ALT[local]] if local in ALT else []):
            try:
                data = urllib.request.urlopen(u, timeout=60).read()
                with open(p, "wb") as f:
                    f.write(data)
                break
            except Exception:  # Odisha has no sub-district HQ file upstream
                continue
        else:
            missing.append(local)
    if missing:
        print("not available upstream:", ", ".join(missing), file=sys.stderr)
    return SRC


if __name__ == "__main__":
    main()
