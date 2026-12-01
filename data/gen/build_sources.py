"""Write data/sources.json (SourceInfo[], src/core/types.ts): every dataset used in the app, with its vintage.
Run: python3 data/gen/build_sources.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shared_figures import INR_PER_USD

OUT = os.path.join(os.path.dirname(__file__), "..", "sources.json")

S = [
    # ---------------- maps / geography (pipeline/)
    ("State and UT boundaries (map, state borders)", "DataMeet India community, datameet/maps States/Admin2",
     "Post-2020 (36 states/UTs; J&K and Ladakh split 2019, DNH and DD merged Jan 2020); official depiction of India's borders",
     "https://github.com/datameet/maps", "CC BY 4.0"),
    ("District boundaries (map, district borders, per-hex district)",
     "OpenStreetMap admin_level=5 districts, packaged with GoI-depiction border patches by the vardhan-maps npm package v0.21.0",
     "Nov 2026 snapshot (787 polygons; 790 districts listed to match the Local Government Directory of 30 Nov 2026, incl. 3 point-only)", "https://www.npmjs.com/package/vardhan-maps",
     "ODbL 1.0, (c) OpenStreetMap contributors. The derived district grid in world.json/districts.json is a derivative database offered under ODbL 1.0. Not Survey of India data; not an official or survey-grade map"),
    ("Official district count (790): Local Government Directory snapshot",
     "Local Government Directory (LGD), Ministry of Panchayati Raj, public lgdws web service (pipeline/fetch_lgd.py)",
     "Read 30 Nov 2026 (790 districts); snapshot in data/provenance/lgd_districts.json", "https://lgdirectory.gov.in/",
     "Government of India open data"),
    ("Rivers, lakes, coastline, neighbouring countries, minor islands",
     "Natural Earth 1:10m (nvkelso/natural-earth-vector)", "v5.1.2 data (repository master 5.2.0-pre, accessed Nov 2026)",
     "https://www.naturalearthdata.com/", "Public domain"),
    ("Elevation and bathymetry (terrain, hills, mountains, coast depth)",
     "AWS Terrain Tiles (Mapzen terrarium, zoom 7). SRTM and GMTED2010 data courtesy of the U.S. Geological Survey; ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration (Tilezen attribution)",
     "SRTM 2000 acquisition; GMTED2010; ETOPO1 2009; tiles accessed Nov 2026",
     "https://github.com/tilezen/joerd/blob/master/docs/attribution.md", "Public-domain sources; attribution required per Tilezen (lines above)"),
    ("Terrain classes and climate regions", "indiaciv pipeline (rule-based from elevation plus hand-drawn regions)",
     "Generated Nov 2026", None, "Project license"),
    # ---------------- districts (data/districts.json)
    ("District list, current names, formation year and parent district",
     "OSM district set (above), state gazette notifications, and FLAME University 'India State Stories' district change tables (via yashveeeeeeer/india-geodata)",
     "Changes through Apr 2026 (Rajasthan Dec 2024; Assam restorations Aug 2023; Karnataka/Goa/Gujarat/AP/Haryana (Hansi) 2025; Delhi 2025; Ladakh Apr 2026); list as of Nov 2026",
     "https://github.com/yashveeeeeeer/india-geodata", "CC BY 4.0 repository; FLAME table terms unverified (metadata: 'Source terms unverified')"),
    ("District headquarters coordinates", "datta07/INDIAN-SHAPEFILES district and sub-district HQ points; manual gazetteer coordinates for newer HQs",
     "2011-2019 HQ layer; manual points 2026", "https://github.com/datta07/INDIAN-SHAPEFILES", "MIT (datta07/INDIAN-SHAPEFILES)"),
    ("District population, sex ratio, literacy, SC/ST, urban share, households, workers, area/density (census2011)",
     "Census of India 2011, Primary Census Abstract (district Total/Urban rows; scraped by pigshell/india-census-2011)",
     "Census 2011 (reference date 1 March 2011; 640 districts)", "https://censusindia.gov.in/", "Census: Government of India publication; pigshell mirror MIT (data unvalidated per its README)"),
    ("District religion shares (census2011.religion)", "Census of India 2011, religion table C-1 (district cut mirrored as india-districts-census-2011.csv)",
     "Census 2011", "https://censusindia.gov.in/", "Government of India publication (district cut from a personal mirror; weak provenance)"),
    ("District health and household indicators (nfhs5)",
     "National Family Health Survey NFHS-5 district factsheets, IIPS / MoHFW (parsed by jvargh7/nfhs5_factsheets)",
     "Fieldwork 2019-21 (phase 1 2019-20, phase 2 2020-21); 707 districts of that time",
     "http://rchiips.org/nfhs/", "IIPS/MoHFW publication; jvargh7 mirror MIT (data unvalidated per its README)"),
    ("District area (areaKm2)", "Computed from the OSM district polygons (current extent); Census 2011 area for point-only districts",
     "Nov 2026 boundaries / Census 2011", None, "Derived from ODbL district geometry (ODbL 1.0)"),
    ("District notes, main crops and industries", "Curated by indiaciv from general references (state agriculture and industry departments, GI registry, district gazetteers)",
     "Compiled Nov 2026", None, "Original wording, project license"),
    # ---------------- states (data/states.json)
    ("State population, literacy, sex ratio, urban share (states.json)", "Census of India 2011 (AP/TG and J&K/Ladakh splits reconstructed)",
     "Census 2011", "https://censusindia.gov.in/", "Government of India publication (no licence stated; attribute the publisher)"),
    ("State population projections (populationProj2025)", "MoHFW / National Commission on Population, Report of the Technical Group on Population Projections 2011-2036 (2020); same values as indicators.json population_2025_proj",
     "Projection for 1 March 2025 (approx., rounded)", "https://files.givewell.org//files/DWDA%202009/Interventions/KMC/India-gov_MoH-Population-Projections_2011-2036.pdf", "Government of India publication (no licence stated; attribute the publisher)"),
    ("State GSDP (gsdpUsdBn)", "NSO (MoSPI) / State DES GSDP at current prices via RBI Handbook of Statistics on Indian States 2025-26 (Table 21); exchange rate from RBI Handbook of Statistics on the Indian Economy 2025-26 (Table 133); same values as indicators.json gsdp_lakh_cr",
     f"2024-25 (Nagaland, Ladakh 2023-24; DNH&DD, Lakshadweep 2023-24 estimates); converted at Rs {INR_PER_USD} per US$, the FY2024-25 average used everywhere", "https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=Handbook+of+Statistics+on+Indian+States", "Government of India publication (no licence stated; attribute the publisher)"),
    ("State rainfall (rainfallMm)", "India Meteorological Department normal annual rainfall by state / subdivision",
     "IMD normals (1971-2020 period)", "https://mausam.imd.gov.in/", "Government of India publication (no licence stated; attribute the publisher)"),
    ("Languages (states.json, culture.json)", "Census of India 2011 language tables (Statement 1, C-16)", "Census 2011", "https://censusindia.gov.in/", "Government of India publication (no licence stated; attribute the publisher)"),
    ("Religion shares by state (culture.json)", "Census of India 2011 religion tables (C-1)", "Census 2011", "https://censusindia.gov.in/", "Government of India publication (no licence stated; attribute the publisher)"),
    # ---------------- cities
    ('City populations (cities.json population)', 'Census of India 2011 urban agglomeration / city totals (curated list; Kolkata UA corrected to 14,057,991 per Census table A-4)',
     'Census 2011', 'https://censusindia.gov.in/', 'Government of India publication (no licence stated; attribute the publisher)'),
    ('City yields: worker counts (cities.json workers, counts.food/production/science/culture, districts, ranks, peers)', 'Census of India 2011 B-series tables of workers by industrial category (NIC-2008 sections; main + marginal workers), 640 districts, as collated by Mint Research (mint-data/district-level-workers-data-census-2011, all-workers-2011.csv). City = its home Census 2011 district(s), see pipeline/city_area.py',
     'Census 2011 (fetched Nov 2026; censusindia.gov.in itself was unreachable)', 'https://github.com/mint-data/district-level-workers-data-census-2011', 'Census of India data (Government of India); attribute Census 2011 and Mint Research'),
    ('City yields: Gold, economy estimate (cities.json counts.gold, gsdpEst)', 'RBI Handbook of Statistics on Indian States, Gross State Domestic Product (Rs crore), as extracted to CSV in yashwardhan-chauhan/Economic-Performance-Benchmarking-of-Indian-States (domestic_product.csv); city estimate = state GSDP x city district(s) share of state population (Census 2011). No GSDP rows for Ladakh, Lakshadweep, DNH&DD',
     'GSDP 2023-24; population Census 2011', 'https://github.com/yashwardhan-chauhan/Economic-Performance-Benchmarking-of-Indian-States', "RBI publication (Government of India); estimate is this project's"),
    ('City yields: Faith, places of worship (cities.json counts.faith)', "Overture Maps Foundation Places theme: places whose taxonomy hierarchy contains place_of_worship, confidence >= 0.5, assigned to Census 2011 districts via the map's district hexes (pipeline/fetch_overture_worship.py)",
     'Release 2026-11-18.0', 'https://docs.overturemaps.org/guides/places/', 'CDLA-Permissive-2.0 (Overture Places; includes data from Meta, Microsoft, Foursquare and OpenStreetMap contributors)'),
    # ---------------- heritage, nature, infrastructure
    ("World Heritage Sites (wonders.json)", "UNESCO World Heritage Centre list for India (45 properties) plus ASI monument records",
     "As of Jul 2026 (Sarnath inscribed 25 Jul 2026)", "https://whc.unesco.org/en/statesparties/in",
     "Facts only (names, dates, places); every blurb is original wording. No WHC text, images or feeds are republished: WHC terms require prior written authorisation for that"),
    ("Intangible Cultural Heritage (culture.json)", "UNESCO ICH lists, entries for India", "Through the Dec 2025 session (Deepavali); the 21st Committee (30 Nov - 5 Dec 2026) may add entries",
     "https://ich.unesco.org/", "Facts only; original wording"),
    ("Tiger reserves (nature.json)", "National Tiger Conservation Authority list of tiger reserves; areas checked against the Wikipedia 'Tiger reserves of India' table (citing NTCA)", "As of March 2025 (58 reserves, up to Madhav); areas corrected Nov 2026",
     "https://ntca.gov.in/", "Government of India publication (attribute NTCA)"),
    ("Ramsar sites (nature.json)", "Ramsar Sites Information Service (selection of notable Indian sites)", "Selection of 28; India has 103 sites as of 15 Oct 2026 (aggregator count, not confirmed on RSIS)",
     "https://rsis.ramsar.org/", "Facts only; licence page not checked"),
    ("Biosphere reserves and national parks (nature.json)", "MoEFCC biosphere reserve list; WII ENVIS National Wildlife Database",
     "As of 2025 (UNESCO MAB additions through 2025)", None, "Government of India publication (no licence stated; attribute the publisher)"),
    ("Peaks and passes (nature.json)", "Survey of India heights where available; Himalayan Index / standard references", "Survey heights (various)", None, "Facts only"),
    ("Resources (resources.json)", "Ministry of Coal, Indian Bureau of Mines yearbook, MoPNG/DGH, commodity boards, GI registry",
     "Approximate, 2022-2025 publications", None, "Government of India publication (no licence stated; attribute the publisher)"),
    ("Infrastructure (infra.json)", "MoPSW, AAI traffic statistics, CEA installed capacity, CWC dam register, ISRO, Ministry of Education, PPAC",
     "Approximate, 2023-2025 figures; project statuses as of 2025 (Noida/Jewar airport operating since 15 Jun 2026)", None, "Government of India publication (no licence stated; attribute the publisher)"),
    ("Rail network (railnet.json) and named rail routes", "DataMeet Indian Railways dataset (8,990 stations, 5,208 trains) built into a station-to-station network by pipeline/build_rail.py; lines opened since added by hand (USBRL Katra-Banihal, Bairabi-Sairang, Jiribam-Khongsang, Bogibeel, new Pamban bridge)",
     "Timetable snapshot c. 2015-16 plus openings to 2025; about 68,000 route-km shown vs 70,142 broad-gauge route-km official (PIB, Apr 2026)", "https://github.com/datameet/railways", "CC0"),
    ("Rail: Dedicated Freight Corridors and track not in the timetable (railnet.json, OpenStreetMap)",
     "OpenStreetMap railway=rail ways from the Geofabrik India extract (pipeline/extract_osm.py, build_rail.py): the Eastern and Western Dedicated Freight Corridors (operator DFCCIL), and main/branch track more than ~2 km from any timetable line",
     "OSM data of 29 Nov 2026; about 2,280 km of DFC track and 3,900 km of other track drawn", "https://download.geofabrik.de/asia/india.html",
     "ODbL 1.0, (c) OpenStreetMap contributors"),
    ("Highways and main roads (roadnet.json)",
     "OpenStreetMap highway=motorway/trunk/primary/secondary from the Geofabrik India extract (pipeline/extract_osm.py, build_roads.py): National Highways (motorway, trunk or an NH ref), State Highways (an SH ref or primary), major district roads (secondary)",
     "OSM data of 29 Nov 2026; simplified to 250-500 m; about 138,000 km of NH, 140,000 km of SH and 168,000 km of major district roads as mapped in OSM (official NH network about 146,000 km)",
     "https://download.geofabrik.de/asia/india.html", "ODbL 1.0, (c) OpenStreetMap contributors"),
    ("Expressways (routes.json)", "NHAI / MoRTH and state expressway authorities (UPEIDA, MSRDC); alignments traced through towns and interchanges",
     "Status as of late 2025 (open / partly open / under construction), with Ganga (29 Apr 2026) and Delhi-Dehradun (14 Apr 2026) marked open; alignment approximate to a few km", None, "Government of India publication (no licence stated; attribute the publisher); alignments original tracing"),
    ("Domestic air routes (routes.json)", "OpenFlights 2014 plus curated additions: OpenFlights route database (domestic pairs, src=openflights; pairs flown only by defunct carriers dropped) plus hand-curated pairs for airports and links started since (src=curated, not verified against a schedule). Not DGCA data",
     "OpenFlights routes frozen June 2014; curated additions approx. 2025; Noida/Jewar (Jun 2026) listed without routes", "https://openflights.org/data", "ODbL 1.0 / DbCL (OpenFlights); curated pairs: project"),
    ("History, culture and flavour text (history.json, culture.json, mottos, blurbs)",
     "Curated by indiaciv from general references (standard survey histories, NCERT texts, Ministry of Culture, state tourism)",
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
# datasets renamed here; drop the old names so they do not linger as 'other generators' entries
RETIRED = {"District list and official district count (790)", "Official district count (790) and LGD district list", "State population estimates (populationEst2024)", "City population estimates (populationEst)", "Metro GDP estimates (gdpUsdBn)"}
others = [e for e in cur if e.get("dataset") not in mine and e.get("dataset") not in RETIRED]
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(out + others, f, ensure_ascii=False, indent=1)
    f.write("\n")
print(f"wrote {OUT}: {len(out)} indiaciv core/district sources + {len(others)} kept from other generators")
