"""Southwest-monsoon rainfall departure from normal, by district (IMD), for the latest season available.

Run:  python3 pipeline/build_monsoon.py [YYYY-MM-DD] [--refresh]
      (also used by the monthly refresh feed `imd-monsoon-districts`, refresh/fetchers/imd_monsoon.py)

Input
  IMD's daily "District Rainfall Distribution" report (mausam.imd.gov.in, rainfall_statistics_3.php) gives, for every
  district, actual and normal rainfall and % departure for the day and for the season to date (from 1 June). The
  sayantan-aquacarta/rainfall-pipeline project (MIT) parses that PDF every day into
  data/raw/rainfall_<date>.csv on GitHub; this script reads the last report of the season (1 June to the report date,
  normally 30 September) or, during the season, the latest report.

Method
  - IMD's own category per district is kept (LE large excess, E excess, N normal, D deficient, LD large deficient,
    NR no rain).
  - District rows only for the map; state rows for the state panel. Rows whose departure does not agree with
    (actual - normal) / normal within 2 points are dropped as parse errors (none in the 2026 file).
  - IMD district names are matched to the repo's districts (alias table below + normalised names + fuzzy fallback).
    Current districts with no IMD row inherit their parent district's value in the app (shown as such).

Output: data/monsoon.json  {feed, fetchedAt, data: {season, periodStart, periodEnd, d: {districtId: [actual mm,
        normal mm, departure %, IMD category code]}, s: {stateId: [...]}, match: {...}}}
"""
import csv, datetime, io, json, os, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from layer_common import state_id, DistrictMatcher, DISTRICTS, log  # noqa: E402

RAW = "https://raw." + "githubusercontent.com/sayantan-aquacarta/rainfall-pipeline/main/data/raw/rainfall_{}.csv"
SOURCE = "IMD District Rainfall Distribution (mausam.imd.gov.in), parsed daily by sayantan-aquacarta/rainfall-pipeline (MIT)"

