#!/usr/bin/env python3
"""Build data/indicators.json (state-level advisor indicators + breakdowns).

Values are transcribed from the named public publications from memory of the published
tables, except those read from data/provenance/official_2026.json and official_2026b.json
(provenance "fetched", and the indicators derived from them); where a transcribed figure is
uncertain the description says "approx." and values are rounded. Missing states are omitted, never filled. Run: python3 data/gen/adv_indicators.py
(run adv_military.py first: one derived indicator reads its output).
"""
import os, json
from adv_common import V, load, dump, STATE_ORDER, nearest_state, cities
from shared_figures import (GSDP_LAKH_CR, GSDP_YEAR, GSDP_OLDER_YEAR, INR_PER_USD, OFFICIAL_B, POP_PROJ_2025_MN,
                            RAIL_BG_ROUTE_KM, RAIL_BG_ROUTE_KM_SRC)
from provenance import PROV, apply_provenance

STATES = {s["id"]: s for s in load("states.json")}
# newer official state tables, fetched and parsed by fetch_official.py (provenance "fetched")
OFFICIAL = json.load(open(os.path.join(os.path.dirname(__file__), "..", "provenance", "official_2026.json"), encoding="utf-8"))
OFF = {k: {s: v for s, v in t["values"].items() if s != "IN"} for k, t in OFFICIAL.items()}
# newer official state tables read in the owner's browser (Dec 2026, issue #27); see fetch_official.py, "2026b"
OFB = {k: {s: v for s, v in t["values"].items() if s != "IN"} for k, t in OFFICIAL_B.items() if "values" in t}
OFB_IN = {k: t["values"].get("IN") for k, t in OFFICIAL_B.items() if "values" in t}
IND, BRK = [], []

def ind(id, label, theme, unit, hib, desc, source, vintage, values):
    if isinstance(values, str): values = V(values)
    IND.append(dict(id=id, label=label, theme=theme, unit=unit, level="state",
                    **({} if hib is None else {"higherIsBetter": hib}),
                    description=desc, source=source, vintage=vintage, values=values))

def brk(id, label, theme, unit, source, vintage, cats, rows):
    vals = {}
    for line in rows.strip().splitlines():
        p = line.split(); k = p[0]; nums = [float(x) for x in p[1:]]
        assert len(nums) == len(cats), (id, k)
        vals[k] = [int(x) if x.is_integer() else x for x in nums]
    BRK.append(dict(id=id, label=label, theme=theme, level="state", source=source, vintage=vintage,
                    unit=unit, categories=cats, values=vals))

# ------------------------------------------------------------------ ECONOMY
GSDP = GSDP_LAKH_CR  # shared with gen_states.py (RBI Handbook of Statistics on Indian States 2025-26; see shared_figures.py)
_older = ", ".join(sorted(STATES[k]["name"] for k in GSDP_OLDER_YEAR))
ind("gsdp_lakh_cr", "GSDP", "economy", "₹ lakh crore", True,
    f"Gross State Domestic Product at current prices, {GSDP_YEAR} (2011-12 base; latest state estimates, some are advance or quick estimates). {_older}: 2023-24, the latest year published. No series for DNH&DD or Lakshadweep.",
    "MoSPI / NSO via RBI Handbook of Statistics on Indian States 2025-26, Table 21", GSDP_YEAR, GSDP)
# INR_PER_USD (FY2024-25 average, RBI) comes from shared_figures.py; states.json uses the same rate
ind("gsdp_usd_bn", "GSDP (USD)", "economy", "USD bn", True,
    f"GSDP {GSDP_YEAR} converted at the FY2024-25 average of ₹{INR_PER_USD}/USD (RBI Handbook of Statistics on the Indian Economy, Table 133; derived from gsdp_lakh_cr). {_older}: 2023-24 GSDP at the same rate.",
    "Derived: RBI Handbook GSDP ÷ RBI FY2024-25 average exchange rate", GSDP_YEAR,
    {k: round(v * 1e12 / INR_PER_USD / 1e9, 1) for k, v in GSDP.items()})
NATIONAL_GDP = round(OFB_IN["rbi_hsie_gdp"][1] / 1e5, 2)  # ₹ crore -> lakh crore, 2024-25 (first revised estimate, 2022-23 base)
# Shares are taken of the sum of all states' GSDP from the same HSIS table (same 2011-12 base, adds up to 100%); the
# national GDP is on the new 2022-23 base, and dividing by it pushed the shares to about 107% in total (about 3% from
# the base change, the rest because state and national estimates are compiled separately). The national figure
# is still stated (the Economy dashboard's "India's GDP" card reads it from this description).
ALL_STATE_GDP = round(sum(GSDP.values()), 2)
ind("gdp_share_pct", "Share of all-state GSDP", "economy", "%", True,
    f"State GSDP {GSDP_YEAR} as a share of the sum of GSDP over all states and UTs with a published series (about {ALL_STATE_GDP:,.1f} lakh crore, same RBI table and 2011-12 base), so the shares add up to 100%. {_older}: 2023-24 GSDP, included in the sum. No series for DNH&DD or Lakshadweep. For reference, India's nominal GDP 2024-25 is ₹{NATIONAL_GDP} lakh cr (RBI Handbook of Statistics on the Indian Economy, Table 1, new 2022-23 base, so not directly comparable).",
    "Derived: RBI Handbook of Statistics on Indian States 2025-26, Table 21 (state GSDP ÷ sum over states)", GSDP_YEAR,
    {k: round(v / ALL_STATE_GDP * 100, 2) for k, v in GSDP.items()})
