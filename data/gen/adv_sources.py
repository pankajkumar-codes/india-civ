#!/usr/bin/env python3
"""Append advisor-dataset SourceInfo entries to data/sources.json (re-reads the file right before
writing; never removes or rewrites other agents' entries; skips entries already present)."""
import json, os
P = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "sources.json")
NEW = [
 ("indicators.json: GSDP, per-capita NSDP, sector shares", "MoSPI / State DES via RBI Handbook of Statistics on Indian States", "2022-23 / 2023-24", "https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=Handbook+of+Statistics+on+Indian+States"),
 ("indicators.json: merchandise exports by state", "DGCI&S / Ministry of Commerce & Industry (NIRYAT)", "2023-24", "https://niryat.gov.in/"),
 ("indicators.json: FDI equity inflows", "DPIIT FDI Factsheet", "2023-24", "https://dpiit.gov.in/publications/fdi-factsheet"),
 ("indicators.json: GST collections", "GSTN / Ministry of Finance state-wise GST collections", "2023-24", "https://gstcouncil.gov.in/gst-revenue-collection"),
 ("indicators.json: DPIIT-recognised startups", "DPIIT Startup India", "mid-2024", "https://www.startupindia.gov.in/"),
 ("indicators.json: Multidimensional poverty", "NITI Aayog National MPI: A Progress Review 2023", "2019-21", "https://www.niti.gov.in/whats-new/national-multidimentional-poverty-index-2023"),
 ("indicators.json: unemployment, female LFPR", "MoSPI Periodic Labour Force Survey Annual Report 2023-24", "2023-24", "https://mospi.gov.in/"),
 ("indicators.json: monthly per-capita consumption", "MoSPI Household Consumption Expenditure Survey 2022-23", "2022-23", "https://mospi.gov.in/"),
 ("indicators.json: NFHS-5 indicators (TFR, SRB, bank account, clean fuel, internet, stunting, anaemia, births, immunisation)", "MoHFW / IIPS National Family Health Survey 2019-21", "2019-21", "https://rchiips.org/nfhs/"),
 ("indicators.json: rural tap water", "Ministry of Jal Shakti, Jal Jeevan Mission dashboard", "late 2024", "https://ejalshakti.gov.in/jjmreport/JJMIndia.aspx"),
 ("indicators.json: national highway length", "MoRTH Annual Report", "2023-24", "https://morth.nic.in/"),
 ("indicators.json: railway route length", "Indian Railways Year Book", "2022-23", "https://indianrailways.gov.in/"),
 ("indicators.json: installed capacity by source", "CEA Installed Capacity Report; MNRE state-wise RE capacity", "Mar 2024", "https://cea.nic.in/installed-capacity-report/"),
 ("indicators.json: per-capita electricity consumption", "CEA General Review", "2022-23", "https://cea.nic.in/"),
 ("indicators.json: coal production", "Ministry of Coal Provisional Coal Statistics", "2023-24", "https://coal.gov.in/"),
 ("indicators.json: population, density, growth, urban, sex ratios, literacy", "Census of India 2011", "2011", "https://censusindia.gov.in/"),
 ("indicators.json: projected population 2025", "MoHFW Technical Group on Population Projections (2020)", "2025", "https://main.mohfw.gov.in/"),
 ("indicators.json: elderly share", "MoSPI Elderly in India 2021", "2021", "https://mospi.gov.in/"),
 ("indicators.json: GER, college density", "Ministry of Education AISHE 2021-22", "2021-22", "https://aishe.gov.in/"),
 ("indicators.json: IMR, life expectancy", "Registrar General SRS Statistical Report 2020; SRS Abridged Life Tables 2016-20", "2020 / 2016-20", "https://censusindia.gov.in/"),
 ("indicators.json: UNESCO sites", "UNESCO World Heritage List", "2025", "https://whc.unesco.org/en/statesparties/in"),
 ("indicators.json: domestic tourist visits", "Ministry of Tourism, India Tourism Statistics 2024", "2023", "https://tourism.gov.in/"),
 ("indicators.json: forest cover", "Forest Survey of India, ISFR 2021", "2021", "https://fsi.nic.in/"),
 ("indicators.json: net sown & irrigated area", "Ministry of Agriculture, Land Use Statistics at a Glance", "2019-20", "https://desagri.gov.in/"),
 ("indicators.json: cantonments", "MoD Directorate General Defence Estates", "2023", "https://dgde.gov.in/"),
 ("indicators.json: seismic zones", "BIS IS 1893 (Part 1): 2016", "2016", None),
 ("indicators.json: coastline length", "MHA / National Hydrographic Office revised coastline", "2023-24", None),
 ("indicators.json: flood-prone area", "Rashtriya Barh Ayog report", "1980", None),
 ("military.json", "Public sources: MoD annual reports, service websites, Wikipedia-level public listings (city-level locations only)", "2025", None),
 ("hazards.json: zones", "Generalised from BIS seismic map, IMD/NDMA cyclone & heatwave, RBA flood, DPAP/DDP drought, GSI landslide susceptibility", "2016-2024", "https://ndma.gov.in/"),
 ("hazards.json: events", "NDMA / state government reports, IMD cyclone reports, EM-DAT (approx. official tolls)", "1897-2024", "https://www.emdat.be/"),
 ("indicators.json: IITs, IIMs, AIIMS counts", "Ministry of Education institute lists; MoHFW PMSSY AIIMS status", "2024", None),
 ("indicators.json: derived counts (wonders, defence establishments, port cargo by state)", "Derived from India Civ wonders.json, military.json and commerce.json", "2025", None),
 ("commerce.json: freight corridors", "DFCCIL, NHAI/NHDP, IWAI, Sagarmala programme", "2024-25", "https://dfccil.com/"),
 ("commerce.json: port traffic", "Indian Ports Association (major ports); state maritime boards (non-major, approx.)", "2023-24", "https://www.ipa.nic.in/"),
 ("commerce.json: airport traffic", "Airports Authority of India traffic statistics", "FY2023-24", "https://www.aai.aero/en/business-opportunities/aai-traffic-news"),
]
cur = []
if os.path.exists(P):
    with open(P, encoding="utf-8") as f: cur = json.load(f)
    assert isinstance(cur, list), "sources.json is not an array"
have = {(s.get("dataset"), s.get("source")) for s in cur}
add = []
for ds, src, vin, url in NEW:
    if (ds, src) in have: continue
    e = {"dataset": ds, "source": src, "vintage": vin}
    if url: e["url"] = url
    add.append(e)
with open(P, "w", encoding="utf-8") as f:
    json.dump(cur + add, f, ensure_ascii=False, indent=1); f.write("\n")
print(f"sources.json: {len(cur)} existing + {len(add)} appended")