# (state id, IMD spelling) -> repo district name ("" = no current equivalent)
ALIASES = {
    ("AN", "NORTH & MIDDLE ANDAMAN"): "North and Middle Andaman", ("AP", "Y.S.R."): "YSR Kadapa", ("AP", "Y.S.R. KADAPA"): "YSR Kadapa",
    ("AP", "Ysr Kadapa"): "YSR Kadapa", ("AP", "Anantapur"): "Anantapuramu", ("AP", "Ananthapuramu"): "Anantapuramu",
    ("AP", "Spsr Nellore"): "Sri Potti Sriramulu Nellore", ("AP", "Nellore"): "Sri Potti Sriramulu Nellore",
    ("TG", "Rangareddy"): "Ranga Reddy", ("TG", "Mahbubnagar"): "Mahabubnagar", ("TG", "Warangal Urban"): "Hanumakonda",
    ("TG", "Warangal Rural"): "Warangal", ("TG", "Jagitial"): "Jagtial", ("TG", "Jangoan"): "Jangaon",
    ("TG", "Komaram Bheem Asifabad"): "Kumuram Bheem Asifabad", ("TG", "Kumram Bheem Asifabad"): "Kumuram Bheem Asifabad",
    ("TG", "Jayashankar Bhupalpally"): "Jayashankar Bhupalapally", ("TG", "Medchal Malkajgiri"): "Medchal-Malkajgiri",
    ("KA", "Bangalore Rural"): "Bengaluru North", ("KA", "Bengaluru Rural"): "Bengaluru North", ("KA", "Bangalore Urban"): "Bengaluru Urban",
    ("KA", "Ramanagara"): "Bengaluru South", ("KA", "Ramanagar"): "Bengaluru South", ("KA", "Bellary"): "Ballari", ("KA", "Belgaum"): "Belagavi",
    ("KA", "Bijapur"): "Vijayapura", ("KA", "Gulbarga"): "Kalaburagi", ("KA", "Mysore"): "Mysuru", ("KA", "Shimoga"): "Shivamogga",
    ("KA", "Tumkur"): "Tumakuru", ("KA", "Chikmagalur"): "Chikkamagaluru", ("KA", "Chickmagalur"): "Chikkamagaluru",
    ("KA", "Dakshin Kannada"): "Dakshina Kannada", ("KA", "Uttar Kannada"): "Uttara Kannada", ("KA", "Bagalkot"): "Bagalkote",
    ("MH", "Aurangabad"): "Chhatrapati Sambhajinagar", ("MH", "Osmanabad"): "Dharashiv", ("MH", "Ahmednagar"): "Ahilyanagar",
    ("MH", "Ahmadnagar"): "Ahilyanagar", ("MH", "Mumbai City"): "Mumbai City", ("MH", "Mumbai Suburban"): "Mumbai Suburban",
    ("MH", "Bid"): "Beed", ("MH", "Buldana"): "Buldhana", ("MH", "Raigarh"): "Raigad",
    ("MP", "Hoshangabad"): "Narmadapuram", ("MP", "Narsinghpur"): "Narsinghpur", ("MP", "Narsimhapur"): "Narsinghpur",
    ("MP", "East Nimar"): "Khandwa", ("MP", "West Nimar"): "Khargone",
    ("UP", "Allahabad"): "Prayagraj", ("UP", "Faizabad"): "Ayodhya", ("UP", "Kheri"): "Lakhimpur Kheri",
    ("UP", "Sant Ravidas Nagar"): "Sant Ravidas Nagar", ("UP", "Bhadohi"): "Sant Ravidas Nagar", ("UP", "Jyotiba Phule Nagar"): "Amroha",
    ("UP", "Mahamaya Nagar"): "Hathras", ("UP", "Kanshiram Nagar"): "Kasganj", ("UP", "Kushi Nagar"): "Kushinagar",
    ("UP", "Shravasti"): "Shravasti", ("UP", "Shrawasti"): "Shravasti", ("UP", "Budaun"): "Badaun",
    ("UP", "Sant Kabir Nagar"): "Sant Kabir Nagar", ("UP", "Siddharth Nagar"): "Siddharthnagar",
    ("HR", "Gurgaon"): "Gurugram", ("HR", "Mewat"): "Nuh", ("PB", "Nawanshahr"): "Shaheed Bhagat Singh Nagar",
    ("PB", "S.B.S. Nagar"): "Shaheed Bhagat Singh Nagar", ("PB", "Sas Nagar"): "Sahibzada Ajit Singh Nagar",
    ("PB", "S.A.S. Nagar"): "Sahibzada Ajit Singh Nagar", ("PB", "Mohali"): "Sahibzada Ajit Singh Nagar", ("PB", "Muktsar"): "Sri Muktsar Sahib",
    ("PB", "Ferozepur"): "Firozpur", ("PB", "Tarn Taran"): "Tarn Taran",
    ("RJ", "Ganganagar"): "Sri Ganganagar", ("RJ", "Jhunjhunun"): "Jhunjhunu", ("RJ", "Jalor"): "Jalore", ("RJ", "Chittaurgarh"): "Chittorgarh",
    ("RJ", "Dholpur"): "Dholpur",
    ("BR", "Purnea"): "Purnia", ("BR", "West Champaran"): "West Champaran", ("BR", "East Champaran"): "East Champaran",
    ("BR", "Kaimur (Bhabua)"): "Kaimur", ("BR", "Kaimur"): "Kaimur",
    ("WB", "Darjiling"): "Darjeeling", ("WB", "Coochbehar"): "Cooch Behar", ("WB", "Cooch Behar"): "Cooch Behar", ("WB", "Maldah"): "Malda",
    ("WB", "North 24 Parganas"): "North 24 Parganas", ("WB", "South 24 Parganas"): "South 24 Parganas", ("WB", "Hugli"): "Hooghly",
    ("WB", "Haora"): "Howrah", ("WB", "Puruliya"): "Purulia", ("WB", "Paschim Medinipur"): "Paschim Medinipur",
    ("WB", "Purba Medinipur"): "Purba Medinipur", ("WB", "Burdwan"): "Purba Bardhaman", ("WB", "Paschim Burdwan"): "Paschim Bardhaman",
    ("WB", "Purba Burdwan"): "Purba Bardhaman", ("WB", "Dinajpur Uttar"): "Uttar Dinajpur", ("WB", "Dinajpur Dakshin"): "Dakshin Dinajpur",
    ("JH", "Purbi Singhbhum"): "East Singhbhum", ("JH", "Pashchimi Singhbhum"): "West Singhbhum", ("JH", "Saraikela Kharsawan"): "Seraikela-Kharsawan",
    ("JH", "Saraikela-Kharsawan"): "Seraikela-Kharsawan", ("JH", "Palamu"): "Palamu",
    ("OR", "Jajapur"): "Jajpur", ("OR", "Anugul"): "Angul", ("OR", "Baudh"): "Boudh", ("OR", "Sonepur"): "Subarnapur", ("OR", "Debagarh"): "Deogarh",
    ("CT", "Kabirdham"): "Kabirdham", ("CT", "Kawardha"): "Kabirdham", ("CT", "Dantewada"): "Dantewada",
    ("GJ", "Kachchh"): "Kutch", ("GJ", "Ahmadabad"): "Ahmedabad", ("GJ", "Dohad"): "Dahod", ("GJ", "The Dangs"): "Dangs",
    ("GJ", "Banaskantha"): "Banaskantha", ("GJ", "Sabarkantha"): "Sabarkantha", ("GJ", "Panchmahal"): "Panchmahal",
    ("HP", "Lahaul & Spiti"): "Lahaul and Spiti", ("HP", "Lahul & Spiti"): "Lahaul and Spiti",
    ("UT", "Hardwar"): "Haridwar", ("UT", "Garhwal Pauri"): "Pauri Garhwal", ("UT", "Pauri"): "Pauri Garhwal", ("UT", "Tehri"): "Tehri Garhwal",
    ("UT", "Udham Singh Nagar"): "Udham Singh Nagar", ("UT", "Rudra Prayag"): "Rudraprayag",
    ("JK", "Badgam"): "Budgam", ("JK", "Baramula"): "Baramulla", ("JK", "Punch"): "Poonch", ("JK", "Shupiyan"): "Shopian",
    ("TN", "Kanchipuram"): "Kanchipuram", ("TN", "Kancheepuram"): "Kanchipuram", ("TN", "Sivaganga"): "Sivagangai", ("TN", "Tuticorin"): "Thoothukudi",
    ("TN", "Thoothukkudi"): "Thoothukudi", ("TN", "Nilgiris"): "The Nilgiris", ("TN", "Villupuram"): "Viluppuram",
    ("TN", "Kanyakumari"): "Kanniyakumari", ("TN", "Tiruvallur"): "Tiruvallur", ("TN", "Thiruvallur"): "Tiruvallur",
    ("ML", "Jaintia Hills"): "West Jaintia Hills", ("ML", "Ri Bhoi"): "Ri Bhoi", ("AS", "Karimganj"): "Sribhumi",
    ("AS", "Kamrup Metro"): "Kamrup Metropolitan", ("AS", "Kamrup Metropolitan"): "Kamrup Metropolitan", ("AS", "Morigaon"): "Morigaon",
    ("AS", "Dima Hasao"): "Dima Hasao", ("AS", "Karbi Anglong"): "Karbi Anglong",
    ("SK", "East Sikkim"): "Gangtok", ("SK", "West Sikkim"): "Gyalshing", ("SK", "South Sikkim"): "Namchi", ("SK", "North Sikkim"): "Mangan",
    ("SK", "East"): "Gangtok", ("SK", "West"): "Gyalshing", ("SK", "South"): "Namchi", ("SK", "North"): "Mangan",
    ("MZ", "Saiha"): "Siaha", ("NL", "Zunheboto"): "Zünheboto", ("LA", "Leh"): "Leh", ("LA", "Leh Ladakh"): "Leh",
    ("DL", "New Delhi"): "New Delhi", ("DL", "North West Delhi"): "North West Delhi",
    ("AS", "Kamrup Rural"): "Kamrup", ("AS", "Sibsagar"): "Sivasagar", ("CT", "Khairagarh Chh Gandai"): "Khairagarh-Chhuikhadan-Gandai",
    ("CT", "Manendragarh Bharatpur"): "Manendragarh-Chirimiri-Bharatpur", ("CT", "Mohala Manpur Chowki"): "Mohla-Manpur-Ambagarh Chowki",
    ("AP", "Sri Alluri Sitharamaraju District"): "Alluri Sitharama Raju", ("UP", "Kanpur City"): "Kanpur Nagar", ("UP", "Rae Bareilly"): "Raebareli",
    ("WB", "East Midnapore"): "Purba Medinipur", ("WB", "West Midnapore"): "Paschim Medinipur", ("GJ", "Mehsana"): "Mahesana",
    ("HR", "Sonepat"): "Sonipat", ("JH", "Koderma"): "Kodarma", ("KL", "Wynad"): "Wayanad", ("OR", "Balasore"): "Baleshwar",
    ("OR", "Keonjhargarh"): "Kendujhar", ("OR", "Khurda"): "Khordha", ("OR", "Nawapara"): "Nuapada",
    ("PB", "Sas Nagar (Mohali)"): "Sahibzada Ajit Singh Nagar", ("PB", "Sbs Nagar"): "Shaheed Bhagat Singh Nagar", ("AP", "Ysr District"): "YSR Kadapa",
    ("WB", "North Dinajpur"): "Uttar Dinajpur", ("WB", "South Dinajpur"): "Dakshin Dinajpur", ("TG", "Kumaram Bheem"): "Kumuram Bheem Asifabad",
    ("TG", "M. Malkajgiri"): "Medchal-Malkajgiri", ("TG", "Y. Bhuvanagiri"): "Yadadri Bhuvanagiri", ("UT", "Garhwal Tehri"): "Tehri Garhwal",
    ("MH", "Amraoti"): "Amravati", ("MH", "Yeotmal"): "Yavatmal",
}