_pc = OFB["hsis_pc_nsdp"]
ind("nsdp_per_capita", "Per-capita income (NSDP)", "economy", "₹ thousand", True,
    f"Per-capita Net State Domestic Product at current prices, 2024-25 (2011-12 base; rounded to ₹ thousand). {', '.join(sorted(STATES[k]['name'] for k, v in _pc.items() if v[1] is None))}: 2023-24, the latest year published. No series for DNH&DD or Lakshadweep.",
    "MoSPI / NSO via RBI Handbook of Statistics on Indian States 2025-26, Table 19", "2024-25",
    {k: round((v[1] if v[1] is not None else v[0]) / 1000) for k, v in _pc.items()})
brk("gva_sector_share", "Economy by sector (share of GSVA)", "economy", "%",
    "MoSPI / RBI Handbook of Statistics on Indian States — sectoral GSVA at current prices", "2022-23 (approx., rounded)",
    ["Agriculture & allied", "Industry", "Services"], """
IN 18 28 54
AP 36 23 41
AR 33 25 42
AS 20 32 48
BR 21 19 60
CT 21 44 35
GA 8 50 42
GJ 15 45 40
HR 18 30 52
HP 14 40 46
JH 16 41 43
KA 13 22 65
KL 9 26 65
MP 44 19 37
MH 12 28 60
MN 26 18 56
ML 22 25 53
MZ 24 22 54
NL 28 13 59
OR 22 42 36
PB 28 24 48
RJ 27 27 46
SK 8 58 34
TN 13 33 54
TG 17 18 65
TR 39 20 41
UP 27 25 48
UT 10 47 43
WB 20 22 58
DL 1 13 86
JK 18 20 62
PY 6 48 46
""")
ind("merch_exports_usd_bn", "Merchandise exports", "economy", "USD bn", True,
    "Merchandise exports by state of origin, FY2023-24 (approx., rounded; only states with widely reported totals). India total ≈ USD 437 bn. Gujarat is the FY2024-25 figure, ₹9.83 trn ≈ USD 116 bn (FIEO via Business Standard, Aug 2025); the earlier USD 125 bn FY24 value exceeded both the FY25 and the FY26 (≈ USD 110 bn) totals.",
    "DGCI&S / Ministry of Commerce — state-wise export data (NIRYAT portal); Gujarat: FIEO FY2024-25", "2023-24 (Gujarat 2024-25)",
    "GJ 116 MH 72 TN 43 KA 26 UP 21 AP 20 HR 18 TG 14 WB 13 OR 13 RJ 10 DL 9 MP 7.5 PB 7 KL 4")
_fdi = OFB["dpiit_fdi_fy26"]
ind("fdi_equity_usd_bn", "FDI equity inflows", "economy", "USD bn", True,
    "FDI equity inflows, FY2025-26 (April-March), for the ten states DPIIT lists by cumulative inflow; other states are not published in the factsheet. DPIIT attributes inflows to the RBI regional office of the investee's registered office, so HQ states are over-represented.",
    "DPIIT — Quarterly FDI Fact Sheet to March 2026, section F (states/UTs attracting highest FDI equity inflow)", "2025-26",
    {k: round(v[2] / 1000, 2 if v[2] >= 100 else 3) for k, v in _fdi.items()})
GST_MONTHLY = V("""MH 26.8 KA 12.1 GJ 9.6 TN 9.6 UP 8.6 HR 7.9 DL 5.2 WB 5.2 TG 5.0 OR 4.8 RJ 4.0
 AP 3.6 MP 3.3 JH 3.0 CT 3.0 KL 2.6 PB 2.1 UT 1.5 BR 1.5 AS 1.2 HP 0.85 JK 0.55 GA 0.5
 DH 0.4 SK 0.3 CH 0.25 PY 0.22 ML 0.18 AR 0.1 TR 0.08 MN 0.06 NL 0.06 MZ 0.06 AN 0.03 LA 0.02""")
ind("gst_collection_k_cr", "GST collections", "economy", "₹ thousand crore", True,
    "Gross GST revenue collected in the state (domestic, excluding GST on imports), FY2023-24 (approx.: ~12× the typical monthly figure; rounded).",
    "GSTN / Ministry of Finance — state-wise GST collections", "2023-24",
    {k: round(v * 12, 1) for k, v in GST_MONTHLY.items()})
ind("startups_dpiit", "DPIIT-recognised startups", "economy", "count", True,
    "Cumulative DPIIT-recognised startups by state (approx., rounded to nearest 100; larger states only). India ≈ 1.4 lakh.",
    "DPIIT — Startup India state-wise recognised startups", "mid-2024",
    """MH 25000 KA 15000 DL 14700 UP 13300 GJ 11400 TN 9200 HR 7400 TG 7300 KL 5800 RJ 5600
       MP 4500 WB 4000 BR 3200 OR 2700 AP 2000 PB 1900 AS 1300 JH 1400 CT 1300 UT 1300""")

# ------------------------------------------------------------------ PROSPERITY
ind("mpi_headcount_pct", "Multidimensional poverty", "prosperity", "% of population", False,
    "Share of population multidimensionally poor (health, education, living standards; NFHS-5 2019-21 basis). India 14.96%.",
    "NITI Aayog — National Multidimensional Poverty Index: A Progress Review 2023", "2019-21",
    """BR 33.76 JH 28.81 ML 27.79 UP 22.93 MP 20.63 AS 19.35 CT 16.37 OR 15.68 NL 15.43 RJ 15.31
       AR 13.76 TR 13.11 WB 11.89 GJ 11.66 UT 9.67 DH 9.21 MN 8.10 MH 7.81 KA 7.58 HR 7.07
       AP 6.06 TG 5.88 MZ 5.30 HP 4.93 JK 4.80 PB 4.75 LA 3.53 CH 3.52 DL 3.43 SK 2.60
       AN 2.30 TN 2.20 PY 0.85 GA 0.84 KL 0.55 LD 0.33""")
