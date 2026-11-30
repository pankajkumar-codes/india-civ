"""Crop production by district (DES Area-Production-Yield statistics), latest agricultural year available.

Run:  python3 pipeline/build_crops.py [--refresh]

Input (pipeline/cache/layers/crops/, recorded in data/provenance/layers.json)
  DES (Ministry of Agriculture & Farmers Welfare) "Crops APY report", district level, every crop and season, as
  downloaded from data.desagri.gov.in and compiled into CSV by Bharatnomy-in/BN-DATA on GitHub
  (AGR_crop-area-production-yield_2010-11-to-2022-23_STATES_MOAFW_DIST.csv, downloaded by them 12 Nov 2026).

Method
  - Year: 2022-23 (the latest year in the file). Seasons are summed (Kharif + Rabi + Autumn + Winter + Summer +
    Whole Year); the file has no duplicate district-crop-season rows.
  - Foodgrains = cereals (rice, wheat, maize, jowar, bajra, ragi, small millets, barley, other cereals) + pulses
    (all pulse crops in the file), computed here because DES totals rows are absent for 2022-23. Tonnes.
  - DES district names are matched to the repo's districts. Districts formed after 2022-23 have no value (their
    production is inside the parent district's figure). Values are DES district figures as printed; their sum
    need not equal DES's national final estimates.
Output: "crops" section of data/layers.json: d[id] = [foodgrain t, rice t, wheat t, pulses t] (rounded to 10 t)
"""
import csv, os, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import layer_fetch as F  # noqa: E402
from layer_common import state_id, DistrictMatcher, DISTRICTS, upsert_source, log  # noqa: E402
from layers_file import put_section  # noqa: E402

FN = "AGR_crop-area-production-yield_2010-11-to-2022-23_STATES_MOAFW_DIST"
URL = "https://raw." + f"githubusercontent.com/Bharatnomy-in/BN-DATA/main/{FN}/{FN}.csv"
YEAR = "2022-23"
CEREALS = {"Rice", "Wheat", "Maize", "Jowar", "Bajra", "Ragi", "Small millets", "Barley", "Other Cereals"}
PULSES = {"Arhar/Tur", "Gram", "Moong(Green Gram)", "Urad", "Masoor", "Horse-gram", "Moth", "Khesari", "Other Kharif pulses",
          "Other Rabi pulses", "Other Summer Pulses", "Peas & beans (Pulses)", "Cowpea(Lobia)", "Rajmash Kholar", "Ricebean (nagadal)"}
