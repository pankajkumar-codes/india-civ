"""Expressways and domestic air routes for data/routes.json (rail is built by build_rail.py).

Expressways: access-controlled expressways of India, traced through the real towns / interchanges along each
alignment (lon, lat), with status as of late 2025, except Ganga (opened 29 Apr 2026, All India Radio) and
Delhi-Dehradun (opened 14 Apr 2026, Indian Infrastructure), updated Nov 2026. Alignments are approximate at the
~2-5 km level.

Air: OpenFlights route database (domestic pairs between Indian airports; OpenFlights stopped route updates in
June 2014; ODbL/DbCL) plus hand-curated pairs (NEW_PAIRS) for airports and links started since. Every route carries
`src`: "openflights" or "curated". Curated pairs were compiled from airline schedules (approx. 2025) and have NOT been
checked against a fetched schedule or DGCA table; the UI marks them. `t` = number of distinct airlines in the 2014
snapshot that still operate (defunct carriers in DEFUNCT are not counted; a pair flown only by defunct carriers is
dropped). Curated pairs get t = 1. Airports with no scheduled service (Kushinagar KBK since Nov 2023; old Rajkot RAJ,
closed when Hirasar HSR opened on 10 Sep 2023) are excluded. Noida/Jewar (DXN, operating since 15 Jun 2026) is listed
in NEW_AIRPORTS but no routes are invented for it.

Run after build_rail.py: python3 pipeline/build_routes.py
"""
import csv, json, os, re, urllib.request
from collections import defaultdict

HERE = os.path.dirname(__file__)
CACHE = os.path.join(HERE, "cache", "routes")
ROOT = os.path.dirname(HERE)
OF = "https://raw.githubusercontent.com/jpatokal/openflights/master/data/"