ind("unemployment_rate", "Unemployment rate", "prosperity", "%", False,
    f"Unemployment rate, persons aged 15+, usual status (ps+ss), rural + urban, calendar year 2025 (new PLFS design; small-state estimates have wide sampling error). India {OFFICIAL['plfs2025_ur']['values']['IN']}%.",
    "MoSPI — Periodic Labour Force Survey (PLFS) Annual Report 2025, Table 18.0", "2025 (Jan–Dec)",
    OFF["plfs2025_ur"])
ind("female_lfpr", "Female labour force participation", "prosperity", "%", True,
    f"Labour force participation rate of women aged 15+, usual status (ps+ss), rural + urban, calendar year 2025 (new PLFS design). India {OFFICIAL['plfs2025_flfpr']['values']['IN']}%.",
    "MoSPI — PLFS Annual Report 2025, Table 16.0", "2025 (Jan–Dec)",
    OFF["plfs2025_flfpr"])
ind("mpce_rural", "Monthly spending per person (rural)", "prosperity", "₹/month", True,
    f"Average monthly per-capita consumption expenditure, rural households (without imputed values of free items). India ₹{OFB_IN['hces2324_mpce_rural']:,}.",
    "MoSPI — Household Consumption Expenditure Survey (HCES) 2023-24 Fact Sheet, Statement 7", "2023-24",
    OFB["hces2324_mpce_rural"])
ind("mpce_urban", "Monthly spending per person (urban)", "prosperity", "₹/month", True,
    f"Average monthly per-capita consumption expenditure, urban households (without imputed values of free items). India ₹{OFB_IN['hces2324_mpce_urban']:,}.",
    "MoSPI — Household Consumption Expenditure Survey (HCES) 2023-24 Fact Sheet, Statement 7", "2023-24",
    OFB["hces2324_mpce_urban"])
ind("women_bank_account_pct", "Women with own bank account", "prosperity", "%", True,
    "Women aged 15-49 with a bank or savings account they themselves use. India {IN}%. Manipur was not surveyed in NFHS-6.".format(IN=OFFICIAL["nfhs6_women_bank_account_pct"]["values"]["IN"]),
    "MoHFW/IIPS — National Family Health Survey (NFHS-6) India and State/UT fact sheets (May 2026)", "2023-24",
    OFF["nfhs6_women_bank_account_pct"])
ind("clean_cooking_fuel_pct", "Clean cooking fuel", "prosperity", "% of households", True,
    "Households using clean fuel (LPG, electricity, biogas, natural gas) for cooking (approx. for smaller UTs). India 58.6%. The NFHS-6 India and State/UT fact sheets (May 2026) do not report this indicator, so NFHS-5 is the latest state-level release.",
    "MoHFW/IIPS — NFHS-5 state fact sheets", "2019-21",
    """AP 83.6 AR 59.0 AS 42.1 BR 37.8 CT 33.6 GA 96.6 GJ 70.0 HR 74.3 HP 61.3 JH 31.9 KA 79.7
       KL 72.1 MP 40.2 MH 79.7 MN 59.9 ML 33.7 MZ 83.8 NL 43.7 OR 34.9 PB 78.6 RJ 41.0 SK 73.5
       TN 82.9 TG 91.8 TR 41.3 UP 49.5 UT 66.0 WB 40.2 AN 87.2 CH 98.0 DH 89.3 DL 99.8 JK 66.3
       LA 66.3 LD 97.7 PY 98.8""")
ind("rural_tap_water_pct", "Rural tap-water connections", "prosperity", "% of rural households", True,
    "Rural households with a functional household tap connection under Jal Jeevan Mission (approx., dashboard snapshot; urban Delhi/Chandigarh not covered; Sikkim and Lakshadweep omitted as uncertain). India ≈ 79%.",
    "Ministry of Jal Shakti — Jal Jeevan Mission dashboard", "late 2024",
    """GA 100 TG 100 HR 100 GJ 100 PB 100 HP 100 MZ 100 AR 100 AN 100 DH 100 PY 100
       BR 96 UT 95 LA 90 MH 87 KA 85 NL 84 TR 83 MN 81 CT 80 TN 80 JK 80 UP 79 OR 79 AS 78
       ML 78 AP 72 MP 66 KL 54 JH 54 WB 53 RJ 52""")

# ------------------------------------------------------------------ COMMERCE
ind("national_highway_km", "National highway length", "commerce", "km", True,
    "Length of National Highways in the state (approx., rounded; NH network ≈ 1.46 lakh km).",
    "MoRTH — Annual Report / state-wise NH length", "2023-24",
    """MH 18400 UP 12300 RJ 10700 MP 9100 AP 8700 KA 7700 GJ 7900 TN 6900 BR 6000 OR 5800
       TG 4900 PB 4200 AS 3900 WB 3700 CT 3600 JH 3600 UT 3600 HR 3200 HP 2600 JK 2600 AR 2600
       KL 1800 MN 1750 NL 1550 LA 1500 MZ 1400 ML 1200 TR 850 SK 700 AN 330 GA 300 DL 150 PY 60
       DH 30 CH 15""")