ALIASES = {
    ("PY", "Yanam"): "Puducherry", ("PY", "Mahe"): "Puducherry",  # LGD: sub-districts of Puducherry district
    ("AP", "Y.S.R."): "YSR Kadapa", ("AP", "Ysr Kadapa"): "YSR Kadapa", ("AP", "Anantapur"): "Anantapuramu", ("AP", "Spsr Nellore"): "Sri Potti Sriramulu Nellore",
    ("AP", "Alluri Sitharama Raju"): "Alluri Sitharama Raju", ("AP", "Dr. B.R. Ambedkar Konaseema"): "Dr. B.R. Ambedkar Konaseema",
    ("TG", "Rangareddi"): "Ranga Reddy", ("TG", "Mahbubnagar"): "Mahabubnagar", ("TG", "Warangal Urban"): "Hanumakonda",
    ("TG", "Warangal Rural"): "Warangal", ("TG", "Komaram Bheem Asifabad"): "Kumuram Bheem Asifabad", ("TG", "Jangoan"): "Jangaon",
    ("TG", "Medchal Malkajgiri"): "Medchal-Malkajgiri", ("TG", "Jayashankar Bhupalapally"): "Jayashankar Bhupalapally",
    ("KA", "Bangalore Rural"): "Bengaluru North", ("KA", "Bengaluru Rural"): "Bengaluru North", ("KA", "Ramanagara"): "Bengaluru South",
    ("KA", "Bengaluru Urban"): "Bengaluru Urban", ("KA", "Bangalore Urban"): "Bengaluru Urban",
    ("MH", "Aurangabad"): "Chhatrapati Sambhajinagar", ("MH", "Osmanabad"): "Dharashiv", ("MH", "Ahmednagar"): "Ahilyanagar", ("MH", "Ahmadnagar"): "Ahilyanagar",
    ("MP", "Hoshangabad"): "Narmadapuram", ("UP", "Allahabad"): "Prayagraj", ("UP", "Faizabad"): "Ayodhya", ("UP", "Kheri"): "Lakhimpur Kheri",
    ("UP", "Sant Ravidas Nagar"): "Sant Ravidas Nagar", ("HR", "Gurgaon"): "Gurugram", ("HR", "Mewat"): "Nuh",
    ("PB", "Nawanshahr"): "Shaheed Bhagat Singh Nagar", ("PB", "S.A.S Nagar"): "Sahibzada Ajit Singh Nagar", ("PB", "Muktsar"): "Sri Muktsar Sahib",
    ("PB", "Ferozepur"): "Firozpur", ("WB", "Dinajpur Uttar"): "Uttar Dinajpur", ("WB", "Dinajpur Dakshin"): "Dakshin Dinajpur",
    ("WB", "Medinipur West"): "Paschim Medinipur", ("WB", "Medinipur East"): "Purba Medinipur", ("WB", "24 Paraganas North"): "North 24 Parganas",
    ("WB", "24 Paraganas South"): "South 24 Parganas", ("WB", "Coochbehar"): "Cooch Behar", ("WB", "Hooghly"): "Hooghly",
    ("OR", "Sonepur"): "Subarnapur", ("OR", "Balasore"): "Baleshwar", ("OR", "Khurda"): "Khordha", ("OR", "Keonjhar"): "Kendujhar",
    ("OR", "Nawarangpur"): "Nabarangapur", ("OR", "Jagatsinghapur"): "Jagatsinghapur", ("JH", "Koderma"): "Kodarma",
    ("JH", "Saraikela Kharsawan"): "Seraikela-Kharsawan", ("JH", "East Singhbum"): "East Singhbhum",
    ("GJ", "Kachchh"): "Kutch", ("GJ", "Mehsana"): "Mahesana", ("GJ", "Ahmadabad"): "Ahmedabad", ("GJ", "Dohad"): "Dahod",
    ("UT", "Hardwar"): "Haridwar", ("UT", "Garhwal"): "Pauri Garhwal", ("UT", "Tehri Garhwal"): "Tehri Garhwal",
    ("HP", "Lahul And Spiti"): "Lahaul and Spiti", ("HP", "Lahul & Spiti"): "Lahaul and Spiti",
    ("JK", "Badgam"): "Budgam", ("JK", "Baramula"): "Baramulla", ("JK", "Punch"): "Poonch", ("JK", "Shupiyan"): "Shopian",
    ("SK", "East District"): "Gangtok", ("SK", "West District"): "Gyalshing", ("SK", "South District"): "Namchi", ("SK", "North District"): "Mangan",
    ("SK", "Gangtok"): "Gangtok", ("SK", "Gyalshing"): "Gyalshing", ("SK", "Namchi"): "Namchi", ("SK", "Mangan"): "Mangan",
    ("MZ", "Saiha"): "Siaha", ("ML", "Jaintia Hills"): "West Jaintia Hills", ("AS", "Karimganj"): "Sribhumi",
    ("TN", "Kanchipuram"): "Kanchipuram", ("TN", "Tuticorin"): "Thoothukudi", ("TN", "Thoothukkudi"): "Thoothukudi",
    ("TN", "The Nilgiris"): "The Nilgiris", ("TN", "Villupuram"): "Viluppuram", ("TN", "Kanniyakumari"): "Kanniyakumari",
    ("TN", "Sivaganga"): "Sivagangai", ("AN", "Nicobars"): "Nicobar", ("AN", "North And Middle Andaman"): "North and Middle Andaman",
    ("LA", "Leh Ladakh"): "Leh", ("AP", "Konaseema"): "Dr. B. R. Ambedkar Konaseema", ("AS", "Kamrup Metro"): "Kamrup Metropolitan",
    ("BR", "Purbi Champaran"): "East Champaran", ("CT", "Korea"): "Koriya", ("JK", "Rajauri"): "Rajouri", ("NL", "Nuiland"): "Niuland",
    ("PY", "Pondicherry"): "Puducherry", ("SK", "Geyzing"): "Gyalshing", ("TG", "Bhadradri"): "Bhadradri Kothagudem",
    ("TG", "Jayashankar"): "Jayashankar Bhupalapally", ("TG", "Jogulamba"): "Jogulamba Gadwal", ("TG", "Medchal"): "Medchal-Malkajgiri",
    ("TG", "Rajanna"): "Rajanna Sircilla", ("TG", "Yadadri"): "Yadadri Bhuvanagiri",
}


