"""Build data/districts.json (DistrictInfo[], src/core/types.ts) and data/sources.json.

Run (after pipeline/build_districts.py has produced pipeline/cache/districts/district_geo.json):
    python3 data/gen/build_districts_data.py

Joins, for every current district (pipeline/district_names.py):
  - HQ town + coordinates: datta07/INDIAN-SHAPEFILES district / sub-district HQ points (2011-19 vintage),
    falling back to data/cities.json, a small manual table, or the polygon's interior point.
  - Census 2011 (PCA district Total/Urban rows + religion counts), joined by state + normalised name with the
    alias table in districts_aliases.py. Districts created after March 2011 get formed/parent instead.
  - NFHS-5 (2019-21) district factsheet indicators (17 curated keys).
  - Curated notes, crops and industries (districts_notes.py, original wording).
"""
import csv, glob, json, math, os, re, sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
sys.path.insert(0, HERE)
from district_names import master_from_features, EXTRA, district_id  # noqa: E402
from districts_aliases import CENSUS_ALIAS, CENSUS_MERGE  # noqa: E402
from districts_new import NEW, ROOT_2011, DATA_NOTES  # noqa: E402
import districts_fetch  # noqa: E402

SRC = districts_fetch.main()
DCACHE = os.path.join(ROOT, "pipeline", "cache", "districts")
OUT = os.path.join(ROOT, "data", "districts.json")


def norm(s):
    s = s.replace("ü", "u").replace("Ü", "U")
    return re.sub(r"[^a-z0-9]", "", s.lower())


# ------------------------------------------------------------------ master list
feats = json.load(open(glob.glob(os.path.join(DCACHE, "vardhan-maps-*-districts-high.geojson"))[0]))["features"]
ROWS = master_from_features(feats)
GEO = json.load(open(os.path.join(DCACHE, "district_geo.json")))
BY_NAME = {(st, norm(n)): did for did, n, st, _ in ROWS}
NAME = {did: n for did, n, _, _ in ROWS}
STATE = {did: st for did, _, st, _ in ROWS}

# ------------------------------------------------------------------ Census 2011
SC = {1: 'JK', 2: 'HP', 3: 'PB', 4: 'CH', 5: 'UT', 6: 'HR', 7: 'DL', 8: 'RJ', 9: 'UP', 10: 'BR', 11: 'SK', 12: 'AR',
      13: 'NL', 14: 'MN', 15: 'MZ', 16: 'TR', 17: 'ML', 18: 'AS', 19: 'WB', 20: 'JH', 21: 'OR', 22: 'CT', 23: 'MP',
      24: 'GJ', 25: 'DH', 26: 'DH', 27: 'MH', 28: 'AP', 29: 'KA', 30: 'GA', 31: 'LD', 32: 'KL', 33: 'TN', 34: 'PY',
      35: 'AN'}
TG_2011 = {'Adilabad', 'Nizamabad', 'Karimnagar', 'Medak', 'Hyderabad', 'Rangareddy', 'Mahbubnagar', 'Nalgonda',
           'Warangal', 'Khammam'}


def current_state(code, name):
    st = SC[code]
    if st == 'JK' and name in ('Leh(Ladakh)', 'Kargil'):
        return 'LA'
    if st == 'AP' and name in TG_2011:
        return 'TG'
    return st


# PCA column order (pigshell/india-census-2011 pca-colnames.csv); the per-state files have no header row
PCA_COLS = ["State", "District", "Level", "Name", "TRU", "TRU1", "No_HH", "TOT_P", "TOT_M", "TOT_F", "P_06", "M_06",
            "F_06", "P_SC", "M_SC", "F_SC", "P_ST", "M_ST", "F_ST", "P_LIT", "M_LIT", "F_LIT", "P_ILL", "M_ILL",
            "F_ILL", "TOT_WORK_P"]


MERGED_NAMES = {n for _, n in CENSUS_MERGE}  # listed after the district they are folded into
REL_KEYS = [("Hindu", "Hindus"), ("Muslim", "Muslims"), ("Christian", "Christians"), ("Sikh", "Sikhs"),
            ("Buddhist", "Buddhists"), ("Jain", "Jains")]