ind("rail_route_km", "Railway route length", "commerce", "km", True,
    f"Railway route-km by state (approx., rounded, 2022-23). National network: {RAIL_BG_ROUTE_KM:,} broad-gauge route-km ({RAIL_BG_ROUTE_KM_SRC}); the state values are older and sum lower.",
    "Ministry of Railways — Indian Railways Year Book / state-wise route km", "2022-23",
    """UP 9100 MH 6100 RJ 6000 GJ 5300 MP 5000 WB 4200 AP 4000 TN 4000 BR 3800 KA 3600 OR 2700
       AS 2500 JH 2500 PB 2300 TG 1900 HR 1800 CT 1250 KL 1050 DL 180 UT 350 JK 300 HP 300 GA 190
       TR 270 NL 13 AR 12 MZ 2 ML 9 MN 13 SK 0 CH 16 PY 21 LA 0 LD 0 AN 0 DH 15""")

# ------------------------------------------------------------------ ENERGY
# CEA location-wise state totals by mode (31 Oct 2026) + MNRE state-wise RE by source (31 Oct 2026); same date, and
# CEA's RES column equals MNRE's total RE minus large hydro for every state except Tamil Nadu, where CEA also counts the
# capacity MNRE lists under "Others" (not assigned to a state); checked below. The chart uses MNRE's split for RE and CEA
# for the rest.
_mn_others = OFFICIAL_B["mnre_re_oct2026"]["values"]["IN"][5] - sum(v[5] for v in OFB["mnre_re_oct2026"].values())
CAT = ["Coal & lignite", "Gas & diesel", "Nuclear", "Large hydro", "Solar", "Wind", "Other RE (bio, small hydro)"]
_cea, _mn = OFB["cea_oct2026_modes"], OFB["mnre_re_oct2026"]
_rows = {}
for k, c in _cea.items():  # c: coal, lignite, gas, diesel, thermal total, hydro, RES, nuclear, grand total (MW)
    m = _mn.get(k, [0, 0, 0, 0, 0, 0])  # m: solar, wind, bio, small hydro, large hydro, total RE (MW)
    gap = _mn_others if k == "TN" else 0  # within 0.1 MW: the printed state totals are rounded
    assert abs(c[6] - (m[5] - m[4]) - gap) < 0.1 and abs(m[4] - c[5]) < 0.1, ("CEA/MNRE mismatch", k, c, m)
    assert abs(sum(m[:5]) - m[5]) < 0.1, ("MNRE row does not add up", k, m)
    _rows[k] = [c[0] + c[1], c[2] + c[3], c[7], c[5], m[0], m[1], m[2] + m[3]]
_rows = {k: v for k, v in _rows.items() if sum(v) >= 100}  # tiny UTs (< 0.1 GW) are left out of the chart
_rows["IN"] = [sum(_cea[k][0] + _cea[k][1] for k in _cea), sum(_cea[k][2] + _cea[k][3] for k in _cea), sum(_cea[k][7] for k in _cea),
               sum(_cea[k][5] for k in _cea)] + [OFB_IN["mnre_re_oct2026"][0], OFB_IN["mnre_re_oct2026"][1], OFB_IN["mnre_re_oct2026"][2] + OFB_IN["mnre_re_oct2026"][3]]
brk("installed_capacity_by_source", "Installed power capacity by source", "energy", "GW",
    "CEA installed capacity, location-wise state-wise (coal, gas, diesel, nuclear, large hydro) + MNRE state-wise installed RE capacity (solar, wind, bio-power, small hydro)", "31 Oct 2026",
    CAT, "\n".join(f"{k} " + " ".join(str(round(x / 1000, 1)) for x in v) for k, v in sorted(_rows.items(), key=lambda kv: -sum(kv[1]))))
ind("installed_capacity_mw", "Installed power capacity", "energy", "MW", True,
    "Total installed generating capacity located in the state, all sectors (state, private, central) and sources including renewables, as on 31 Oct 2026 (CEA location-wise table). The capacity-by-source breakdown is for the same date.",
    "CEA — installed capacity, location-wise state-wise, as on 31/10/2026 (National Power Portal)", "31 Oct 2026",
    {k: round(c[8]) for k, c in _cea.items()})
ind("solar_capacity_mw", "Solar capacity", "energy", "MW", True,
    f"Cumulative installed solar capacity located in the state (ground-mounted, rooftop incl. PM-Surya Ghar, hybrid solar component and off-grid incl. PM-KUSUM), as on 31 Oct 2026. India {OFB_IN['mnre_re_oct2026'][0]:,.0f} MW, of which {OFFICIAL_B['mnre_re_oct2026']['values']['IN'][0] - sum(v[0] for v in _mn.values()):,.0f} MW is listed under 'Others' and not assigned to a state.",
    "MNRE — State-wise (location based) installed capacity of renewable power as on 31.10.2026", "31 Oct 2026",
    {k: round(v[0]) for k, v in _mn.items() if v[0] > 0})
ind("wind_capacity_mw", "Wind capacity", "energy", "MW", True,
    f"Cumulative installed wind capacity located in the state, as on 31 Oct 2026. India {OFB_IN['mnre_re_oct2026'][1]:,.0f} MW.",
    "MNRE — State-wise (location based) installed capacity of renewable power as on 31.10.2026", "31 Oct 2026",
    {k: round(v[1]) for k, v in _mn.items() if v[1] > 0})
