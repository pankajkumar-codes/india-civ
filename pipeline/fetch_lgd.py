"""Snapshot the Local Government Directory (LGD) district list into data/provenance/lgd_districts.json.

LGD (lgdirectory.gov.in, Ministry of Panchayati Raj) is the official register of India's districts. Its public web
service returns each state's districts as JSON without the CAPTCHA the citizen pages use:
    POST https://lgdirectory.gov.in/webservices/lgdws/stateList
    POST https://lgdirectory.gov.in/webservices/lgdws/districtList?stateCode=<LGD state code>

data/validate_districts.py checks data/districts.json against this snapshot (count per state).
Run: python3 pipeline/fetch_lgd.py
"""
import datetime, json, os, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "data", "provenance", "lgd_districts.json")
BASE = "https://lgdirectory.gov.in/webservices/lgdws/"

# LGD state name -> indiaciv state id
LGD_STATE = {
    "Andaman And Nicobar Islands": "AN", "Andhra Pradesh": "AP", "Arunachal Pradesh": "AR", "Assam": "AS",
    "Bihar": "BR", "Chandigarh": "CH", "Chhattisgarh": "CT", "The Dadra And Nagar Haveli And Daman And Diu": "DH",
    "Delhi": "DL", "Goa": "GA", "Gujarat": "GJ", "Haryana": "HR", "Himachal Pradesh": "HP",
    "Jammu And Kashmir": "JK", "Jharkhand": "JH", "Karnataka": "KA", "Kerala": "KL", "Ladakh": "LA",
    "Lakshadweep": "LD", "Madhya Pradesh": "MP", "Maharashtra": "MH", "Manipur": "MN", "Meghalaya": "ML",
    "Mizoram": "MZ", "Nagaland": "NL", "Odisha": "OR", "Puducherry": "PY", "Punjab": "PB", "Rajasthan": "RJ",
    "Sikkim": "SK", "Tamil Nadu": "TN", "Telangana": "TG", "Tripura": "TR", "Uttar Pradesh": "UP",
    "Uttarakhand": "UT", "West Bengal": "WB",
}


def post(path):
    req = urllib.request.Request(BASE + path, data=b"", method="POST", headers={"User-Agent": "indiaciv-data/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def main():
    rows = []
    for s in post("stateList"):
        st = LGD_STATE[s["stateNameEnglish"].strip()]
        for d in post(f"districtList?stateCode={s['stateCode']}"):
            rows.append({"state": st, "name": d["districtNameEnglish"].strip(), "lgdCode": d["districtCode"],
                         "census2011Code": d.get("census2011Code")})
    rows.sort(key=lambda r: (r["state"], r["name"]))
    out = {"source": "Local Government Directory, Ministry of Panchayati Raj (lgdirectory.gov.in), lgdws web service",
           "read": datetime.date.today().isoformat(), "total": len(rows), "districts": rows}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"wrote {OUT}: {len(rows)} districts")


if __name__ == "__main__":
    main()
