#!/usr/bin/env python3
"""Build data/hazards.json — rough, simplified hazard-zone polygons ([lon, lat], CCW, open
rings, 10–40 vertices) and ~45 notable disasters. Polygons are hand-traced generalisations
of BIS seismic zoning, IMD cyclone/heat climatology, RBA flood-prone areas, drought-prone
area programme regions and GSI landslide susceptibility — illustrative, not for planning."""
import math
from adv_common import dump, ccw

def P(s):
    pts = [tuple(float(x) for x in p.split(",")) for p in s.split()]
    return [[round(x, 3), round(y, 3)] for x, y in pts]

def densify(poly, n=10):
    poly = [list(p) for p in poly]
    while len(poly) < n:  # split the longest edge
        i = max(range(len(poly)), key=lambda i: math.dist(poly[i], poly[(i + 1) % len(poly)]))
        a, b = poly[i], poly[(i + 1) % len(poly)]
        poly.insert(i + 1, [round((a[0] + b[0]) / 2, 3), round((a[1] + b[1]) / 2, 3)])
    return poly

def strip(coast, width):
    """Polygon from a coastline polyline plus an inland offset (land on the right-hand side)."""
    inner = []
    for i, (x, y) in enumerate(coast):
        a = coast[max(i - 1, 0)]; b = coast[min(i + 1, len(coast) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1
        nx, ny = dy / L, -dx / L  # right-hand normal
        inner.append([round(x + nx * width, 3), round(y + ny * width, 3)])
    return [list(p) for p in coast] + inner[::-1]

Z = []
def zone(id, kind, label, sev, poly):
    Z.append(dict(id=id, kind=kind, label=label, severity=sev, polygon=ccw(densify(poly))))

# --- Earthquake (BIS IS 1893:2016 zones V and IV, generalised)
zone("eq-v-western-himalaya", "earthquake", "Seismic Zone V — Kashmir, Himachal & Uttarakhand Himalaya", 5, P("""
73.8,33.2 73.9,34.6 75.0,34.9 76.3,34.5 77.0,33.6 77.8,32.7 78.6,31.8 79.4,31.0 80.2,30.6 81.0,30.2
80.9,29.4 80.1,29.3 79.3,29.6 78.4,30.0 77.6,30.6 76.9,31.2 76.2,31.9 75.6,32.4 75.0,32.8 74.3,33.0"""))
zone("eq-v-northeast", "earthquake", "Seismic Zone V — Northeast India", 5, P("""
89.8,25.8 89.9,26.4 91.0,26.8 92.0,26.9 93.5,27.6 94.5,28.3 95.5,28.9 96.3,29.4 97.3,28.3 97.0,27.4
95.6,26.8 95.2,26.0 94.6,25.3 94.5,24.2 93.8,23.2 93.3,22.2 92.6,21.9 92.3,23.0 91.6,22.9 91.2,23.5
91.4,24.2 90.4,25.2 89.9,25.3"""))
zone("eq-v-kutch", "earthquake", "Seismic Zone V — Kutch", 5, P("""
68.2,23.6 68.6,24.3 69.5,24.4 70.4,24.4 71.2,24.6 71.4,24.0 70.9,23.3 70.3,22.9 69.6,22.8 68.9,22.9 68.4,23.2"""))
zone("eq-v-north-bihar", "earthquake", "Seismic Zone V — North Bihar (Nepal border)", 5, P("""
84.0,27.3 84.6,27.4 85.4,26.9 86.2,26.6 87.0,26.5 88.0,26.5 88.1,26.0 87.2,25.7 86.3,25.8 85.4,25.9 84.6,26.3 84.0,26.6"""))
zone("eq-v-andaman", "earthquake", "Seismic Zone V — Andaman & Nicobar Islands", 5, P("""
92.2,13.8 93.2,13.8 93.4,12.0 93.1,10.6 93.6,9.2 94.0,7.8 94.0,6.6 93.4,6.6 92.9,7.5 92.5,9.0 92.4,10.5 92.2,12.0"""))
zone("eq-iv-indo-gangetic", "earthquake", "Seismic Zone IV — Himalayan foothills & Indo-Gangetic plain (incl. Delhi)", 4, P("""
74.5,32.4 75.4,32.3 76.2,31.6 77.2,30.8 78.2,29.9 79.4,29.2 80.6,28.8 81.6,28.3 83.0,27.5 84.0,27.2
84.2,26.6 85.4,25.7 86.6,25.4 88.1,25.8 88.8,26.3 89.8,26.4 89.7,25.6 88.6,25.2 87.5,24.8 86.4,24.9
85.0,25.2 83.6,25.6 82.2,26.2 80.8,26.8 79.6,27.4 78.4,28.0 77.4,28.0 76.6,28.6 75.6,29.4 74.6,30.2
74.0,31.0 74.2,31.9"""))
zone("eq-iv-ladakh", "earthquake", "Seismic Zone IV — Ladakh", 4, P("""
75.6,34.6 76.4,35.4 77.8,35.6 79.0,35.0 79.4,34.0 78.9,32.9 78.2,32.6 77.4,33.2 76.6,34.0"""))
zone("eq-iv-koyna", "earthquake", "Seismic Zone IV — Koyna–Warna (Maharashtra)", 4, P("""
73.2,18.6 74.2,18.4 74.3,17.4 73.9,16.8 73.3,16.9 73.1,17.6"""))

# --- Cyclone (coastal belts; IMD/NDMA cyclone hazard proneness, generalised)
zone("cy-bay-north", "cyclone", "Very high cyclone & storm-surge risk — West Bengal, Odisha & north Andhra coast", 5, strip(P("""
89.0,21.7 88.2,21.6 87.5,21.6 86.9,21.2 86.8,20.6 86.4,20.0 85.8,19.7 85.1,19.3 84.6,18.9 84.0,18.2
83.3,17.6 82.4,16.9 82.3,16.5"""), 0.7))
zone("cy-bay-south", "cyclone", "High cyclone risk — south Andhra & Tamil Nadu coast", 4, strip(P("""
82.3,16.5 81.3,16.3 80.9,15.8 80.2,15.2 80.1,14.0 80.3,13.0 79.9,12.0 79.8,11.2 79.8,10.3 79.2,10.0
79.0,9.2 78.2,8.8 77.6,8.1"""), 0.6))
zone("cy-arabian-gujarat", "cyclone", "High cyclone risk — Gujarat coast (Saurashtra & Kutch)", 4, strip(P("""
72.3,22.2 72.2,21.6 71.6,20.8 70.4,20.8 69.4,21.6 69.0,22.4 68.9,22.9 68.4,23.4"""), 0.5))
zone("cy-arabian-konkan-malabar", "cyclone", "Moderate cyclone risk — Konkan, Goa, Karnataka & Kerala coast", 3, strip(P("""
77.5,8.1 76.9,8.6 76.3,9.6 76.0,10.6 75.6,11.6 75.0,12.9 74.6,14.0 74.1,15.0 73.6,16.3 73.1,17.6
72.8,18.9 72.8,20.0"""), 0.4))

# --- Flood (Rashtriya Barh Ayog flood-prone areas, generalised)
zone("fl-brahmaputra", "flood", "Brahmaputra valley flood plains (Assam)", 5, P("""
89.8,26.0 89.9,26.5 91.0,26.7 92.0,26.9 93.0,27.0 94.0,27.4 95.0,27.9 95.8,27.9 95.6,27.4 94.6,26.9
93.8,26.4 92.8,26.1 92.0,25.9 91.0,25.9 90.2,25.8"""))
zone("fl-ganga-kosi", "flood", "Ganga–Ghaghara–Gandak–Kosi plains (east UP & north Bihar)", 5, P("""
82.5,27.4 83.5,27.4 84.6,27.2 85.6,26.8 86.6,26.6 87.6,26.5 88.2,26.2 88.0,25.3 87.0,25.2 86.0,25.3
85.0,25.5 84.0,25.6 83.0,25.9 82.3,26.4"""))
zone("fl-bengal-delta", "flood", "Lower Ganga–Hooghly delta (West Bengal)", 4, P("""
87.6,24.6 88.6,24.4 88.9,23.0 88.9,22.0 88.0,21.8 87.4,22.4 87.5,23.4"""))
zone("fl-mahanadi-delta", "flood", "Mahanadi–Brahmani–Baitarani delta (Odisha)", 4, P("""
85.0,20.8 85.8,20.9 86.6,20.9 87.0,20.6 86.7,20.0 86.1,19.8 85.6,19.9 85.2,20.2"""))
zone("fl-godavari-krishna", "flood", "Godavari–Krishna delta (Andhra Pradesh)", 3, P("""
80.8,16.9 82.3,17.0 82.3,16.4 81.4,16.0 80.9,15.7 80.5,16.0"""))

# --- Drought (Drought Prone Areas / Desert Development Programme regions, generalised)
zone("dr-thar", "drought", "Arid western Rajasthan (Thar)", 5, P("""
69.5,24.8 70.5,25.5 70.0,26.6 70.4,27.5 71.5,28.2 72.7,29.3 73.5,29.8 74.4,29.6 74.6,28.4 74.4,27.2
73.6,26.2 72.6,25.4 71.2,24.8 70.2,24.6"""))
zone("dr-marathwada", "drought", "Marathwada (Maharashtra)", 4, P("""
75.0,20.4 76.2,20.6 77.4,20.0 77.8,19.3 77.6,18.4 76.8,18.0 75.9,18.0 75.2,18.4 74.8,19.3"""))
zone("dr-north-karnataka", "drought", "North interior Karnataka", 4, P("""
75.0,17.4 76.4,17.6 77.2,17.0 77.0,15.6 76.4,14.6 75.6,14.2 74.9,14.9 74.8,16.2"""))
zone("dr-rayalaseema", "drought", "Rayalaseema (Andhra Pradesh)", 4, P("""
77.2,15.9 78.4,16.0 79.2,15.4 79.4,14.4 79.0,13.4 78.2,13.2 77.4,13.8 77.0,14.8"""))
zone("dr-bundelkhand", "drought", "Bundelkhand (UP–MP)", 4, P("""
78.2,25.9 79.4,26.0 80.6,25.8 81.2,25.2 80.6,24.4 79.6,24.0 78.6,24.2 78.0,25.0"""))

# --- Landslide (GSI national landslide susceptibility, generalised)
zone("ls-western-himalaya", "landslide", "Western Himalaya landslide belt (J&K, Himachal, Uttarakhand)", 5, P("""
74.0,33.0 74.3,34.4 75.5,34.7 76.6,33.8 77.6,32.8 78.6,31.9 79.6,31.0 80.4,30.4 81.0,30.0 80.4,29.1
79.4,29.2 78.4,29.8 77.4,30.4 76.4,31.2 75.6,32.0 74.8,32.5"""))
zone("ls-sikkim-darjeeling", "landslide", "Sikkim–Darjeeling Himalaya", 5, P("""
88.0,26.9 88.0,28.0 88.9,28.1 88.9,27.0 88.5,26.8"""))
zone("ls-northeast-hills", "landslide", "Northeast hill states", 4, P("""
91.5,27.0 93.0,27.6 94.5,28.4 96.0,29.2 97.2,28.2 96.0,27.3 95.2,26.5 94.8,25.2 94.3,23.8 93.5,22.4
92.6,22.2 92.4,23.6 93.0,24.8 93.4,25.8 92.3,26.6"""))
zone("ls-western-ghats", "landslide", "Western Ghats & Konkan escarpment", 4, P("""
73.6,20.8 73.9,20.8 74.0,19.0 74.1,17.5 74.3,16.0 74.7,14.5 75.3,13.2 75.9,12.0 76.6,11.2 77.2,10.0
77.4,9.0 77.2,8.4 76.9,8.6 76.8,9.6 76.2,10.8 75.5,11.8 74.9,13.0 74.3,14.4 73.9,16.0 73.6,17.5
73.4,19.0 73.4,20.6"""))

# --- Heatwave (IMD core heatwave zone, generalised)
zone("hw-core", "heatwave", "IMD core heatwave zone (NW, central & east-central India)", 4, P("""
72.5,30.0 74.5,31.2 76.5,30.8 78.2,29.8 80.2,28.6 82.6,27.4 84.6,27.0 86.4,25.6 87.0,24.0 86.4,22.4
85.0,21.0 83.6,19.0 82.0,17.0 80.6,15.6 79.4,14.6 78.2,15.4 77.4,17.0 76.8,19.0 75.6,20.6 74.2,21.8
72.8,23.0 71.4,24.4 70.4,25.6 70.6,27.4 71.6,28.8"""))

# id | kind | name | year | lat | lon | deaths ('' = none recorded) | blurb
EV = """
kangra-1905|earthquake|Kangra earthquake|1905|32.10|76.30|20000|M7.8 quake that flattened Dharamshala and Kangra.
bihar-nepal-1934|earthquake|Bihar–Nepal earthquake|1934|26.60|86.80|7253|M8.0; India toll shown, ~10,700 including Nepal.
shillong-1897|earthquake|Great Shillong earthquake|1897|25.50|91.00|1542|M8+ quake that reshaped the Shillong Plateau.
assam-tibet-1950|earthquake|Assam–Tibet (Medog) earthquake|1950|28.50|96.50|1526|M8.6, the largest quake recorded on land in India's neighbourhood.
bengal-famine-1943|famine|Bengal famine|1943|22.60|88.40|3000000|Wartime famine; estimates of deaths range 2.1–3 million.
diviseema-1977|cyclone|Andhra Pradesh (Diviseema) cyclone|1977|15.90|81.20|10000|Storm surge swept the Krishna delta; ~10,000 dead (approx.).
morbi-1979|flood|Machchhu-II dam failure (Morbi)|1979|22.82|70.84|1800|Dam burst drowned Morbi town; official toll ~1,800, unofficial far higher.
bhopal-1984|industrial|Bhopal gas tragedy|1984|23.28|77.41|3787|Methyl isocyanate leak at Union Carbide plant; official immediate toll, later estimates 15,000+.
uttarkashi-1991|earthquake|Uttarkashi earthquake|1991|30.78|78.77|768|M6.8 quake in the Garhwal Himalaya.
latur-1993|earthquake|Latur (Killari) earthquake|1993|18.07|76.62|9748|M6.2 shallow quake in the Deccan, a supposedly stable region.
kandla-1998|cyclone|Gujarat (Kandla) cyclone|1998|23.00|70.20|1173|Storm surge struck Kandla port; official toll.
odisha-1999|cyclone|Odisha super cyclone|1999|20.20|86.40|9887|Strongest recorded north Indian Ocean cyclone; storm surge at Ersama.
bhuj-2001|earthquake|Bhuj (Gujarat) earthquake|2001|23.42|70.23|20000|M7.7 quake on Republic Day; ~20,000 dead (approx.).
tsunami-2004|tsunami|Indian Ocean tsunami|2004|10.77|79.84|10749|Sumatra M9.1 quake; worst hit Nagapattinam and the Nicobar Islands.
mumbai-2005|flood|Mumbai deluge|2005|19.07|72.88|1094|944 mm of rain in 24 h at Santacruz; Maharashtra toll.
kashmir-2005|earthquake|Kashmir earthquake|2005|34.08|74.05|1360|M7.6 quake centred in PoK; toll on the Indian side.
kosi-2008|flood|Kosi breach flood|2008|26.12|86.60|527|Embankment breach at Kusaha (Nepal) sent the Kosi into a new course across Bihar.
aila-2009|cyclone|Cyclone Aila|2009|21.90|88.70|140|Breached Sundarbans embankments (approx. India toll).
leh-2010|flood|Leh cloudburst|2010|34.16|77.58|255|Cloudburst-driven mudflows through Leh town.
sikkim-2011|earthquake|Sikkim earthquake|2011|27.72|88.06||M6.9 quake triggering landslides across Sikkim.
kedarnath-2013|flood|Kedarnath / Uttarakhand floods|2013|30.73|79.07|5700|Glacial-lake outburst and cloudbursts during the yatra season; ~5,700 presumed dead.
phailin-2013|cyclone|Cyclone Phailin|2013|19.27|84.86|45|Mass evacuation of ~1 million kept the toll low.
malin-2014|landslide|Malin landslide|2014|19.16|73.69|151|A hillside buried Malin village, Pune district.
kashmir-2014|flood|Kashmir floods|2014|34.08|74.80|280|Jhelum overflowed Srinagar (approx. India toll).
hudhud-2014|cyclone|Cyclone Hudhud|2014|17.70|83.30|120|Direct hit on Visakhapatnam (approx.).
heatwave-2015|heatwave|Andhra–Telangana heatwave|2015|17.00|79.50|2500|Temperatures near 48 °C; ~2,500 deaths nationally (approx.).
chennai-2015|flood|Chennai floods|2015|13.08|80.27|500|Record November–December rain and reservoir releases (approx.).
latur-water-2016|drought|Marathwada drought (Latur water trains)|2016|18.40|76.56||Water was brought to Latur by train after successive failed monsoons.
ockhi-2017|cyclone|Cyclone Ockhi|2017|8.00|77.00|250|Rapid intensification caught fishing boats off Kerala and Tamil Nadu (approx.).
kerala-2018|flood|Kerala floods|2018|9.60|76.50|483|Worst Kerala flood in a century; dozens of dams opened.
fani-2019|cyclone|Cyclone Fani|2019|19.80|85.80|64|Extremely severe cyclone landfall at Puri; Odisha toll.
amphan-2020|cyclone|Super Cyclone Amphan|2020|21.60|88.30|98|Landfall near the Sundarbans during the COVID-19 lockdown.
vizag-gas-2020|industrial|Visakhapatnam styrene gas leak|2020|17.75|83.22|12|Leak at the LG Polymers plant.
pettimudi-2020|landslide|Pettimudi landslide|2020|10.17|77.00|70|Landslide buried tea-estate workers' lines near Munnar.
chamoli-2021|flood|Chamoli (Rishiganga) disaster|2021|30.40|79.70|200|Rock-ice avalanche destroyed two hydro projects (dead and missing, approx.).
tauktae-2021|cyclone|Cyclone Tauktae|2021|20.80|71.10|174|Extremely severe cyclone hit Diu–Saurashtra; includes Barge P305 off Mumbai.
yaas-2021|cyclone|Cyclone Yaas|2021|21.40|86.90|20|Landfall near Dhamra, Odisha (approx.).
joshimath-2023|landslide|Joshimath land subsidence|2023|30.56|79.56||Cracks forced hundreds of families out of the Himalayan town.
biparjoy-2023|cyclone|Cyclone Biparjoy|2023|23.20|68.60|2|Landfall near Jakhau after ~1 lakh people were evacuated.
south-lhonak-2023|flood|South Lhonak GLOF (Teesta)|2023|27.90|88.20|100|Glacial lake outburst washed away the Teesta-III dam (dead and missing, approx.).
himachal-2023|flood|Himachal monsoon floods|2023|31.60|77.10||Record July rain on the Beas and its tributaries caused widespread landslides.
michaung-2023|cyclone|Cyclone Michaung|2023|15.90|80.47||Stalled near Chennai bringing extreme rain before landfall at Bapatla.
wayanad-2024|landslide|Wayanad landslides|2024|11.49|76.14|250|Debris flows destroyed Mundakkai and Chooralmala (toll approx.; dozens more were listed missing).
"""
events = []
for line in EV.strip().splitlines():
    id, kind, name, year, lat, lon, deaths, blurb = line.split("|")
    e = dict(id=id, kind=kind, name=name, year=int(year), lat=float(lat), lon=float(lon))
    if deaths: e["deaths"] = int(deaths)
    e["blurb"] = blurb
    events.append(e)
dump("hazards.json", {"zones": Z, "events": events})
print(len(Z), "zones", len(events), "events")