ind("per_capita_electricity_kwh", "Per-capita electricity consumption", "energy", "kWh/yr", True,
    "Per-capita electricity consumption (gross generation + imports basis, CEA definition), approx., rounded. India 1,331 kWh.",
    "CEA — General Review / per-capita consumption by state", "2022-23",
    """DH 14000 GA 3700 GJ 2400 HR 2380 PB 2300 CT 2210 TG 2130 OR 2100 TN 1980 PY 1950 HP 1900
       DL 1670 MH 1590 JK 1580 UT 1520 AP 1420 KA 1410 CH 1300 RJ 1280 MP 1230 SK 1000 KL 900
       JH 900 WB 760 ML 700 UP 660 AR 600 LD 600 MZ 550 AN 380 AS 360 MN 340 TR 340 BR 330 NL 300""")
ind("coal_production_mt", "Coal production", "energy", "million tonnes", True,
    "Raw coal production by state (approx., rounded; state figures sum to slightly above the national total). India ≈ 997 MT.",
    "Ministry of Coal — Provisional Coal Statistics 2023-24", "2023-24",
    "OR 239 CT 207 JH 191 MP 160 TG 75 MH 66 WB 41 UP 21 ML 1 AS 0.2")

# ------------------------------------------------------------------ PEOPLE
pop = {k: s["population"] for k, s in STATES.items()}
ind("population_2011", "Population (2011)", "people", "persons", None,
    "Census 2011 population (AP/TG and JK/LA re-tabulated to present boundaries; DNH+DD combined).",
    "Census of India 2011 — Primary Census Abstract", "2011", pop)
ind("population_2025_proj", "Population (2025, projected)", "people", "million", None,
    "Projected population on 1 March 2025 (approx., rounded; Technical Group projections based on Census 2011). The same values are states.json populationProj2025.",
    "MoHFW — Report of the Technical Group on Population Projections 2011-2036 (2020)", "2025",
    dict(POP_PROJ_2025_MN))
ind("density_2011", "Population density (2011)", "people", "persons/km²", None,
    "Census 2011 population divided by state geographic area (derived; JK/LA use Indian-administered area).",
    "Derived from Census of India 2011", "2011",
    {k: round(pop[k] / STATES[k]["areaKm2"]) for k in pop})
ind("decadal_growth_2001_11", "Population growth 2001–11", "people", "%", None,
    "Decadal population growth rate 2001–2011. JK = undivided J&K; AP, TG and LA omitted (no separate 2001 base published).",
    "Census of India 2011 — Primary Census Abstract", "2001-2011",
    """UP 20.2 MH 16.0 BR 25.4 WB 13.8 MP 20.3 TN 15.6 RJ 21.3 KA 15.6 GJ 19.3 OR 14.0 KL 4.9
       JH 22.4 AS 17.1 PB 13.9 CT 22.6 HR 19.9 DL 21.2 JK 23.6 UT 18.8 HP 12.9 TR 14.8 ML 27.9
       MN 24.5 NL -0.6 GA 8.2 AR 26.0 PY 28.0 MZ 23.5 CH 17.2 SK 12.9 AN 6.9 DH 55.0 LD 6.3""")
ind("urban_pct_2011", "Urban population share", "people", "%", None,
    "Share of population living in statutory and census towns, Census 2011. JK and LA re-tabulated from 2011 district figures (Leh 34.2%, Kargil 11.6%; approx.).",
    "Census of India 2011", "2011", {k: s["urbanPct"] for k, s in STATES.items()})
ind("elderly_pct_2021", "Population aged 60+", "people", "%", None,
    "Share of population aged 60 and above, projected for 2021 (approx., rounded; large states). India 10.1%.",
    "MoSPI — Elderly in India 2021 (from Technical Group projections)", "2021",
    """KL 16.5 TN 13.6 HP 13.1 PB 12.6 AP 12.4 MH 11.7 KA 11.5 OR 11.5 WB 11.1 TG 11.0 HR 10.9
       UT 10.9 GJ 10.2 TR 10.0 JK 9.4 CT 9.0 RJ 8.9 MP 8.5 AS 8.2 UP 8.1 JH 8.1 BR 7.7 DL 7.6""")
ind("tfr", "Total fertility rate", "people", "children per woman", None,
    "Total fertility rate (replacement ≈ 2.1). India {IN}. Manipur was not surveyed in NFHS-6.".format(IN=OFFICIAL["nfhs6_tfr"]["values"]["IN"]),
    "MoHFW/IIPS — National Family Health Survey (NFHS-6) India and State/UT fact sheets (May 2026)", "2023-24",
    OFF["nfhs6_tfr"])
ind("sex_ratio_2011", "Sex ratio", "people", "females per 1000 males", True,
    "Females per 1,000 males, Census 2011. India 943. JK and LA re-tabulated from the 2011 district totals (Leh 690, Kargil 810); DH = DNH + Daman & Diu combined.", "Census of India 2011", "2011",
    {k: s["sexRatio"] for k, s in STATES.items()})
ind("child_sex_ratio_2011", "Child sex ratio (0–6)", "people", "girls per 1000 boys", True,
    "Girls per 1,000 boys aged 0–6, Census 2011. India 918. JK = undivided J&K; AP/TG/LA/DH omitted (post-2011 boundary changes).",
    "Census of India 2011", "2011",
    """HR 834 PB 846 JK 862 DL 871 CH 880 RJ 888 GJ 890 UT 890 MH 894 UP 902 HP 909 LD 911
       MP 918 MN 936 BR 935 NL 943 TN 943 OR 941 GA 942 KA 948 JH 948 WB 956 SK 957 TR 957
       AS 962 KL 964 PY 967 AN 968 CT 969 ML 970 MZ 970 AR 972""")
