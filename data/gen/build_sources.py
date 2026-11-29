"""Write data/sources.json (SourceInfo[], src/core/types.ts): every dataset used in the app, with its vintage.
Run: python3 data/gen/build_sources.py"""
import json, os

OUT = os.path.join(os.path.dirname(__file__), "..", "sources.json")

S = [
    # ---------------- maps / geography (pipeline/)
    ("State and UT boundaries (map, state borders)", "DataMeet India community, datameet/maps States/Admin2",
     "Post-2020 (36 states/UTs; J&K and Ladakh split 2019, DNH and DD merged Jan 2020); official depiction of India's borders",
     "https://github.com/datameet/maps", "CC BY 4.0"),
    ("District boundaries (map, district borders, per-hex district)",
     "OpenStreetMap admin_level=5 districts, packaged with GoI-depiction border patches by the vardhan-maps npm package v0.21.0",
     "Nov 2026 snapshot (787 districts with polygons; 791 districts listed incl. 4 point-only)", "https://www.npmjs.com/package/vardhan-maps",
     "ODbL 1.0, (c) OpenStreetMap contributors"),
    ("Rivers, lakes, coastline, neighbouring countries, minor islands",
     "Natural Earth 1:10m (nvkelso/natural-earth-vector)", "v5.1.2 data (repository master 5.2.0-pre, accessed Nov 2026)",
     "https://www.naturalearthdata.com/", "Public domain"),
    ("Elevation and bathymetry (terrain, hills, mountains, coast depth)",
     "AWS Terrain Tiles (Mapzen terrarium, zoom 7) built from SRTM (NASA), GMTED2010 (USGS), ETOPO1 (NOAA) and others",
     "SRTM 2000 acquisition; GMTED2010; ETOPO1 2009; tiles accessed Nov 2026",
     "https://registry.opendata.aws/terrain-tiles/", "Free with attribution to the underlying sources"),
    ("Terrain classes and climate regions", "India Civ pipeline (rule-based from elevation plus hand-drawn regions)",
     "Generated Nov 2026", None, "Project license"),
    # ---------------- districts (data/districts.json)
    ("District list, current names, formation year and parent district",
     "OSM district set (above), state gazette notifications, and FLAME University 'India State Stories' district change tables (via yashveeeeeeer/india-geodata)",
     "Changes through 2025 (Rajasthan Dec 2024, Karnataka/Goa/Gujarat/AP 2025, Delhi 2025); list as of Nov 2026",
     "https://github.com/yashveeeeeeer/india-geodata", "CC0 (change tables)"),
    ("District headquarters coordinates", "datta07/INDIAN-SHAPEFILES district and sub-district HQ points; manual gazetteer coordinates for newer HQs",
     "2011-2019 HQ layer; manual points 2026", "https://github.com/datta07/INDIAN-SHAPEFILES", None),
    ("District population, sex ratio, literacy, SC/ST, urban share, households, workers, area/density (census2011)",
     "Census of India 2011, Primary Census Abstract (district Total/Urban rows; scraped by pigshell/india-census-2011)",
     "Census 2011 (reference date 1 March 2011; 640 districts)", "https://censusindia.gov.in/", "Government of India open data"),
    ("District religion shares (census2011.religion)", "Census of India 2011, religion table C-1 (district cut mirrored as india-districts-census-2011.csv)",
     "Census 2011", "https://censusindia.gov.in/", "Government of India open data"),
    ("District health and household indicators (nfhs5)",
     "National Family Health Survey NFHS-5 district factsheets, IIPS / MoHFW (parsed by jvargh7/nfhs5_factsheets)",
     "Fieldwork 2019-21 (phase 1 2019-20, phase 2 2020-21); 707 districts of that time",
     "http://rchiips.org/nfhs/", "Government of India open data"),
    ("District area (areaKm2)", "Computed from the OSM district polygons (current extent); Census 2011 area for point-only districts",
     "Nov 2026 boundaries / Census 2011", None, None),
    ("District notes, main crops and industries", "Curated by India Civ from general references (state agriculture and industry departments, GI registry, district gazetteers)",
     "Compiled Nov 2026", None, "Original wording, project license"),
    # ---------------- states (data/states.json)
    ("State population, literacy, sex ratio, urban share (states.json)", "Census of India 2011 (AP/TG and J&K/Ladakh splits reconstructed)",
     "Census 2011", "https://censusindia.gov.in/", "Government of India open data"),
    ("State population estimates (populationEst2024)", "MoHFW / National Commission on Population, Population Projections for India and States 2011-2036 (rough)",
     "Projection for 2024 (report published 2020)", None, None),
    ("State GSDP (gsdpUsdBn)", "MoSPI state-wise GSDP at current prices; RBI Handbook of Statistics on Indian States; state economic surveys",
     "2023-24 (converted at about Rs 83 per US$)", "https://mospi.gov.in/", None),
    ("State rainfall (rainfallMm)", "India Meteorological Department normal annual rainfall by state / subdivision",
     "IMD normals (1971-2020 period)", "https://mausam.imd.gov.in/", None),
    ("Languages (states.json, culture.json)", "Census of India 2011 language tables (Statement 1, C-16)", "Census 2011", "https://censusindia.gov.in/", None),
    ("Religion shares by state (culture.json)", "Census of India 2011 religion tables (C-1)", "Census 2011", "https://censusindia.gov.in/", None),
    # ---------------- cities
    ('City populations (cities.json population)', 'Census of India 2011 urban agglomeration / city totals (curated list; Kolkata UA corrected to 14,057,991 per Census table A-4)',
     'Census 2011', 'https://censusindia.gov.in/', None),
    ('City yields: worker counts (cities.json workers, counts.food/production/science/culture, districts, ranks, peers)', 'Census of India 2011 B-series tables of workers by industrial category (NIC-2008 sections; main + marginal workers), 640 districts, as collated by Mint Research (mint-data/district-level-workers-data-census-2011, all-workers-2011.csv). City = its home Census 2011 district(s), see pipeline/city_area.py',
     'Census 2011 (fetched Nov 2026; censusindia.gov.in itself was unreachable)', 'https://github.com/mint-data/district-level-workers-data-census-2011', 'Census of India data (Government of India); attribute Census 2011 and Mint Research'),
    ('City yields: Gold, economy estimate (cities.json counts.gold, gsdpEst)', 'RBI Handbook of Statistics on Indian States, Gross State Domestic Product (Rs crore), as extracted to CSV in yashwardhan-chauhan/Economic-Performance-Benchmarking-of-Indian-States (domestic_product.csv); city estimate = state GSDP x city district(s) share of state population (Census 2011). No GSDP rows for Ladakh, Lakshadweep, DNH&DD',
     'GSDP 2023-24; population Census 2011', 'https://github.com/yashwardhan-chauhan/Economic-Performance-Benchmarking-of-Indian-States', "RBI publication (Government of India); estimate is this project's"),
    ('City yields: Faith, places of worship (cities.json counts.faith)', "Overture Maps Foundation Places theme: places whose taxonomy hierarchy contains place_of_worship, confidence >= 0.5, assigned to Census 2011 districts via the map's district hexes (pipeline/fetch_overture_worship.py)",
     'Release 2026-11-18.0', 'https://docs.overturemaps.org/guides/places/', 'CDLA-Permissive-2.0 (Overture Places; includes data from Meta, Microsoft, Foursquare and OpenStreetMap contributors)'),
    # ---------------- heritage, nature, infrastructure
    ("World Heritage Sites (wonders.json)", "UNESCO World Heritage Centre list for India (44 sites) plus ASI monument records",
     "As of 2025 (Maratha Military Landscapes inscribed July 2025)", "https://whc.unesco.org/en/statesparties/in", None),
    ("Intangible Cultural Heritage (culture.json)", "UNESCO ICH lists, entries for India", "Through the Dec 2025 session (Deepavali)",
     "https://ich.unesco.org/", None),
    ("Tiger reserves (nature.json)", "National Tiger Conservation Authority list of tiger reserves", "As of March 2025 (58 reserves, up to Madhav)",
     "https://ntca.gov.in/", None),
    ("Ramsar sites (nature.json)", "Ramsar Sites Information Service (selection of notable Indian sites)", "As of 2025 (India has more than 90 sites)",
     "https://rsis.ramsar.org/", None),
    ("Biosphere reserves and national parks (nature.json)", "MoEFCC biosphere reserve list; WII ENVIS National Wildlife Database",
     "As of 2025 (UNESCO MAB additions through 2025)", None, None),
    ("Peaks and passes (nature.json)", "Survey of India heights where available; Himalayan Index / standard references", "Survey heights (various)", None, None),
    ("Resources (resources.json)", "Ministry of Coal, Indian Bureau of Mines yearbook, MoPNG/DGH, commodity boards, GI registry",
     "Approximate, 2022-2025 publications", None, None),
    ("Infrastructure (infra.json)", "MoPSW, AAI traffic statistics, CEA installed capacity, CWC dam register, ISRO, Ministry of Education, PPAC",
     "Approximate, 2023-2025 figures; project statuses as of 2025", None, None),
    ("Rail network (railnet.json) and named rail routes", "DataMeet Indian Railways dataset (8,990 stations, 5,208 trains) built into a station-to-station network by pipeline/build_rail.py; lines opened since added by hand (USBRL Katra-Banihal, Bairabi-Sairang, Jiribam-Khongsang, Bogibeel, new Pamban bridge)",
     "Timetable snapshot c. 2015-16 plus openings to 2025; about 64,000 route-km shown vs about 69,000 km official", "https://github.com/datameet/railways", "CC0"),
    ("Expressways (routes.json)", "NHAI / MoRTH and state expressway authorities (UPEIDA, MSRDC); alignments traced through towns and interchanges",
     "Status as of late 2025 (open / partly open / under construction); alignment approximate to a few km", None, None),
    ("Domestic air routes (routes.json)", "OpenFlights route database (domestic pairs between Indian airports) plus routes and airports started since, from airline schedules",
     "OpenFlights snapshot June 2014 + additions approx. 2025", "https://openflights.org/data", "ODbL 1.0 (OpenFlights)"),
    ("History, culture and flavour text (history.json, culture.json, mottos, blurbs)",
     "Curated by India Civ from general references (standard survey histories, NCERT texts, Ministry of Culture, state tourism)",
     "Compiled 2026; dates as conventionally cited", None, "Original wording, project license"),
]

# Merge: other generators (e.g. data/gen/adv_sources.py) append their own entries to sources.json, so keep every
# entry whose dataset name is not one of ours, and replace ours in place (ours first on a fresh file).
mine = {x[0] for x in S}
cur = []
if os.path.exists(OUT):
    with open(OUT, encoding="utf-8") as f:
        cur = json.load(f)
out = []
for dataset, source, vintage, url, lic in S:
    e = {"dataset": dataset, "source": source, "vintage": vintage}
    if url:
        e["url"] = url
    if lic:
        e["license"] = lic
    out.append(e)
others = [e for e in cur if e.get("dataset") not in mine]
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(out + others, f, ensure_ascii=False, indent=1)
    f.write("\n")
print(f"wrote {OUT}: {len(out)} India Civ core/district sources + {len(others)} kept from other generators")