def main():
    p = F.get(URL, f"crops/{FN}.csv", "DES (MoA&FW) Crops APY report, district level, all crops and seasons 2010-11 to 2022-23, compiled by Bharatnomy-in/BN-DATA", "crops")
    acc = defaultdict(lambda: [0.0, 0.0, 0.0, 0.0])
    M = DistrictMatcher(aliases=ALIASES, census2011=True, fuzzy=0.86)
    seen = set()
    with open(p, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["year"] != YEAR or r["production_unit"] != "Tonnes" or not r["production"]:
                continue
            crop = r["crop"]
            if crop not in CEREALS and crop not in PULSES:
                continue
            st = state_id(r["state_ut"])
            key = (st, r["district"])
            if key not in seen:
                seen.add(key)
            did = M(st, r["district"].strip().title())
            if not did:
                continue
            v = float(r["production"])
            a = acc[(did, key)]
            a[0] += v
            if crop == "Rice": a[1] += v
            if crop == "Wheat": a[2] += v
            if crop in PULSES: a[3] += v
    M.report("crops")
    d, dup = {}, []
    for (did, key), a in acc.items():
        if did in d:
            dup.append(f"{key[0]}:{key[1]}->{did}")
            d[did] = [x + y for x, y in zip(d[did], a)]
        else:
            d[did] = a
    d = {k: [int(round(x, -1)) for x in v] for k, v in sorted(d.items())}
    mt, n_src = M.rate()
    log(f"crops {YEAR}: DES districts {n_src}, matched {mt} ({100 * mt / n_src:.1f}%) to {len(d)} repo districts of {len(DISTRICTS)}; "
        f"merged into one repo district: {dup}; totals foodgrain {sum(v[0] for v in d.values()) / 1e6:.1f} Mt, rice {sum(v[1] for v in d.values()) / 1e6:.1f} Mt, wheat {sum(v[2] for v in d.values()) / 1e6:.1f} Mt")
    put_section("crops", {"year": YEAR, "unit": "tonnes", "fields": ["foodgrain", "rice", "wheat", "pulses"], "d": d,
                          "note": "Foodgrains = cereals + pulses, all seasons. District figures as printed by DES; districts formed after 2022-23 are inside their parent's figure."})
    upsert_source([{"dataset": "Crop production by district (layers.json crops)", "source": "Directorate of Economics & Statistics, MoA&FW: Crops APY report (data.desagri.gov.in), district level; CSV compiled by Bharatnomy-in/BN-DATA (GitHub)",
                    "vintage": f"Agricultural year {YEAR} (July-June); foodgrains computed as cereals + pulses over all seasons", "url": "https://data.desagri.gov.in/website/crops-apy-report-web",
                    "license": "Government of India open data (GODL-India)"}])


if __name__ == "__main__":
    main()