ind("sex_ratio_at_birth", "Sex ratio at birth", "people", "girls per 1000 boys", True,
    "Sex ratio at birth for children born in the 5 years before the survey (approx.; small-UT values are noisy). India 929. The NFHS-6 India and State/UT fact sheets (May 2026) do not report this indicator, so NFHS-5 is the latest state-level release.",
    "MoHFW/IIPS — NFHS-5 state fact sheets", "2019-21",
    """AP 934 AR 979 AS 964 BR 908 CT 960 GA 838 GJ 955 HR 893 HP 875 JH 899 KA 978 KL 951
       MP 956 MH 913 MN 967 ML 989 MZ 969 NL 945 OR 894 PB 904 RJ 891 SK 809 TN 878 TG 894
       TR 1028 UP 941 UT 984 WB 973 AN 914 CH 838 DH 817 DL 923 JK 976 PY 959""")

# ------------------------------------------------------------------ KNOWLEDGE
ind("literacy_2011", "Literacy rate", "knowledge", "%", True,
    "Literacy rate, population aged 7+, Census 2011. India 74.0%. JK, LA and DH are re-tabulated from 2011 district figures (approx., ±0.3 pt).", "Census of India 2011", "2011",
    {k: s["literacy"] for k, s in STATES.items()})
ind("ger_higher_ed", "Higher-education enrolment (GER)", "knowledge", "%", True,
    f"Gross Enrolment Ratio in higher education, ages 18-23, all categories (based on 2011 population projections). India {OFB_IN['aishe2324_ger']}%.",
    "Ministry of Education — All India Survey on Higher Education (AISHE) 2023-24, Table 19", "2023-24",
    OFB["aishe2324_ger"])
ind("colleges_per_lakh", "College density", "knowledge", "colleges per lakh (18-23)", True,
    f"Colleges per lakh population aged 18-23. India {OFB_IN['aishe2324_colleges']}.",
    "Ministry of Education — AISHE 2023-24, Table 4", "2023-24",
    OFB["aishe2324_colleges"])
ind("women_internet_use_pct", "Women who have used the internet", "knowledge", "%", True,
    "Women aged 15-49 who have ever used the internet. India {IN}%. Manipur was not surveyed in NFHS-6. TRAI subscriber data is by telecom circle, not state, so this survey measure is used instead.".format(IN=OFFICIAL["nfhs6_women_internet_use_pct"]["values"]["IN"]),
    "MoHFW/IIPS — National Family Health Survey (NFHS-6) India and State/UT fact sheets (May 2026)", "2023-24",
    OFF["nfhs6_women_internet_use_pct"])
def counts(spec):  # every state gets a value (0 is a real count)
    d = {k: 0 for k in STATE_ORDER}; d.update(V(spec)); return d
ind("iit_count", "IITs", "knowledge", "count", True,
    "Indian Institutes of Technology located in the state (23 in total).", "Ministry of Education — IIT Council list", "2024",
    counts("AP 1 AS 1 BR 1 CT 1 GA 1 GJ 1 HP 1 JK 1 JH 1 KA 1 KL 1 MP 1 MH 1 OR 1 PB 1 RJ 1 TN 1 TG 1 UP 2 UT 1 WB 1 DL 1"))
ind("iim_count", "IIMs", "knowledge", "count", True,
    "Indian Institutes of Management located in the state (21 in total, incl. IIM Mumbai, ex-NITIE, from 2023).", "Ministry of Education — IIM list", "2024",
    counts("AP 1 BR 1 CT 1 GJ 1 HP 1 JH 1 KA 1 KL 1 MP 1 MH 2 ML 1 OR 1 PB 1 RJ 1 TN 1 UP 1 UT 1 WB 1 HR 1 JK 1"))
ind("aiims_count", "AIIMS", "health", "count", True,
    "All India Institutes of Medical Sciences that are functional (fully or partially) in the state (approx. 20; sanctioned-only campuses excluded).",
    "MoHFW — PMSSY AIIMS status", "2024",
    counts("DL 1 MP 1 OR 1 RJ 1 BR 1 CT 1 UT 1 AP 1 MH 1 UP 2 PB 1 TG 1 WB 1 JH 1 HP 1 AS 1 TN 1 GJ 1 JK 1"))

# ------------------------------------------------------------------ HEALTH
ind("imr", "Infant mortality rate", "health", "per 1000 live births", False,
    f"Infant deaths per 1,000 live births, 2024. For Himachal Pradesh, the smaller states and the UTs SRS gives a three-year average (2022-24) because single-year samples are too small. India {OFB_IN['srs2024_imr']}.",
    "Registrar General — Sample Registration System (SRS) Statistical Report 2024, Statement 46", "2024",
    OFB["srs2024_imr"])
ind("life_expectancy", "Life expectancy at birth", "health", "years", True,
    "Life expectancy at birth, both sexes, 2016-20 (approx., rounded; published for the larger states only). India 70.0.",
    "Registrar General — SRS Abridged Life Tables 2016-20", "2016-20",
    """DL 75.9 KL 75.2 JK 74.2 HP 73.1 MH 72.7 PB 72.6 TN 72.6 WB 72.1 UT 71.0 GJ 70.5 AP 70.3
       HR 69.9 KA 69.8 TG 69.6 OR 69.6 BR 69.5 RJ 69.1 JH 69.0 MP 67.4 AS 67.2 UP 66.0 CT 65.3""")