def fetch_csv(date):
    url = RAW.format(date)
    req = urllib.request.Request(url, headers={"User-Agent": "india-civ-pipeline/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return url, r.read()


def find_season_report(today=None):
    """Latest IMD report covering the current/last southwest monsoon season (period starting 1 June)."""
    today = today or datetime.date.today()
    year = today.year if today.month >= 6 else today.year - 1
    end = min(today, datetime.date(year, 9, 30))
    for back in range(0, 21):
        d = end - datetime.timedelta(days=back)
        try:
            url, b = fetch_csv(d.isoformat())
        except Exception:  # noqa: BLE001
            continue
        rows = list(csv.DictReader(io.StringIO(b.decode("utf-8"))))
        if rows and rows[0].get("period_start") == f"{year}-06-01":
            return d.isoformat(), url, b
    raise RuntimeError(f"no season report found for {year}")


def f(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def parse(b):
    """CSV bytes -> data dict (district/state departures), with match statistics."""
    rows = list(csv.DictReader(io.StringIO(b.decode("utf-8"))))
    if not rows:
        raise ValueError("empty report")
    M = DistrictMatcher(aliases=ALIASES, fuzzy=0.86)
    d, s, bad, seen_imd = {}, {}, [], 0
    for r in rows:
        a, n, dep = f(r["period_actual_mm"]), f(r["period_normal_mm"]), f(r["period_departure_pct"])
        if a is None or n is None or dep is None:
            continue
        if n > 0 and abs(100 * (a - n) / n - dep) > 2.0:
            bad.append(r.get("district") or r.get("state")); continue
        st = state_id(r["state"])
        cat = (r.get("period_category") or "").strip()
        if r["level"] == "state" and st:
            s[st] = [round(a, 1), round(n, 1), round(dep), cat]
        elif r["level"] == "district":
            seen_imd += 1
            did = M(st, r["district"].title())
            if did and did not in d:
                d[did] = [round(a, 1), round(n, 1), round(dep), cat]
    M.report("monsoon")
    return {"season": rows[0]["period_start"][:4], "periodStart": rows[0]["period_start"], "periodEnd": rows[0]["period_end"],
            "d": dict(sorted(d.items())), "s": dict(sorted(s.items())),
            "match": {"imdDistricts": seen_imd, "matched": len(d), "repoDistricts": len(DISTRICTS),
                      "unmatched": [f"{a}:{b}" for a, b in M.misses], "parseRejected": bad}}


def main():
    import layer_fetch as F
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if args:
        date = args[0]
        url = RAW.format(date)
    else:
        date, url, _ = find_season_report()
    rel = f"monsoon/imd_district_rainfall_{date}.csv"
    p = F.get(url, rel, SOURCE, "monsoon")
    with open(p, "rb") as fh:
        data = parse(fh.read())
    m = data["match"]
    log(f"season {data['season']} {data['periodStart']}..{data['periodEnd']}: IMD districts {m['imdDistricts']}, matched {m['matched']} "
        f"({100 * m['matched'] / m['imdDistricts']:.1f}%), repo districts covered {m['matched']}/{m['repoDistricts']}; states {len(data['s'])}")
    out = {"feed": "imd-monsoon-districts", "fetchedAt": datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat(), "data": data}
    path = os.path.join(os.path.dirname(HERE), "data", "monsoon.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    log(f"wrote data/monsoon.json: {os.path.getsize(path):,} B")
    write_source(data)


def write_source(data):
    """The sources.json entry for monsoon.json; also called by the monthly refresh after it writes new data."""
    from layer_common import upsert_source
    upsert_source([{"dataset": "Monsoon rainfall departure (monsoon.json)", "source": SOURCE,
                    "vintage": f"Southwest monsoon {data['season']}, {data['periodStart']} to {data['periodEnd']} (cumulative; normal = IMD long-period average); refreshed monthly",
                    "url": "https://mausam.imd.gov.in/imd_latest/contents/rainfall_statistics_3.php",
                    "license": "IMD public data; parser MIT (github.com/sayantan-aquacarta/rainfall-pipeline)"}])


if __name__ == "__main__":
    main()