# name, status, [(lon, lat), ...]
EXPRESSWAYS = [
    ("Mumbai–Pune Expressway", "open", [(73.100, 19.030), (73.200, 18.900), (73.290, 18.830), (73.400, 18.750), (73.550, 18.740), (73.670, 18.730), (73.750, 18.680), (73.770, 18.650)]),
    ("Yamuna Expressway (Greater Noida–Agra)", "open", [(77.500, 28.450), (77.560, 28.120), (77.650, 27.980), (77.700, 27.550), (77.900, 27.330), (78.070, 27.240)]),
    ("Agra–Lucknow Expressway", "open", [(78.120, 27.220), (78.400, 27.150), (78.700, 27.000), (79.020, 26.800), (79.450, 26.880), (79.900, 27.000), (80.200, 26.900), (80.550, 26.870), (80.850, 26.850)]),
    ("Purvanchal Expressway (Lucknow–Ghazipur)", "open", [(81.050, 26.820), (81.360, 26.620), (81.700, 26.450), (82.070, 26.270), (82.600, 26.150), (83.180, 26.070), (83.560, 25.950), (83.700, 25.650)]),
    ("Bundelkhand Expressway (Chitrakoot–Etawah)", "open", [(80.850, 25.200), (80.330, 25.470), (79.950, 25.550), (80.000, 25.850), (79.450, 26.100), (79.400, 26.450), (79.120, 26.820)]),
    ("Gorakhpur Link Expressway", "open", [(83.350, 26.700), (83.100, 26.550), (82.900, 26.400), (82.950, 26.250)]),
    ("Ganga Expressway (Meerut–Prayagraj)", "open", [(77.750, 28.980), (78.050, 28.750), (78.550, 28.550), (79.120, 28.050), (79.850, 27.750), (80.150, 27.350), (80.500, 26.750), (81.200, 26.250), (81.900, 25.750), (81.950, 25.500)]),
    ("Samruddhi Mahamarg (Nagpur–Mumbai)", "open", [(79.020, 21.080), (78.600, 20.750), (77.480, 20.480), (76.570, 20.150), (75.880, 19.850), (75.330, 19.900), (74.480, 19.770), (73.560, 19.700), (73.100, 19.300)]),
    ("Delhi–Mumbai Expressway", "partly open", [(77.070, 28.250), (77.000, 27.800), (76.750, 27.450), (76.350, 26.850), (76.330, 26.550), (76.250, 26.050), (75.950, 25.250), (75.620, 24.300), (75.050, 23.300), (74.600, 22.750), (74.250, 22.830), (73.180, 22.300), (73.000, 21.620), (72.920, 21.300), (72.950, 20.600), (72.950, 20.400), (73.000, 19.400), (72.950, 18.950)]),
    ("Ahmedabad–Vadodara Expressway", "open", [(72.620, 22.980), (72.860, 22.700), (72.950, 22.560), (73.180, 22.330)]),
    ("Bengaluru–Mysuru Expressway", "open", [(77.480, 12.900), (77.380, 12.800), (77.280, 12.720), (77.200, 12.650), (77.040, 12.580), (76.900, 12.520), (76.680, 12.420), (76.640, 12.320)]),
    ("Bengaluru–Chennai Expressway", "partly open", [(77.800, 13.070), (78.130, 13.080), (78.330, 12.950), (78.950, 12.970), (79.370, 12.920), (79.950, 12.970)]),
    ("Delhi–Meerut Expressway", "open", [(77.260, 28.590), (77.400, 28.640), (77.520, 28.680), (77.670, 28.950)]),
    ("Eastern Peripheral Expressway", "open", [(77.120, 28.880), (77.250, 28.920), (77.520, 28.680), (77.530, 28.480), (77.330, 28.150)]),
    ("Western Peripheral Expressway (KMP)", "open", [(77.120, 28.880), (76.920, 28.680), (76.850, 28.550), (76.930, 28.350), (77.330, 28.150)]),
    ("Delhi–Dehradun Expressway", "open", [(77.280, 28.620), (77.220, 28.950), (77.310, 29.450), (77.550, 29.960), (78.030, 30.320)]),
    ("Delhi–Amritsar–Katra Expressway", "under construction", [(77.000, 29.000), (76.600, 29.700), (76.200, 30.300), (75.850, 30.900), (75.300, 31.400), (74.870, 31.630), (75.400, 32.200), (74.930, 32.980)]),
    ("Amritsar–Jamnagar Economic Corridor", "partly open", [(74.870, 31.630), (74.950, 30.210), (74.350, 29.600), (73.310, 28.020), (72.300, 26.800), (71.400, 25.750), (71.770, 24.750), (71.170, 23.750), (70.070, 22.470)]),
    ("Raipur–Visakhapatnam Expressway", "under construction", [(81.630, 21.250), (81.950, 20.700), (82.550, 20.000), (83.200, 19.000), (83.300, 18.300), (83.220, 17.690)]),
    ("Atal Setu (Mumbai Trans Harbour Link)", "open", [(72.860, 19.000), (72.930, 18.970), (73.000, 18.930)]),
    ("Dwarka Expressway (Delhi–Gurugram)", "open", [(77.050, 28.560), (77.000, 28.500), (76.970, 28.430)]),
    ("Hyderabad Outer Ring Road", "open", [(78.310, 17.420), (78.380, 17.540), (78.520, 17.580), (78.650, 17.470), (78.620, 17.300), (78.480, 17.240), (78.350, 17.300), (78.310, 17.420)]),
    ("Chennai–Bengaluru link: Chennai Peripheral Ring Road", "under construction", [(80.300, 13.230), (80.050, 13.150), (79.950, 12.970), (80.050, 12.780), (80.200, 12.700)]),
    ("Ahmedabad–Dholera Expressway", "partly open", [(72.570, 22.950), (72.300, 22.650), (72.180, 22.250)]),
    ("Lucknow–Kanpur Expressway", "partly open", [(80.900, 26.780), (80.700, 26.650), (80.500, 26.550), (80.350, 26.450)]),
]