ind("stunting_pct", "Child stunting", "health", "% of under-5s", False,
    "Children under 5 who are stunted (height-for-age). India {IN}%. Manipur was not surveyed in NFHS-6.".format(IN=OFFICIAL["nfhs6_stunting_pct"]["values"]["IN"]),
    "MoHFW/IIPS — National Family Health Survey (NFHS-6) India and State/UT fact sheets (May 2026)", "2023-24",
    OFF["nfhs6_stunting_pct"])
ind("anaemia_women_pct", "Anaemia among women", "health", "% of women 15-49", False,
    "All women aged 15-49 who are anaemic. India 57.0%. The NFHS-6 India and State/UT fact sheets (May 2026) do not report this indicator, so NFHS-5 is the latest state-level release.",
    "MoHFW/IIPS — NFHS-5 state fact sheets", "2019-21",
    """LA 92.8 WB 71.4 TR 67.2 AS 65.9 JK 65.9 JH 65.3 GJ 65.0 OR 64.3 BR 63.5 DH 62.5 CT 60.8
       HR 60.4 CH 60.3 AP 58.8 PB 58.7 TG 57.6 AN 57.5 PY 55.1 MP 54.7 RJ 54.4 MH 54.2 ML 53.8
       TN 53.4 HP 53.0 UP 50.4 DL 49.9 KA 47.8 UT 42.6 SK 42.1 AR 40.3 GA 39.0 KL 36.3 MZ 34.8
       MN 29.4 NL 28.9 LD 25.8""")
ind("institutional_births_pct", "Institutional births", "health", "% of births", True,
    "Births in a health facility in the 5 years before the survey. India {IN}%. Manipur was not surveyed in NFHS-6.".format(IN=OFFICIAL["nfhs6_institutional_births_pct"]["values"]["IN"]),
    "MoHFW/IIPS — National Family Health Survey (NFHS-6) India and State/UT fact sheets (May 2026)", "2023-24",
    OFF["nfhs6_institutional_births_pct"])
ind("full_immunization_pct", "Full immunisation", "health", "% of children 12-23 months", True,
    "Children aged 12-23 months fully vaccinated (vaccination card or mother's recall). India {IN}%. Manipur was not surveyed in NFHS-6; Chandigarh's value rests on too few cases and is left out.".format(IN=OFFICIAL["nfhs6_full_immunization_pct"]["values"]["IN"]),
    "MoHFW/IIPS — National Family Health Survey (NFHS-6) India and State/UT fact sheets (May 2026)", "2023-24",
    OFF["nfhs6_full_immunization_pct"])

# ------------------------------------------------------------------ CULTURE
cl = cities()
wonders = load("wonders.json")
wc = {k: 0 for k in STATE_ORDER}
# Fact-check round 2: sites whose nearest listed city lies across a state border.
STATE_FIX = {"keoladeo": "RJ", "army-western": "HR", "afs-pathankot": "PB", "afs-chandigarh": "CH", "itr-chandipur": "OR"}
for w in wonders: wc[STATE_FIX.get(w["id"]) or nearest_state(w["lat"], w["lon"], cl)] += 1
ind("wonders_count", "Wonders on the map", "culture", "count", True,
    "Number of indiaciv wonders (data/wonders.json) located in the state (derived; Keoladeo is counted in Rajasthan).",
    "Derived: indiaciv wonders.json", "2024", wc)
ind("unesco_whs_count", "UNESCO World Heritage Sites", "culture", "count", True,
    "UNESCO World Heritage properties with a component in the state (serial/transnational sites counted once in each state they touch: Mountain Railways, Western Ghats, Maratha Military Landscapes). India has 45 properties; Sarnath (UP) was inscribed on 25 Jul 2026.",
    "UNESCO World Heritage List", "Jul 2026",
    counts("MH 7 TN 5 KA 4 RJ 4 GJ 4 UP 4 MP 3 DL 3 AS 3 WB 3 BR 2 HP 2 GA 1 KL 1 OR 1 UT 1 SK 1 CH 1 TG 1"))
ind("domestic_tourist_visits_mn", "Domestic tourist visits", "culture", "million visits", True,
    "Domestic tourist visits in calendar 2023 (approx., rounded; top states; state-reported counts include pilgrim footfall and repeat visits).",
    "Ministry of Tourism — India Tourism Statistics 2024", "2023",
    "UP 479 TN 286 KA 284 AP 255 RJ 180 GJ 154 MH 146 WB 123 MP 112 TG 60")

# ------------------------------------------------------------------ LAND
ind("area_km2", "Geographic area", "land", "km²", None,
    "Geographic area (JK/LA: area under Indian administration).", "Survey of India / Census 2011", "2011",
    {k: s["areaKm2"] for k, s in STATES.items()})
ind("forest_cover_pct", "Forest cover", "land", "% of geographic area", True,
    f"Forest cover (canopy density above 10%, area above 1 ha) as a share of geographical area, 2023 assessment. J&K and Ladakh: share of the Survey of India digitized boundary area. India {OFB_IN['isfr2023_forest_pct']}%.",
    "Forest Survey of India — India State of Forest Report (ISFR) 2023, Vol. 2 state tables 10.x.2", "2023",
    OFB["isfr2023_forest_pct"])
ind("net_sown_area_pct", "Net sown area", "land", "% of reporting area", None,
    "Net sown area as share of reporting area (approx., rounded; larger states).",
    "Ministry of Agriculture — Land Use Statistics at a Glance", "2019-20",
    """PB 82 HR 80 UP 68 WB 59 BR 56 MH 55 GJ 52 KA 52 RJ 52 KL 52 MP 49 TG 39 AP 37 TN 37
       AS 36 CT 34 OR 28 JH 18 HP 10 UT 13 JK 30""")