def census():
    rel = {}
    with open(os.path.join(SRC, "census2011_religion_25col.csv"), encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            rel[int(r["District_code"])] = r
    out, unmatched, acc, names = {}, [], {}, {}
    for fn in sorted(glob.glob(os.path.join(SRC, "pca", "*.csv"))):
        rows = defaultdict(dict)
        with open(fn) as f:
            rd = csv.reader(f)
            for r in rd:
                if len(r) < 10 or r[2] != "DISTRICT":
                    continue
                rows[(r[0], r[1], r[3])][r[4]] = dict(zip(PCA_COLS, r))
        for (sc, dc, name), d in rows.items():
            t, u = d["Total"], d.get("Urban")
            st = current_state(int(sc), name)
            cur = CENSUS_MERGE.get((st, name)) or CENSUS_ALIAS.get((st, name), name)
            did = BY_NAME.get((st, norm(cur)))
            if not did:
                unmatched.append((st, name)); continue
            raw = {k: int(t[k]) for k in ("TOT_P", "TOT_M", "TOT_F", "P_06", "M_06", "F_06", "P_LIT", "P_SC", "P_ST",
                                          "No_HH", "TOT_WORK_P")}
            raw["URB_P"] = int(u["TOT_P"]) if u else 0
            raw["AREA"] = float(t["TRU1"])
            rr = rel.get(int(dc))
            raw["rel"] = {k: int(rr[v]) for k, v in REL_KEYS} if rr and int(rr["Population"]) == raw["TOT_P"] else None
            if did in acc:  # a 2011 district folded into a current one (CENSUS_MERGE): add the counts
                assert (st, name) in CENSUS_MERGE or (st, acc[did][1]) in CENSUS_MERGE, (did, name)
                a = acc[did][0]
                for k, v in raw.items():
                    if k == "rel":
                        a["rel"] = {r: a["rel"][r] + v[r] for r in v} if a["rel"] and v else None
                    else:
                        a[k] += v
                names[did].append(name)
            else:
                acc[did] = (raw, name); names[did] = [name]
        for did, (a, _) in acc.items():
            P, M, F = a["TOT_P"], a["TOT_M"], a["TOT_F"]
            area = a["AREA"]
            c = {"population": P, "male": M, "female": F,
                 "literacy": round(100 * a["P_LIT"] / (P - a["P_06"]), 1),
                 "sexRatio": round(1000 * F / M), "childSexRatio": round(1000 * a["F_06"] / a["M_06"]),
                 "urbanPct": round(100 * a["URB_P"] / P, 1),
                 "density": round(P / area) if area else None,
                 "scPct": round(100 * a["P_SC"] / P, 1), "stPct": round(100 * a["P_ST"] / P, 1),
                 "households": a["No_HH"], "workersPct": round(100 * a["TOT_WORK_P"] / P, 1)}
            if a["rel"]:
                rp = {k: 100 * a["rel"][k] / P for k, _ in REL_KEYS}
                rp["Other/not stated"] = max(0.0, 100 - sum(rp.values()))
                c["religion"] = {k: round(v, 2) for k, v in rp.items()}
            if c["density"] is None:
                del c["density"]
            out[did] = (c, area, " + ".join(sorted(names[did], key=lambda n: (n in MERGED_NAMES, n))))
    return out, unmatched


# ------------------------------------------------------------------ NFHS-5
NFHS_KEYS = {  # factsheet indicator number -> key
    3: "sex_ratio_total", 4: "sex_ratio_at_birth", 7: "electricity_pct", 8: "improved_water_pct",
    9: "improved_sanitation_pct", 10: "clean_cooking_fuel_pct", 12: "health_insurance_pct",
    14: "women_literate_pct", 15: "women_10yr_schooling_pct", 16: "child_marriage_women_20_24_pct",
    42: "institutional_births_pct", 49: "full_immunization_12_23m_pct", 73: "stunted_u5_pct",
    74: "wasted_u5_pct", 76: "underweight_u5_pct", 81: "anaemia_children_6_59m_pct", 84: "anaemia_women_15_49_pct",
}
NFHS_STATE = {'Andaman Nicobar Islands': 'AN', 'Andhra Pradesh': 'AP', 'Arunachal Pradesh': 'AR', 'Assam': 'AS',
              'Bihar': 'BR', 'Chhattisgarh': 'CT', 'Dadra Nagar Haveli Daman Diu': 'DH', 'Goa': 'GA',
              'Gujarat': 'GJ', 'Haryana': 'HR', 'Himachal Pradesh': 'HP', 'Jammu Kashmir': 'JK', 'Jharkhand': 'JH',
              'Karnataka': 'KA', 'Kerala': 'KL', 'Ladakh': 'LA', 'Madhya Pradesh': 'MP', 'Maharashtra': 'MH',
              'Manipur': 'MN', 'Meghalaya': 'ML', 'Mizoram': 'MZ', 'NCT Delhi': 'DL', 'Nagaland': 'NL',
              'Odisha': 'OR', 'Puducherry': 'PY', 'Punjab': 'PB', 'Rajasthan': 'RJ', 'Sikkim': 'SK',
              'Tamil Nadu': 'TN', 'Telangana': 'TG', 'Tripura': 'TR', 'Uttar Pradesh': 'UP', 'Uttarakhand': 'UT',
              'West Bengal': 'WB', 'Chandigarh': 'CH', 'Lakshadweep': 'LD'}
NFHS_ALIAS = {  # (state, NFHS district name) -> current name
    ("AP", "Y.S.R."): "YSR Kadapa", ("AP", "Ysr"): "YSR Kadapa", ("AP", "Anantapur"): "Anantapuramu",
    ("AP", "Sri Potti Sriramulu Nellore"): "Sri Potti Sriramulu Nellore",
    ("TG", "Warangal Urban"): "Hanumakonda", ("TG", "Warangal Rural"): "Warangal",
    ("TG", "Jayashankar Bhupalpally"): "Jayashankar Bhupalapally", ("TG", "Jagitial"): "Jagtial",
    ("TG", "Komaram Bheem Asifabad"): "Kumuram Bheem Asifabad", ("TG", "Kumram Bheem Asifabad"): "Kumuram Bheem Asifabad",
    ("TG", "Mahbubnagar"): "Mahabubnagar", ("TG", "Rangareddy"): "Ranga Reddy", ("TG", "Jangoan"): "Jangaon",
    ("TG", "Medchal Malkajgiri"): "Medchal-Malkajgiri", ("TG", "Yadadri Bhuvanagiri"): "Yadadri Bhuvanagiri",
    ("SK", "East District"): "Gangtok", ("SK", "West District"): "Gyalshing", ("SK", "South District"): "Namchi",
    ("SK", "North District"): "Mangan", ("SK", "East"): "Gangtok", ("SK", "West"): "Gyalshing",
    ("SK", "South"): "Namchi", ("SK", "North"): "Mangan",
    ("KA", "Bangalore Rural"): "Bengaluru North", ("KA", "Bengaluru Rural"): "Bengaluru North",
    ("KA", "Ramanagara"): "Bengaluru South", ("KA", "Bangalore"): "Bengaluru Urban",
    ("KA", "Bengaluru"): "Bengaluru Urban", ("KA", "Bbmp"): "Bengaluru Urban",
    ("MH", "Aurangabad"): "Chhatrapati Sambhajinagar", ("MH", "Osmanabad"): "Dharashiv",
    ("MH", "Ahmadnagar"): "Ahilyanagar", ("MH", "Ahmednagar"): "Ahilyanagar", ("MH", "Mumbai"): "Mumbai City",
    ("MH", "Bid"): "Beed", ("MH", "Raigarh"): "Raigad", ("MH", "Buldana"): "Buldhana",
    ("MP", "Hoshangabad"): "Narmadapuram", ("MP", "East Nimar"): "Khandwa", ("MP", "West Nimar"): "Khargone",
    ("MP", "Narsimhapur"): "Narsinghpur",
    ("UP", "Allahabad"): "Prayagraj", ("UP", "Faizabad"): "Ayodhya", ("UP", "Kheri"): "Lakhimpur Kheri",
    ("UP", "Budaun"): "Badaun", ("UP", "Shrawasti"): "Shravasti", ("UP", "Mahrajganj"): "Maharajganj",
    ("UP", "Sant Ravidas Nagar (Bhadohi)"): "Sant Ravidas Nagar", ("UP", "Bhadohi"): "Sant Ravidas Nagar",
    ("UP", "Kanshiram Nagar"): "Kasganj", ("UP", "Mahamaya Nagar"): "Hathras", ("UP", "Jyotiba Phule Nagar"): "Amroha",
    ("HR", "Gurgaon"): "Gurugram", ("HR", "Mewat"): "Nuh",
    ("GJ", "Kachchh"): "Kutch", ("GJ", "Ahmadabad"): "Ahmedabad", ("GJ", "Dohad"): "Dahod", ("GJ", "The Dangs"): "Dangs",
    ("GJ", "Panch Mahals"): "Panchmahals", ("GJ", "Devbhumi Dwarka"): "Devbhumi Dwarka", ("GJ", "Chhota Udepur"): "Chhota Udaipur",
    ("GJ", "Sabar Kantha"): "Sabarkantha", ("GJ", "Banas Kantha"): "Banaskantha", ("GJ", "Arvalli"): "Aravalli",
    ("WB", "Darjiling"): "Darjeeling", ("WB", "Koch Bihar"): "Cooch Behar", ("WB", "Maldah"): "Malda",
    ("WB", "Hugli"): "Hooghly", ("WB", "Puruliya"): "Purulia", ("WB", "Haora"): "Howrah",
    ("WB", "North Twenty Four Parganas"): "North 24 Parganas", ("WB", "South Twenty Four Parganas"): "South 24 Parganas",
    ("WB", "Paschim Barddhaman"): "Paschim Bardhaman", ("WB", "Purba Barddhaman"): "Purba Bardhaman",
    ("WB", "Kolkata"): "Kolkata",
    ("JH", "Purbi Singhbhum"): "East Singhbhum", ("JH", "Pashchimi Singhbhum"): "West Singhbhum",
    ("JH", "Saraikela-Kharsawan"): "Seraikela-Kharsawan", ("JH", "Saraikela Kharsawan"): "Seraikela-Kharsawan",
    ("OR", "Jajapur"): "Jajpur", ("OR", "Anugul"): "Angul", ("OR", "Baudh"): "Boudh",
    ("CT", "Kabeerdham"): "Kabirdham", ("CT", "Dakshin Bastar Dantewada"): "Dantewada", ("CT", "Gariyaband"): "Gariaband",
    ("CT", "Uttar Bastar Kanker"): "Uttar Bastar Kanker", ("CT", "Kanker"): "Uttar Bastar Kanker",
    ("CT", "Bijapur"): "Bijapur", ("CT", "Baloda Bazar"): "Baloda Bazar",
    ("BR", "Pashchim Champaran"): "West Champaran", ("BR", "Purba Champaran"): "East Champaran",
    ("BR", "Kaimur (Bhabua)"): "Kaimur",
    ("RJ", "Ganganagar"): "Sri Ganganagar", ("RJ", "Jhunjhunun"): "Jhunjhunu", ("RJ", "Jalor"): "Jalore",
    ("RJ", "Chittaurgarh"): "Chittorgarh",
    ("PB", "Shahid Bhagat Singh Nagar"): "Shaheed Bhagat Singh Nagar", ("PB", "Muktsar"): "Sri Muktsar Sahib",
    ("PB", "Sahibzada Ajit Singh Nagar"): "Sahibzada Ajit Singh Nagar",
    ("UT", "Garhwal"): "Pauri Garhwal", ("UT", "Hardwar"): "Haridwar",
    ("HP", "Lahul & Spiti"): "Lahaul and Spiti", ("HP", "Lahul And Spiti"): "Lahaul and Spiti",
    ("JK", "Badgam"): "Budgam", ("JK", "Punch"): "Poonch", ("JK", "Baramula"): "Baramulla", ("JK", "Shupiyan"): "Shopian",
    ("LA", "Leh(Ladakh)"): "Leh", ("LA", "Leh"): "Leh",
    ("DL", "North West"): "North West Delhi", ("DL", "North"): "North Delhi", ("DL", "North East"): "North East Delhi",
    ("DL", "East"): "East Delhi", ("DL", "Central"): "Central Delhi", ("DL", "West"): "West Delhi",
    ("DL", "South West"): "South West Delhi", ("DL", "South"): "South Delhi", ("DL", "South East"): "South East Delhi",
    ("DL", "New Delhi"): "New Delhi",
    ("DH", "Dadra & Nagar Haveli"): "Dadra and Nagar Haveli", ("DH", "Dadra And Nagar Haveli"): "Dadra and Nagar Haveli",
    ("AN", "Nicobars"): "Nicobar", ("AN", "North & Middle Andaman"): "North and Middle Andaman",
    ("AN", "North And Middle Andaman"): "North and Middle Andaman",
    ("TN", "Kancheepuram"): "Kanchipuram", ("TN", "Sivaganga"): "Sivagangai", ("TN", "Thoothukkudi"): "Thoothukudi",
    ("TN", "Nilgiris"): "The Nilgiris", ("TN", "Kanniyakumari"): "Kanniyakumari", ("TN", "Tuticorin"): "Thoothukudi",
    ("KA", "Belgaum"): "Belagavi", ("KA", "Bagalkot"): "Bagalkote", ("KA", "Bijapur"): "Vijayapura",
    ("KA", "Bellary"): "Ballari", ("KA", "Shimoga"): "Shivamogga", ("KA", "Chikmagalur"): "Chikkamagaluru",
    ("KA", "Tumkur"): "Tumakuru", ("KA", "Mysore"): "Mysuru", ("KA", "Gulbarga"): "Kalaburagi",
    ("KA", "Chamrajnagar"): "Chamarajanagar", ("KA", "Chikkaballapur"): "Chikkaballapura",
    ("AS", "Karimganj"): "Sribhumi", ("AS", "Marigaon"): "Morigaon", ("AS", "Kamrup Metro"): "Kamrup Metropolitan",
    ("AS", "Kamrup Rural"): "Kamrup",
    ("ML", "Jaintia Hills"): "West Jaintia Hills", ("MZ", "Saiha"): "Siaha", ("NL", "Zunheboto"): "Zünheboto",
    ("MN", "Imphal East"): "Imphal East",
    ("AS", "South Salmara Mancachar"): "South Salmara-Mankachar", ("BR", "Buxer"): "Buxar",
    ("CT", "Kodagaon"): "Kondagaon", ("GJ", "Aravali"): "Aravalli", ("GJ", "Panchmahal"): "Panchmahals",
    ("HP", "Lahul and Spiti"): "Lahaul and Spiti", ("MP", "Khandwa (East Nimar)"): "Khandwa",
    ("MP", "Khargone (West Nimar)"): "Khargone", ("ML", "East Jantia Hills"): "East Jaintia Hills",
    ("TR", "Sepahijala"): "Sipahijala",
}
NFHS_ALIAS = {(st, norm(k)): v for (st, k), v in NFHS_ALIAS.items()}


def nfhs():
    vals = defaultdict(dict)
    names = {}
    with open(os.path.join(SRC, "nfhs5_districts.csv"), encoding="utf-8") as f:
        for r in csv.DictReader(f):
            m = re.match(r"\s*(\d+)\.", r["Indicator"])
            if not m or int(m.group(1)) not in NFHS_KEYS or r["NFHS5"] in ("", "NA"):
                continue
            st = NFHS_STATE.get(r["state"])
            if not st:
                continue
            k = NFHS_KEYS[int(m.group(1))]
            key = (st, r["district"].strip())
            if k in vals[key]:
                continue  # first occurrence wins (duplicate-numbered rows are men's blood sugar/BP blocks)
            try:
                vals[key][k] = float(r["NFHS5"])
            except ValueError:
                pass
    out, unmatched = {}, []
    for (st, dn), v in vals.items():
        cur = NFHS_ALIAS.get((st, norm(dn)), dn)
        did = BY_NAME.get((st, norm(cur)))
        if not did and st == "JK":
            did = BY_NAME.get(("LA", norm(cur)))
        if not did:
            unmatched.append((st, dn)); continue
        if did in out:
            unmatched.append((st, dn + " (dup)")); continue
        out[did] = {k: (int(x) if k.startswith("sex_ratio") else round(x, 1)) for k, x in sorted(v.items())}
    return out, unmatched


# ------------------------------------------------------------------ HQ points
HQ_STATE = {"ANDAMAN___NICOBAR": "AN", "ANDHRA_PRADESH": "AP", "ARUNACHAL_PRADESH": "AR", "ASSAM": "AS",
            "BIHAR": "BR", "CHANDIGARH": "CH", "CHHATTISGARH": "CT", "DADRA___NAGAR_HAVE": "DH", "DAMAN___DIU": "DH",
            "DELHI": "DL", "GOA": "GA", "GUJARAT": "GJ", "HARYANA": "HR", "HIMACHAL_PRADESH": "HP",
            "JAMMU___KASHMIR": "JK", "JHARKHAND": "JH", "KARNATAKA": "KA", "KERALA": "KL", "LAKSHADWEEP": "LD",
            "MADHYA_PRADESH": "MP", "MAHARASHTRA": "MH", "MANIPUR": "MN", "MEGHALAYA": "ML", "MIZORAM": "MZ",
            "NAGALAND": "NL", "ORISSA": "OR", "PONDICHERRY": "PY", "PUNJAB": "PB", "RAJASTHAN": "RJ",
            "TAMIL_NADU": "TN", "TELANGANA": "TG", "TRIPURA": "TR", "UTTAR_PRADESH": "UP", "UTTARANCHAL": "UT",
            "WEST_BENGAL": "WB"}
HQ_DTNAME = {  # (state, datta07 DTNAME) -> current district name, where it differs from the Census alias
    ("TG", "Jangoan"): "Jangaon", ("TG", "Jagitial"): "Jagtial", ("TG", "Jayashankar"): "Jayashankar Bhupalapally",
    ("TG", "Medchal_Malkajgiri"): "Medchal-Malkajgiri", ("TG", "Warangal_Rural"): "Warangal",
    ("TG", "Warangal_Urban"): "Hanumakonda", ("TG", "Ranga Reddy"): "Ranga Reddy",
    ("TG", "Mahbubnagar"): "Mahabubnagar",
}
HQ_FIX = {  # older spellings in the HQ layer -> current town names
    "Cuddapah": "Kadapa", "Vishakhapatnam": "Visakhapatnam", "Anantapur": "Anantapuramu", "Ganganagar": "Sri Ganganagar",
    "Jhunjhunun": "Jhunjhunu", "Jalor": "Jalore", "Chittaurgarh": "Chittorgarh", "Raj Samand": "Rajsamand",
    "Dhaulpur": "Dholpur", "Gurgaon": "Gurugram", "Allahabad": "Prayagraj", "Faizabad": "Ayodhya",
    "Ahmadnagar": "Ahilyanagar", "Osmanabad": "Dharashiv", "Hoshangabad": "Narmadapuram", "Bangalore": "Bengaluru",
    "Mysore": "Mysuru", "Belgaum": "Belagavi", "Bellary": "Ballari", "Bijapur": "Vijayapura", "Gulbarga": "Kalaburagi",
    "Shimoga": "Shivamogga", "Tumkur": "Tumakuru", "Chikmagalur": "Chikkamagaluru", "Mangalore": "Mangaluru",
    "Hubli": "Hubballi", "Peddapalle": "Peddapalli", "Sangareddi": "Sangareddy", "Bhupalpalle": "Bhupalpally",
    "Calcutta": "Kolkata", "Madras": "Chennai", "Trivandrum": "Thiruvananthapuram", "Port Blair": "Sri Vijaya Puram",
    "Tuticorin": "Thoothukudi", "Palghat": "Palakkad", "Cannanore": "Kannur", "Calicut": "Kozhikode",
    "Quilon": "Kollam", "Alleppey": "Alappuzha", "Trichur": "Thrissur", "Baroda": "Vadodara", "Poona": "Pune",
    "Berpeta": "Barpeta", "Dhubur": "Dhubri", "Guwahatti": "Guwahati", "Samastpur": "Samastipur",
    "Jahanabad": "Jehanabad", "Chickballapu": "Chikkaballapur", "Trishshur": "Thrissur", "Pattanamtitta": "Pathanamthitta",
    "Kalpatta": "Kalpetta", "Raj Nandgaon": "Rajnandgaon", "Dantewara": "Dantewada", "Lakhmpur": "Lakhimpur",
    "Bela": "Pratapgarh", "Oros Budrukh": "Oros", "Garhchiroli": "Gadchiroli", "Bid": "Beed", "Buldana": "Buldhana",
    "Nasik": "Nashik", "Devghar": "Deoghar", "Hazaribag": "Hazaribagh", "Chabasa": "Chaibasa", "Siuri": "Suri",
    "Kochbihar": "Cooch Behar", "Darjiling": "Darjeeling", "Haora": "Howrah", "Puruliya": "Purulia",
    "Ingraj Bazar": "English Bazar", "Baragarh": "Bargarh", "Bauda": "Boudh", "Anugul": "Angul", "Jajapur": "Jajpur",
    "Kendraparha": "Kendrapara", "Nuaparha": "Nuapada", "Rayagarh": "Rayagada", "Sonapur": "Sonepur",
    "Nimach": "Neemuch", "Waidhan": "Waidhan", "Tuttukkudi": "Thoothukudi", "Tiruchchirappalli": "Tiruchirappalli",
    "Virudunagar": "Virudhunagar", "Nagappattinam": "Nagapattinam", "Dehra Dun": "Dehradun", "Naini Tal": "Nainital",
    "Narsimhapur": "Narsinghpur", "Mahbubnagar": "Mahabubnagar", "Zunheboto": "Zünheboto", "Saiha": "Siaha",
    "Tarntaran": "Tarn Taran", "Muktsar": "Sri Muktsar Sahib", "Ahmadabad": "Ahmedabad", "Yamuna Nagar": "Yamunanagar",
    "Bara Banki": "Barabanki", "Rae Bareli": "Raebareli", "Shrawasti": "Bhinga", "Budaun": "Badaun",
    "Marigaon": "Morigaon", "Sibsagar": "Sivasagar", "Mshalpur": "Mushalpur", "Pondicherry": "Puducherry",
    "Amini": "Anini", "Along": "Aalo", "Kyelang": "Keylong", "Udagamandalam": "Udhagamandalam (Ooty)",
    "Sanai Ka Chauraha": "Siddharthnagar (Navgarh)", "Karong": "Senapati", "Agartala": "Agartala",
}
HQ_FIX_BY_DISTRICT = {  # HQ names in the HQ layer that are wrong for the current district
    "mh-chhatrapati-sambhajinagar": "Chhatrapati Sambhajinagar", "mp-narmadapuram": "Narmadapuram",
    "up-prayagraj": "Prayagraj", "up-ayodhya": "Ayodhya", "mh-dharashiv": "Dharashiv", "mh-ahilyanagar": "Ahilyanagar",
    "tg-ranga-reddy": "Shamshabad", "tg-medak": "Medak", "ap-anantapuramu": "Anantapuramu", "ap-krishna": "Machilipatnam",
    "ap-east-godavari": "Rajamahendravaram", "ap-west-godavari": "Bhimavaram", "ap-chittoor": "Chittoor",
    "tg-warangal": "Warangal", "ka-bengaluru-north": "Devanahalli", "ka-bengaluru-south": "Ramanagara",
    "an-south-andaman": "Sri Vijaya Puram", "wb-paschim-medinipur": "Medinipur", "ct-bijapur": "Bijapur",
    "as-kamrup": "Amingaon", "ar-papum-pare": "Yupia", "up-gautam-buddha-nagar": "Greater Noida", "wb-purba-bardhaman": "Bardhaman", "as-sribhumi": "Sribhumi",
}
MANUAL_HQ = {  # HQ towns without a point in the HQ layers (lat, lon), standard gazetteer coordinates
    "Rajamahendravaram": (17.00, 81.80), "Bhimavaram": (16.54, 81.52), "Devanahalli": (13.25, 77.71),
    "Ramanagara": (12.72, 77.28), "Sri Vijaya Puram": (11.67, 92.74), "Napangphung": (27.30, 92.56),
    "Yachuli": (27.52, 93.79), "Quepem": (15.21, 74.08), "Tharad": (24.40, 71.63), "Nyoma": (33.20, 78.65),
    "Drass": (34.43, 75.76), "Diskit": (34.55, 77.56), "Khalsi": (34.32, 76.88), "Padum": (33.47, 76.88),
    "Maihar": (24.27, 80.76), "Mauganj": (24.67, 81.88), "Pandhurna": (21.60, 78.52), "Meluri": (25.68, 94.62),
    "Shamator": (26.07, 94.92), "Balotra": (25.83, 72.24), "Beawar": (26.10, 74.32), "Deeg": (27.47, 77.33),
    "Didwana": (27.40, 74.57), "Khairthal": (27.80, 76.64), "Kotputli": (27.70, 76.20), "Phalodi": (27.13, 72.36),
    "Salumbar": (24.13, 74.05), "Markapur": (15.73, 79.27), "Rampachodavaram": (17.44, 81.77),
    "Manendragarh": (23.21, 82.20), "Mohla": (20.58, 80.75), "Khairagarh": (21.42, 80.98), "Sarangarh": (21.59, 83.08),
    "Sakti": (22.03, 82.96), "Gaurela": (22.75, 81.90), "Pakyong": (27.23, 88.59), "Soreng": (27.17, 88.20),
    "Chümoukedima": (25.79, 93.78), "Niuland": (25.88, 93.95), "Tseminyü": (25.93, 94.20), "Noklak": (26.20, 95.01),
    "Hnahthial": (22.97, 92.92), "Khawzawl": (23.53, 93.18), "Saitual": (23.68, 92.97), "Mairang": (25.56, 91.63),
    "Kothagudem": (17.55, 80.62), "Hanamkonda": (18.01, 79.56), "Shamirpet": (17.59, 78.57), "Bhongir": (17.51, 78.89),
    "Paderu": (18.08, 82.67), "Rayachoti": (14.06, 78.75), "Amalapuram": (16.58, 82.01), "Narasaraopet": (16.24, 80.05),
    "Parvathipuram": (18.78, 83.43), "Puttaparthi": (14.17, 77.81), "Vijayawada": (16.51, 80.63),
    "Gauriganj": (26.21, 81.69), "Bahjoi": (28.39, 78.63), "Asansol": (23.68, 86.98), "Hosapete": (15.27, 76.39),
    "Anakapalli": (17.69, 83.00), "Anantapuramu": (14.68, 77.60), "Pathsala": (26.50, 91.18),
    "Biswanath Chariali": (26.73, 93.15), "Garamur": (26.95, 94.17), "Bemetara": (21.71, 81.53),
    "Bandipore": (34.42, 74.65), "Poonch": (33.77, 74.09), "Rajouri": (33.38, 74.31), "Ahilyanagar": (19.09, 74.74),
    "Dharashiv": (18.18, 76.04), "Noney": (24.86, 93.62), "Narmadapuram": (22.75, 77.72), "Gyalshing": (27.29, 88.26),
    "Mangan": (27.51, 88.53), "Namchi": (27.17, 88.36), "Bhupalpally": (18.43, 79.86), "Peddapalli": (18.61, 79.38),
    "Kallakurichi": (11.74, 78.96), "Ranipet": (12.93, 79.33), "Tirupattur": (12.50, 78.57),
    "Bishramganj": (23.62, 91.33), "Kailashahar": (24.33, 92.00), "Medinipur": (22.42, 87.32),
    "Bardhaman": (23.25, 87.86), "Bijapur": (18.80, 80.82), "Amingaon": (26.20, 91.68), "Yupia": (27.15, 93.70), "Greater Noida": (28.47, 77.50), "Sribhumi": (24.87, 92.36), "Modasa": (23.46, 73.30), "Khambhalia": (22.20, 69.65),
    "Veraval": (20.91, 70.37), "Lunawada": (23.13, 73.61), "Machilipatnam": (16.19, 81.14), "Shamshabad": (17.25, 78.43),
}

# district polygons, for an HQ-inside-district sanity check
import shapely  # noqa: E402
from shapely.geometry import shape, Point  # noqa: E402
POLY = {did: shapely.make_valid(shape(feats[fi]["geometry"])) for did, _, _, fi in ROWS if fi is not None}


def load_hq_points():
    dist, sub = {}, defaultdict(list)
    for fn in glob.glob(os.path.join(SRC, "hq", "*.geojson")):
        base = os.path.basename(fn)
        is_sub = "_Sub_District_Hq" in base
        st = HQ_STATE[base.replace("_Sub_District_Hq.geojson", "").replace("_District_Hq.geojson", "")]
        for f in json.load(open(fn))["features"]:
            p = {k.upper(): v for k, v in f["properties"].items()}
            lon, lat = f["geometry"]["coordinates"][:2]
            if is_sub:
                for k in ("LOC_NAME", "NAME11"):
                    if p.get(k):
                        sub[norm(p[k])].append((st, lat, lon, p[k]))
            else:
                dst = st
                if st == "JK" and p["DTNAME"] in ("Leh(Ladakh)", "Leh", "Kargil"):
                    dst = "LA"
                cur = HQ_DTNAME.get((dst, p["DTNAME"])) or CENSUS_ALIAS.get((dst, p["DTNAME"]), p["DTNAME"])
                did = BY_NAME.get((dst, norm(cur)))
                hq = p.get("DIST_HQ") or p.get("DIST_HQNM") or p.get("LOC_NAME")
                if did and did not in dist:
                    dist[did] = (hq, lat, lon)
                sub[norm(hq)].append((st, lat, lon, hq))
    return dist, sub


def km(a, b):
    return math.hypot((a[0] - b[0]) * 110.6, (a[1] - b[1]) * 111.3 * math.cos(math.radians(a[0])))


def main():
    cen, cen_un = census()
    nf, nf_un = nfhs()
    dist_hq, sub_hq = load_hq_points()
    cities = json.load(open(os.path.join(ROOT, "data", "cities.json")))
    city_pt = {norm(c["name"]): (c["lat"], c["lon"]) for c in cities}
    try:
        from districts_notes import NOTES
    except ImportError:
        NOTES = {}
    extra = {district_id(e["state"], e["name"]): e for e in EXTRA}
    parents_of = defaultdict(list)
    for (st, nm), v in NEW.items():
        parents_of[BY_NAME.get((st, norm(v[1])))].append(nm)

    out, warn = [], []
    for did, name, st, fi in ROWS:
        geo = GEO.get(did, {})
        d = {"id": did, "name": name, "state": st}
        new = NEW.get((st, name))
        # --- HQ
        hq, pt = None, None
        if did in extra:
            hq, pt = extra[did]["hq"], (extra[did]["lat"], extra[did]["lon"])
        elif new:
            hq = new[2]
        elif did in dist_hq:
            hq, la, lo = dist_hq[did]
            hq = HQ_FIX.get(hq, hq)
            pt = (la, lo)
        if did in HQ_FIX_BY_DISTRICT:
            hq = HQ_FIX_BY_DISTRICT[did]; pt = None
        if hq is None and not new:
            hq = name
        if hq and pt is None:
            ref = (geo["lat"], geo["lon"]) if geo.get("lat") is not None else None
            if hq in MANUAL_HQ:
                pt = MANUAL_HQ[hq]
            else:
                cands = [(la, lo) for s2, la, lo, _ in sub_hq.get(norm(hq), [])]
                if norm(hq) in city_pt:
                    cands.append(city_pt[norm(hq)])
                if ref and cands:
                    best = min(cands, key=lambda c: km(c, ref))
                    if km(best, ref) < 150:
                        pt = best
        if pt and did in POLY:
            dkm = POLY[did].distance(Point(pt[1], pt[0])) * 105
            if dkm > 8:
                warn.append(f"{did}: HQ {hq} {pt} is {dkm:.0f} km outside its polygon")
                pt = None
        if pt is None:
            if geo.get("lat") is None:
                raise SystemExit(f"no coordinates for {did}")
            pt = (geo["lat"], geo["lon"])
            if hq:
                warn.append(f"{did}: HQ {hq} not located, using polygon interior point")
        if hq:
            d["hq"] = hq
        d["lat"], d["lon"] = round(pt[0], 3), round(pt[1], 3)
        # --- provenance
        notes = []
        if new:
            if new[0]:
                d["formed"] = new[0]
            pid = BY_NAME.get((st, norm(new[1])))
            if pid:
                d["parent"] = pid
            root, seen = (BY_NAME.get((st, norm(ROOT_2011[(st, name)]))) if (st, name) in ROOT_2011 else pid), set()
            while root and root not in cen and root not in seen:  # parent itself post-2011: walk up to a Census district
                seen.add(root)
                pr = NEW.get((STATE[root], NAME[root]))
                root = BY_NAME.get((st, norm(pr[1]))) if pr else None
            notes.append(f"Created{' in ' + new[0] if new[0] else ''} from {new[1]}" + (f" (HQ {new[2]})" if new[2] else "") + "." +
                         (f" Not a separate district in Census 2011; its area was then part of {NAME[root]}"
                          f"{' (Census 2011: ' + cen[root][2] + ')' if norm(cen[root][2]) != norm(NAME[root]) else ''}."
                          if root in cen else " Not a separate district in Census 2011."))
            if new[3]:
                notes.append(new[3])
        else:
            d["formed"] = "pre-2011"
        if geo.get("areaKm2"):
            d["areaKm2"] = geo["areaKm2"]
        elif did in cen:
            d["areaKm2"] = round(cen[did][1])
        if did in cen and not new:
            d["census2011"] = cen[did][0]
            kids = sorted(parents_of.get(did, []))
            c11 = cen[did][2]
            if st == "DL":
                notes.append(f"Census 2011 figures are for the 2011 '{c11}' district; Delhi's districts were redrawn in 2012 and 2025.")
            elif kids:
                notes.append(f"Census 2011 figures are for the 2011 district ({c11}), before "
                             f"{', '.join(kids)} {'was' if len(kids) == 1 else 'were'} carved out.")
            elif " + " in c11:
                notes.append(f"Census 2011 figures are the sum of the 2011 districts {c11.replace(' + ', ', ')}.")
            elif norm(c11) != norm(name):
                notes.append(f"Census 2011 name: {c11}.")
        if (st, name) in DATA_NOTES:
            notes.append(DATA_NOTES[(st, name)])
        if did in nf:
            d["nfhs5"] = nf[did]
        n = NOTES.get(did)
        if n:
            eco = {}
            if n.get("crops"):
                eco["mainCrops"] = n["crops"]
            if n.get("ind"):
                eco["industries"] = n["ind"]
            if eco:
                d["economy"] = eco
            if n.get("notes"):
                d["notes"] = n["notes"]
        if notes:
            d["dataNote"] = " ".join(notes)
        if geo.get("pointOnly") or not geo.get("polygon", True):
            d["dataNote"] = (d.get("dataNote", "") + (" " if d.get("dataNote") else "") +
                             ("No boundary polygon in the source map; shown as a point." if not geo.get("polygon", True)
                              else "Too small for its own 8 km map hex; shown as a point.")).strip()
        out.append(d)

    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"wrote {OUT}: {len(out)} districts, {os.path.getsize(OUT)/1e6:.2f} MB")
    print(f"census2011: {sum('census2011' in d for d in out)}  nfhs5: {sum('nfhs5' in d for d in out)}  "
          f"notes: {sum('notes' in d for d in out)}  economy: {sum('economy' in d for d in out)}")
    print("census unmatched:", cen_un)
    print("nfhs unmatched:", nf_un)
    print("warnings:", len(warn)); print("\n".join(warn))


if __name__ == "__main__":
    main()