# airports added since the 2014 snapshot: code -> (name, lon, lat)
NEW_AIRPORTS = {
    "GOX": ("Goa (Mopa)", 73.868, 15.734), "AYJ": ("Ayodhya", 82.211, 26.747), "DGH": ("Deoghar", 86.707, 24.445),
    "RQY": ("Shivamogga", 75.624, 13.854), "HSR": ("Rajkot (Hirasar)", 71.041, 22.380),
    "HGI": ("Itanagar (Donyi Polo)", 93.774, 27.030), "DBR": ("Darbhanga", 85.917, 26.193), "JRG": ("Jharsuguda", 84.051, 21.913),
    "BEK": ("Bareilly", 79.451, 28.422), "GBI": ("Kalaburagi", 76.858, 17.307), "KJB": ("Kurnool", 78.151, 15.713),
    "AIP": ("Adampur (Jalandhar)", 75.761, 31.433), "GAY": ("Gaya", 84.951, 24.744), "PGH": ("Pantnagar", 79.474, 29.033),
    "JRH": ("Jorhat", 94.175, 26.732), "IXI": ("Lilabari", 94.098, 27.296), "SAG": ("Shirdi", 74.378, 19.689),
    "JSA": ("Jaisalmer", 70.865, 26.889), "TCR": ("Thoothukudi", 78.026, 8.724), "IXK": ("Keshod", 70.270, 21.317),
    "SXV": ("Salem", 78.066, 11.783), "CDP": ("Kadapa", 78.772, 14.510), "RDP": ("Durgapur", 87.243, 23.622),
    "KQH": ("Ajmer (Kishangarh)", 74.818, 26.601), "JGB": ("Jagdalpur", 82.037, 19.074), "IXU": ("Aurangabad", 75.398, 19.863),
    "NMI": ("Navi Mumbai", 73.070, 18.990), "HDO": ("Ghaziabad (Hindon)", 77.346, 28.704),
    # Noida International Airport, Jewar: commercial operations from 15 Jun 2026 (All India Radio). Coordinates as in
    # data/infra.json. No route is listed: no fetched schedule source is available.
    "DXN": ("Noida (Jewar)", 77.61, 28.17),
}
# Airports dropped entirely: no commercial flights / closed (see module docstring)
DEAD_AIRPORTS = {"KBK", "RAJ"}
# OpenFlights airline ids (airlines.dat column 0) of carriers that have ceased operations. airlines.dat still flags all
# three as active ("Y"), so the list is kept by hand: Jet Airways, Air Sahara/JetLite/JetKonnect (S2), Go Air/Go First.
DEFUNCT = {"3000": "Jet Airways (9W)", "241": "Air Sahara / JetLite / JetKonnect (S2)", "2575": "Go Air / Go First (G8)"}
# routes started since 2014 (pairs), hand-compiled from airline schedules (approx. 2025); src = "curated"
NEW_PAIRS = [
    *[("GOX", h) for h in ("DEL", "BOM", "BLR", "HYD", "AMD", "PNQ")], ("AYJ", "DEL"), ("AYJ", "BOM"), ("AYJ", "AMD"), ("AYJ", "BLR"),
    ("DGH", "DEL"), ("DGH", "CCU"), ("DGH", "BLR"), ("RQY", "BLR"), ("RQY", "HYD"), ("RQY", "GOI"),
    *[("HSR", h) for h in ("DEL", "BOM", "BLR", "HYD", "PNQ")], ("HGI", "DEL"), ("HGI", "CCU"), ("HGI", "GAU"),
    *[("DBR", h) for h in ("DEL", "BOM", "BLR", "HYD", "CCU")], ("JRG", "DEL"), ("JRG", "BLR"), ("JRG", "HYD"), ("JRG", "CCU"),
    ("BEK", "BOM"), ("BEK", "BLR"), ("GBI", "BLR"), ("KJB", "BLR"), ("KJB", "MAA"), ("AIP", "DEL"), ("AIP", "BOM"),
    ("GAY", "DEL"), ("GAY", "CCU"), ("PGH", "DEL"), ("JRH", "CCU"), ("JRH", "DEL"), ("IXI", "CCU"), ("IXI", "GAU"),
    ("SAG", "DEL"), ("SAG", "BLR"), ("SAG", "HYD"), ("SAG", "MAA"), ("JSA", "DEL"), ("JSA", "BOM"), ("TCR", "MAA"), ("TCR", "BLR"),
    ("IXK", "BOM"), ("SXV", "BLR"), ("SXV", "HYD"), ("CDP", "HYD"), ("CDP", "MAA"), ("RDP", "DEL"), ("RDP", "BLR"),
    ("KQH", "HYD"), ("KQH", "BOM"), ("JGB", "RPR"), ("JGB", "HYD"), ("IXU", "DEL"), ("IXU", "BOM"), ("IXU", "HYD"), ("IXU", "BLR"),
    ("NMI", "DEL"), ("NMI", "BLR"), ("NMI", "HYD"), ("NMI", "GOI"), ("HDO", "BLR"), ("HDO", "GOI"),
    # hub links to state capitals / big cities that the 2014 snapshot lacks
    *[("BLR", x) for x in ("LKO", "PAT", "VNS", "IXR", "GAU", "IXB", "BBI", "RPR", "IDR", "NAG", "JAI", "IXZ", "VTZ", "CCJ", "IXC", "SXR", "ATQ", "UDR", "BHO", "IXM", "TRZ", "VGA", "TIR", "RJA")],
    *[("HYD", x) for x in ("LKO", "PAT", "VNS", "IXR", "GAU", "BBI", "RPR", "IDR", "NAG", "JAI", "VTZ", "COK", "TRV", "GOI", "IXZ", "IXM", "TIR", "VGA", "RJA", "CJB")],
    *[("BOM", x) for x in ("IXR", "BBI", "RPR", "VNS", "GOP", "IXJ", "SXR", "IXL", "DED", "IXB", "GWL", "JLR", "IXD", "TRV", "IXE", "IXZ")],
    *[("DEL", x) for x in ("IXZ", "COK", "TRV", "IXM", "CJB", "TIR", "VGA", "RJA", "IXE", "HBX", "IXG", "AJL", "IMF", "IXA", "DIB", "SHL", "DMU", "JGA", "BHJ", "PBD", "DIU", "HJR", "IXD", "GOP", "JLR", "GWL", "BDQ", "STV", "KUU", "DHM", "LUH")],
    *[("CCU", x) for x in ("IXZ", "IXR", "BBI", "RPR", "PAT", "VNS", "LKO", "AMD", "PNQ", "GOI", "COK", "IXA", "IMF", "AJL", "DIB", "SHL", "DMU", "IXS", "IXB", "GAU")],
    *[("MAA", x) for x in ("IXZ", "BBI", "CCJ", "IXM", "TRZ", "TRV", "COK", "CJB", "VTZ", "VGA", "TIR", "RJA", "GAU", "PAT", "IXR", "LKO", "JAI", "AMD", "PNQ", "GOI")],
    ("AMD", "PNQ"), ("AMD", "GOI"), ("AMD", "JAI"), ("AMD", "IDR"), ("AMD", "LKO"), ("AMD", "VNS"), ("AMD", "PAT"), ("AMD", "GAU"),
    ("PNQ", "NAG"), ("PNQ", "GOI"), ("PNQ", "JAI"), ("PNQ", "IDR"), ("PNQ", "LKO"), ("PNQ", "PAT"), ("PNQ", "VNS"), ("PNQ", "BBI"),
    ("GAU", "AJL"), ("GAU", "IMF"), ("GAU", "IXA"), ("GAU", "DIB"), ("GAU", "SHL"), ("GAU", "DMU"), ("GAU", "IXS"), ("GAU", "IXB"),
    ("IXL", "SXR"), ("IXL", "IXJ"), ("IXL", "IXC"), ("SXR", "IXJ"), ("SXR", "IXC"), ("SXR", "ATQ"),
]