ind("net_irrigated_pct", "Irrigated cropland", "land", "% of net sown area", True,
    "Net irrigated area as share of net sown area (approx., rounded; larger states). India ≈ 52%.",
    "Ministry of Agriculture — Land Use Statistics at a Glance", "2019-20",
    """PB 99 HR 92 UP 84 BR 68 TG 60 WB 60 TN 59 GJ 52 AP 50 MP 50 RJ 47 UT 46 JK 40 KA 37
       CT 34 OR 32 MH 20 HP 20 KL 17 JH 15 AS 8""")

# ------------------------------------------------------------------ MILITARY
ind("cantonments_count", "Cantonment boards", "military", "count", None,
    "Notified cantonments administered by the Directorate General Defence Estates (62 in total before the 2023-24 civil-area excisions began).",
    "Ministry of Defence — Directorate General Defence Estates, list of cantonments", "2023",
    counts("UP 13 UT 9 MH 7 HP 7 MP 5 PB 3 WB 3 RJ 2 JK 2 TN 2 HR 1 DL 1 ML 1 KA 1 TG 1 KL 1 GJ 1 BR 1 JH 1"))
mil_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "military.json")
if os.path.exists(mil_path):
    ms = json.load(open(mil_path, encoding="utf-8"))
    mc = {k: 0 for k in STATE_ORDER}
    for m in ms: mc[STATE_FIX.get(m["id"]) or nearest_state(m["lat"], m["lon"], cl)] += 1
    ind("military_sites_count", "Major defence establishments", "military", "count", None,
        "Publicly known HQs, bases, academies, labs and defence PSUs in data/military.json located in the state (derived; each site assigned to the state it actually lies in, e.g. Chandimandir → Haryana).",
        "Derived: indiaciv military.json (public sources)", "2024", mc)

# ------------------------------------------------------------------ HAZARDS
ind("seismic_zone_max", "Highest seismic zone", "hazards", "zone (II–V)", False,
    "Highest earthquake zone covering any part of the state (BIS seismic zoning, IS 1893 Part 1: 2016). BIS withdrew the 2025 revised map with its Zone VI in March 2026 (PIB), so the 2016 zones remain the current standard.",
    "Bureau of Indian Standards — IS 1893 (Part 1): 2016 seismic zone map", "2016",
    """JK 5 LA 5 HP 5 UT 5 BR 5 GJ 5 AS 5 AR 5 NL 5 MN 5 MZ 5 TR 5 ML 5 AN 5 SK 4 DL 4 HR 4 PB 4
       CH 4 UP 4 WB 4 MH 4 RJ 4 JH 4 GA 3 KA 3 KL 3 TN 3 AP 3 TG 3 MP 3 CT 3 OR 3 DH 3 PY 3 LD 3""")
ind("coastline_km", "Coastline length", "hazards", "km", None,
    "Coastline length from the 2023-24 re-measurement (1:250,000 scale, includes islands and creeks; India 11,098.8 km vs. the older 7,516.6 km). Proxy for cyclone/storm-surge exposure.",
    "MHA / National Hydrographic Office — revised coastline length", "2023-24",
    """GJ 2340.6 TN 1068.7 AP 1053.1 MH 878.0 WB 721.0 KL 600.2 OR 574.7 KA 343.3 GA 194.0
       PY 42.7 DH 54.0 AN 3083.5 LD 144.8""")
ind("flood_prone_mha", "Flood-prone area", "hazards", "million ha", False,
    "Area liable to floods as assessed by the Rashtriya Barh Ayog (AP = undivided Andhra Pradesh; India ≈ 40 Mha).",
    "Rashtriya Barh Ayog (National Flood Commission) Report", "1980",
    """UP 7.34 BR 4.26 PB 3.70 RJ 3.26 AS 3.15 WB 2.65 HR 2.35 OR 1.40 AP 1.39 GJ 1.39 KL 0.87
       TN 0.45 TR 0.33 MP 0.26 MH 0.23 HP 0.23 MN 0.08 JK 0.08 DL 0.05 KA 0.02 ML 0.02 PY 0.01""")

# Port cargo by state: MoPSW monthly cargo reports for March 2026 (April-March 2025-26 advance estimates), major ports by
# port authority + non-major ports by State Maritime Board / Directorate of Ports (data/provenance/official_2026b.json).
_pt = OFFICIAL_B["mopsw_port_cargo_fy26"]
pc = {}
for st, _y24, y25 in list(_pt["major"].values()) + list(_pt["nonMajor"].values()):
    pc[st] = pc.get(st, 0) + y25
ind("port_cargo_mt", "Port cargo handled", "commerce", "million tonnes", True,
    f"Cargo handled at all major ports (port authorities) and non-major ports (State Maritime Boards and Directorates of Ports) in the state, April-March 2025-26 (advance estimates). India {sum(pc.values()) / 1e6:,.1f} MT: major ports {sum(v[2] for v in _pt['major'].values()) / 1e6:,.1f} MT, non-major {sum(v[2] for v in _pt['nonMajor'].values()) / 1e6:,.1f} MT.",
    "Ministry of Ports, Shipping and Waterways — cargo handled at major and non-major ports, March 2026 reports (Table 1)", "2025-26",
    {k: round(v / 1e6, 1) for k, v in sorted(pc.items())})

apply_provenance(IND, BRK)
dump("indicators.json", {"indicators": IND, "breakdowns": BRK})
from collections import Counter
print(len(IND), "indicators", Counter(i["theme"] for i in IND), len(BRK), "breakdowns")
