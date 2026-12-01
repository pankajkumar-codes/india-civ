#!/usr/bin/env python3
"""Write the advisor-dataset SourceInfo entries into data/sources.json (re-reads the file right before
writing; never removes other generators' entries; replaces its own entries in place, keyed by dataset name)."""
import json, os
P = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "sources.json")
NEW = [
 ("indicators.json: GSDP, per-capita NSDP, sector shares", "NSO (MoSPI) / State DES via RBI Handbook of Statistics on Indian States 2025-26 (Tables 19 and 21, 30 Nov 2026); USD conversion and India GDP from RBI Handbook of Statistics on the Indian Economy 2025-26 (Tables 1 and 133); sector shares approx.", "2024-25 (Nagaland, Ladakh 2023-24; sector shares 2022-23)", "https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=Handbook+of+Statistics+on+Indian+States"),
 ("indicators.json: merchandise exports by state", "DGCI&S / Ministry of Commerce & Industry (NIRYAT); Gujarat FY25 from FIEO via Business Standard", "2023-24 (Gujarat 2024-25)", "https://niryat.gov.in/"),
 ("indicators.json: FDI equity inflows", "DPIIT Quarterly FDI Fact Sheet, April 2000 to March 2026 (top 10 states)", "2025-26", "https://www.dpiit.gov.in/documents/publications"),
 ("indicators.json: GST collections", "GSTN / Ministry of Finance state-wise GST collections", "2023-24", "https://gstcouncil.gov.in/gst-revenue-collection"),
 ("indicators.json: DPIIT-recognised startups", "DPIIT Startup India", "mid-2024", "https://www.startupindia.gov.in/"),
 ("indicators.json: Multidimensional poverty", "NITI Aayog National MPI: A Progress Review 2023", "2019-21", "https://www.niti.gov.in/whats-new/national-multidimentional-poverty-index-2023"),
 ("indicators.json: unemployment, female LFPR", "MoSPI Periodic Labour Force Survey Annual Report 2025", "2025 (Jan-Dec)", "https://mospi.gov.in/"),
 ("indicators.json: monthly per-capita consumption", "MoSPI Household Consumption Expenditure Survey 2023-24, Fact Sheet Statement 7", "2023-24", "https://www.mospi.gov.in/"),
 ("indicators.json: NFHS-6 indicators (TFR, bank account, internet, stunting, institutional births, immunisation)", "MoHFW / IIPS National Family Health Survey 2023-24 (NFHS-6) state fact sheets", "2023-24", "https://rchiips.org/nfhs/"),
 ("indicators.json: NFHS-5 indicators (SRB, clean fuel, anaemia)", "MoHFW / IIPS National Family Health Survey 2019-21 (NFHS-5); the NFHS-6 India and State/UT fact sheets (May 2026) do not report these three", "2019-21 (latest state-level release)", "https://rchiips.org/nfhs/"),
 ("indicators.json: rural tap water", "Ministry of Jal Shakti, Jal Jeevan Mission dashboard", "late 2024", "https://ejalshakti.gov.in/jjmreport/JJMIndia.aspx"),
 ("indicators.json: national highway length", "MoRTH Annual Report", "2023-24", "https://morth.nic.in/"),
 ("indicators.json: railway route length", "Indian Railways Year Book (states); PIB Apr 2026 for the national 70,142 BG route-km", "2022-23 (national total Apr 2026)", "https://indianrailways.gov.in/"),
 ("indicators.json: installed capacity by source", "CEA installed capacity, location-wise state-wise (National Power Portal); MNRE state-wise (location based) installed RE capacity", "31 Oct 2026", "https://npp.gov.in/publishedReports"),
 ("indicators.json: per-capita electricity consumption", "CEA General Review", "2022-23", "https://cea.nic.in/"),
 ("indicators.json: coal production", "Ministry of Coal Provisional Coal Statistics", "2023-24", "https://coal.gov.in/"),
 ("indicators.json: population, density, growth, urban, sex ratios, literacy", "Census of India 2011", "2011", "https://censusindia.gov.in/"),
 ("indicators.json: projected population 2025", "MoHFW Technical Group on Population Projections (2020)", "2025", "https://main.mohfw.gov.in/"),
 ("indicators.json: elderly share", "MoSPI Elderly in India 2021", "2021", "https://mospi.gov.in/"),
 ("indicators.json: GER, college density", "Ministry of Education AISHE Final Report 2023-24 (Tables 4 and 19)", "2023-24", "https://aishe.gov.in/aishe-final-report/"),
 ("indicators.json: IMR, life expectancy", "Registrar General SRS Statistical Report 2024 (Statement 46); SRS Abridged Life Tables 2016-20", "2024 / 2016-20", "https://censusindia.gov.in/"),
 ("indicators.json: UNESCO sites", "UNESCO World Heritage List", "Jul 2026 (45 properties; Sarnath)", "https://whc.unesco.org/en/statesparties/in"),
 ("indicators.json: domestic tourist visits", "Ministry of Tourism, India Tourism Statistics 2024", "2023", "https://tourism.gov.in/"),
 ("indicators.json: forest cover", "Forest Survey of India, India State of Forest Report 2023 (Vol. 1 Table 2.4, Vol. 2 state tables)", "2023", "https://fsi.nic.in/"),
 ("indicators.json: net sown & irrigated area", "Ministry of Agriculture, Land Use Statistics at a Glance", "2019-20", "https://desagri.gov.in/"),
 ("indicators.json: cantonments", "MoD Directorate General Defence Estates", "2023", "https://dgde.gov.in/"),
 ("indicators.json: seismic zones", "BIS IS 1893 (Part 1): 2016 (the 2025 revision was withdrawn in Mar 2026)", "2016", "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2247533&reg=48&lang=2"),
 ("indicators.json: coastline length", "MHA / National Hydrographic Office revised coastline", "2023-24", None),
 ("indicators.json: flood-prone area", "Rashtriya Barh Ayog report", "1980", None),
 ("military.json", "Public sources: MoD annual reports, service websites, Wikipedia-level public listings (city-level locations only)", "2025", None),
 ("hazards.json: zones", "Generalised from BIS seismic map, IMD/NDMA cyclone & heatwave, RBA flood, DPAP/DDP drought, GSI landslide susceptibility", "2016-2024", "https://ndma.gov.in/"),
 ("hazards.json: events", "NDMA / state government reports, IMD cyclone reports, EM-DAT (approx. official tolls)", "1897-2024", "https://www.emdat.be/"),
 ("indicators.json: IITs, IIMs, AIIMS counts", "Ministry of Education institute lists; MoHFW PMSSY AIIMS status", "2024", None),
 ("indicators.json: derived counts (wonders, defence establishments)", "Derived from indiaciv wonders.json and military.json", "2025", None),
 ("indicators.json: port cargo by state", "MoPSW Transport Research Wing, cargo handled at major and non-major ports, March 2026 reports", "2025-26", "https://shipmin.gov.in/en/division/transport-research"),
 ("commerce.json: freight corridors", "DFCCIL, NHAI/NHDP, IWAI, Sagarmala programme", "2024-25", "https://dfccil.com/"),
 ("commerce.json: port traffic", "Indian Ports Association (major ports); state maritime boards (non-major, approx.)", "2023-24", "https://www.ipa.nic.in/"),
 ("commerce.json: airport traffic", "Airports Authority of India traffic statistics", "FY2023-24", "https://www.aai.aero/en/business-opportunities/aai-traffic-news"),
]
LIC = {'indicators.json: GSDP, per-capita NSDP, sector shares': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: merchandise exports by state': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: FDI equity inflows': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: GST collections': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: DPIIT-recognised startups': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: Multidimensional poverty': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: unemployment, female LFPR': 'GODL-India (Government Open Data License, as republished on data.gov.in)', 'indicators.json: monthly per-capita consumption': 'GODL-India (Government Open Data License, as republished on data.gov.in)', 'indicators.json: NFHS-6 indicators (TFR, bank account, internet, stunting, institutional births, immunisation)': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: NFHS-5 indicators (SRB, clean fuel, anaemia)': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: rural tap water': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: national highway length': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: railway route length': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: installed capacity by source': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: per-capita electricity consumption': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: coal production': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: population, density, growth, urban, sex ratios, literacy': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: projected population 2025': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: elderly share': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: GER, college density': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: IMR, life expectancy': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: UNESCO sites': 'Facts only (counts); no WHC content republished', 'indicators.json: domestic tourist visits': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: forest cover': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: net sown & irrigated area': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: cantonments': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: seismic zones': 'BIS standard (copyright BIS); zones redrawn as generalised polygons', 'indicators.json: coastline length': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: flood-prone area': 'Government of India publication (no licence stated; attribute the publisher)', 'military.json': 'Facts only (public locations)', 'hazards.json: zones': 'Government of India publication (no licence stated; attribute the publisher); generalised redrawing', 'hazards.json: events': 'Facts only (official tolls)', 'indicators.json: IITs, IIMs, AIIMS counts': 'Government of India publication (no licence stated; attribute the publisher)', 'indicators.json: derived counts (wonders, defence establishments)': 'Project license (derived)', 'indicators.json: port cargo by state': 'Government of India publication (no licence stated; attribute the publisher)', 'commerce.json: freight corridors': 'Government of India publication (no licence stated; attribute the publisher)', 'commerce.json: port traffic': 'Government of India publication (no licence stated; attribute the publisher)', 'commerce.json: airport traffic': 'Government of India publication (no licence stated; attribute the publisher)'}
cur = []
if os.path.exists(P):
    with open(P, encoding="utf-8") as f: cur = json.load(f)
    assert isinstance(cur, list), "sources.json is not an array"
mine = {}
for ds, src, vin, url in NEW:
    e = {"dataset": ds, "source": src, "vintage": vin}
    if url: e["url"] = url
    if LIC.get(ds): e["license"] = LIC[ds]
    mine[ds] = e
# entries this generator split or renamed: the new entries take the old one's place
RENAMED = {"indicators.json: derived counts (wonders, defence establishments, port cargo by state)": ["indicators.json: derived counts (wonders, defence establishments)", "indicators.json: port cargo by state"],
           "indicators.json: NFHS-5 indicators (TFR, SRB, bank account, clean fuel, internet, stunting, anaemia, births, immunisation)": ["indicators.json: NFHS-6 indicators (TFR, bank account, internet, stunting, institutional births, immunisation)", "indicators.json: NFHS-5 indicators (SRB, clean fuel, anaemia)"]}
out = []
for s in cur:
    ds = s.get("dataset")
    if ds in RENAMED: out += [mine.pop(n) for n in RENAMED[ds] if n in mine]
    elif ds in mine: out.append(mine.pop(ds))
    else: out.append(s)
out += list(mine.values())
with open(P, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1); f.write("\n")
print(f"sources.json: {len(out)} entries ({len(NEW)} advisor entries written)")