def fetch():
    os.makedirs(CACHE, exist_ok=True)
    for f in ("routes.dat", "airports.dat", "airlines.dat"):
        p = os.path.join(CACHE, "of_" + f)
        if not os.path.exists(p):
            urllib.request.urlretrieve(OF + f, p)


def short(name):
    for a, b in (("Chhatrapati Shivaji International", "Mumbai"), ("Indira Gandhi International", "Delhi"), ("Kempegowda International", "Bengaluru"),
                 ("Netaji Subhash Chandra Bose International", "Kolkata"), ("Chennai International", "Chennai"), ("Rajiv Gandhi International", "Hyderabad")):
        if a in name:
            return b
    return None


def main():
    fetch()
    ap = {}
    for r in csv.reader(open(os.path.join(CACHE, "of_airports.dat"), encoding="utf-8")):
        if r[3] == "India" and r[4] not in ("", "\\N"):
            ap[r[4]] = (short(r[1]) or r[2], float(r[7]), float(r[6]))
    # friendlier city names
    rename = {"Madras": "Chennai", "Bangalore": "Bengaluru", "Baroda": "Vadodara", "Patina": "Patna", "Ludhiaha": "Ludhiana", "Tirupeti": "Tirupati",
              "Vishakhapatnam": "Visakhapatnam", "Bhaunagar": "Bhavnagar", "Allahabad": "Prayagraj", "Gurgaon": "Gurugram", "Calicut": "Kozhikode",
              "Tiruchirappalli": "Tiruchirappalli", "Dehra Dun": "Dehradun", "Mohanbari": "Dibrugarh", "Kulu": "Kullu", "Aizwal": "Aizawl",
              "Agatti Island": "Agatti", "Kangra": "Dharamshala (Kangra)", "Belgaum": "Belagavi", "Hubli": "Hubballi", "Mysore": "Mysuru", "Aurangabad": "Chh. Sambhajinagar"}
    ap = {k: (rename.get(v[0], v[0]), v[1], v[2]) for k, v in ap.items()}
    for k, v in NEW_AIRPORTS.items():
        ap.setdefault(k, (rename.get(v[0], v[0]), v[1], v[2]))
    for k in DEAD_AIRPORTS:
        ap.pop(k, None)
    inactive = {r[0] for r in csv.reader(open(os.path.join(CACHE, "of_airlines.dat"), encoding="utf-8")) if r[7] == "N"}
    carriers, seen = defaultdict(set), set()
    for r in csv.reader(open(os.path.join(CACHE, "of_routes.dat"), encoding="utf-8")):
        if r[2] in ap and r[4] in ap and r[2] != r[4]:
            p = tuple(sorted((r[2], r[4])))
            seen.add(p)
            if r[1] not in DEFUNCT and r[1] not in inactive:
                carriers[p].add(r[1])
    pairs = {p: len(c) for p, c in carriers.items() if c}  # distinct operating airlines per pair
    src = {p: "openflights" for p in pairs}
    dropped = sorted(seen - set(pairs))
    added = 0
    for a, b in NEW_PAIRS:
        p = tuple(sorted((a, b)))
        if p not in pairs and a in ap and b in ap:
            pairs[p] = 1; src[p] = "curated"; added += 1
    routes = [r for r in json.load(open(os.path.join(ROOT, "data", "routes.json"))) if r["kind"] == "rail"]
    for name, status, pts in EXPRESSWAYS:
        rid = "exp-" + re.sub(r"-+", "-", "".join(ch if ch.isalnum() else "-" for ch in name.lower().split(" (")[0])).strip("-")
        routes.append({"id": rid, "kind": "expressway", "name": name, "status": status, "cities": [], "path": [list(p) for p in pts]})
    for (a, b), t in sorted(pairs.items(), key=lambda kv: -kv[1]):
        na, la, pa = ap[a]; nb, lb, pb = ap[b]
        routes.append({"id": f"air-{a}-{b}".lower(), "kind": "air", "name": f"{na} – {nb}", "cities": [], "t": t,
                       "path": [[round(la, 3), round(pa, 3)], [round(lb, 3), round(pb, 3)]], "airports": [a, b],
                       "src": src[(a, b)]})
    json.dump(routes, open(os.path.join(ROOT, "data", "routes.json"), "w"), ensure_ascii=False, indent=1)
    print(f"expressways {len(EXPRESSWAYS)}, air routes {len(pairs)} ({len(pairs) - added} OpenFlights, {added} curated), "
          f"airports {len({x for p in pairs for x in p})}, weight sum {sum(v for p, v in pairs.items() if src[p] == 'openflights')}")
    print(f"OpenFlights pairs dropped (defunct carriers only): {len(dropped)} {dropped}")


if __name__ == "__main__":
    main()
