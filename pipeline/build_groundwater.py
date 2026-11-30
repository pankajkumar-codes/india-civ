"""Stage of groundwater extraction by district and state (CGWB, Dynamic Ground Water Resources of India 2025).

Run:  python3 pipeline/build_groundwater.py [--refresh]

Input (pipeline/cache/layers/groundwater/, recorded in data/provenance/layers.json)
  - National Compilation on Dynamic Ground Water Resources of India, 2025 (Central Ground Water Board and the
    Department of Water Resources, Ministry of Jal Shakti, Nov 2025), PDF.
    Annexure I: state-wise table (bcm); Annexure II: district-wise table (ham). Both end with column 16,
    "Stage of Ground Water Extraction (%)" = annual extraction / annual extractable resource.
Method
  - Rows are read from the PDF text (pdfplumber): serial number, district name, then 14 numbers (columns 3-16).
  - District names are matched to data/districts.json per state (aliases below, then fuzzy). CGWB assesses only
    part of some hill states (e.g. valley districts of Himachal Pradesh and Uttarakhand), so other districts have
    no value. Districts formed after CGWB's district list show their parent's value in the app.
  - Category thresholds are CGWB's: up to 70% safe, 70-90% semi-critical, 90-100% critical, above 100%
    over-exploited (applied by CGWB to assessment units; shown here on district averages for orientation only).
Output: "groundwater" section of data/layers.json
"""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import layer_fetch as F  # noqa: E402
from layer_common import state_id, DistrictMatcher, DISTRICTS, upsert_source, log  # noqa: E402
from layers_file import put_section  # noqa: E402

URL = "https://www.jalshakti-dowr.gov.in/static/uploads/2025/11/711d8d476bbf498cd90f8038e7371227.pdf"
SRC = "Central Ground Water Board (Ministry of Jal Shakti), National Compilation on Dynamic Ground Water Resources of India, 2025"
ROW = re.compile(r"^(\d+)\s+(.*?[A-Za-z\)\.])\s+((?:-?[\d.]+\s+){13}-?[\d.]+)\s*$")
STATE_FIX = {"CHHATISGARH": "Chhattisgarh", "JAMMU & KASHMIR": "Jammu and Kashmir",
             "ANDAMAN & NICOBAR ISLANDS": "Andaman and Nicobar Islands",
             "DADRA AND NAGAR HAVELI AND DAMAN AND DIU": "Dadra and Nagar Haveli and Daman and Diu"}
ALIASES = {
    ("DL", "Central"): "Central Delhi", ("DL", "East"): "East Delhi", ("DL", "North"): "North Delhi",
    ("DL", "North East"): "North East Delhi", ("DL", "North West"): "North West Delhi", ("DL", "South"): "South Delhi",
    ("DL", "South East"): "South East Delhi", ("DL", "South West"): "South West Delhi", ("DL", "West"): "West Delhi",
    ("DL", "Nazul Land"): "",  # not a district
    ("AS", "KAMRUP (M)"): "Kamrup Metropolitan", ("AS", "KARIMGANJ"): "Sribhumi", ("AS", "SIBSAGAR"): "Sivasagar",
    ("AP", "Konaseema"): "Dr. B. R. Ambedkar Konaseema", ("BR", "Purnea"): "Purnia", ("CT", "Korea"): "Koriya",
    ("GA", "Goa North"): "North Goa", ("GJ", "Kachchh"): "Kutch", ("HR", "Gurgaon"): "Gurugram", ("HR", "Mewat"): "Nuh",
    ("HP", "Sirmour"): "Sirmaur", ("JH", "Koderma"): "Kodarma", ("KA", "Bengaluru (Rural)"): "Bengaluru North",
    ("MP", "Hoshangabad"): "Narmadapuram", ("MH", "Ahmednagar"): "Ahilyanagar", ("MH", "Aurangabad"): "Chhatrapati Sambhajinagar",
    ("MH", "Mumbai Sub"): "Mumbai Suburban", ("MH", "Osmanabad"): "Dharashiv", ("MZ", "Saiha"): "Siaha",
    ("OR", "Balasore"): "Baleshwar", ("OR", "Keonjhar"): "Kendujhar", ("OR", "Khurda"): "Khordha",
    ("PB", "Muktsar"): "Sri Muktsar Sahib", ("PB", "SAS Nagar"): "Sahibzada Ajit Singh Nagar",
    ("PB", "SBS Nagar"): "Shaheed Bhagat Singh Nagar", ("UP", "Budaun"): "Badaun", ("UP", "G.B.Nagar"): "Gautam Buddha Nagar",
    ("UP", "Maunath Bhanjan"): "Mau", ("WB", "Darjiling"): "Darjeeling", ("WB", "Haora"): "Howrah", ("WB", "Hugli"): "Hooghly",
    ("WB", "Koch Bihar"): "Cooch Behar", ("AN", "N & M Andaman"): "North and Middle Andaman",
    ("DL", "Shahdara"): "",  # pre-2025 Delhi district with no namesake among the 13 current ones
    ("PY", "Mahe"): "", ("PY", "Yanam"): "",  # sub-districts of Puducherry in LGD; the Puducherry row is kept as is
}


def st_of(name):
    return state_id(STATE_FIX.get(name.strip(), name.strip().title()))


def main():
    import pdfplumber
    p = F.get(URL, "groundwater/dgwr_2025.pdf", SRC + " (Nov 2025), PDF", "groundwater")
    d_rows, s_rows = [], {}
    with pdfplumber.open(p) as pdf:
        for page in pdf.pages:
            t = page.extract_text() or ""
            if "STATE-WISE GROUND WATER RESOURCES OF INDIA, 2025" in t:
                for line in t.split("\n"):
                    m = ROW.match(line)
                    if m:
                        st = st_of(m.group(2))
                        if st:
                            s_rows[st] = round(float(m.group(3).split()[-1]), 1)
            elif "DYNAMIC GROUND WATER RESOURCES OF INDIA, 2025" in t:
                lines = t.split("\n")
                k = next((i for i, l in enumerate(lines) if l.startswith("DYNAMIC GROUND WATER RESOURCES OF INDIA")), None)
                if k is None or k + 1 >= len(lines):
                    continue
                st = st_of(lines[k + 1])
                for line in lines[k + 2:]:
                    m = ROW.match(line)
                    if m and st:
                        d_rows.append((st, m.group(2).strip(), float(m.group(3).split()[-1])))
    M = DistrictMatcher(aliases=ALIASES, fuzzy=0.86)
    d, dup = {}, []
    for st, name, v in d_rows:
        did = M(st, name)
        if not did:
            continue
        if did in d:
            dup.append(f"{st}:{name}")
            continue
        d[did] = round(v, 1)
    M.report("groundwater")
    log(f"groundwater 2025: {len(d_rows)} CGWB district rows, {len(d)} matched of {len(DISTRICTS)} repo districts; "
        f"states {len(s_rows)}; duplicates skipped {dup}")
    put_section("groundwater", {"year": 2025, "unit": "%", "d": dict(sorted(d.items())), "s": dict(sorted(s_rows.items())),
                                "method": "Stage of extraction = annual groundwater extraction / annual extractable resource (CGWB, as in 2025)"})
    upsert_source([{"dataset": "Groundwater: stage of extraction (layers.json groundwater)", "source": SRC + ", Annexures I and II",
                    "vintage": "Assessment as in 2025 (published Nov 2025); districts as listed by CGWB",
                    "url": "https://cgwb.gov.in/cgwbpnm/publication-detail/1741", "license": "Government of India publication"}])


if __name__ == "__main__":
    main()
