#!/usr/bin/env python3
"""Build data/indicators.json (state-level advisor indicators + breakdowns).

Values are transcribed from the named public publications from memory of the published
tables; where the exact figure is uncertain the description says "approx." and values are
rounded. Missing states are omitted, never filled. Run: python3 data/gen/adv_indicators.py
(run adv_military.py and adv_commerce.py first: two derived indicators read their output).
"""
import os, json
from adv_common import V, load, dump, STATE_ORDER, nearest_state, cities
from shared_figures import GSDP_LAKH_CR, INR_PER_USD, POP_PROJ_2025_MN, RAIL_BG_ROUTE_KM, RAIL_BG_ROUTE_KM_SRC
from provenance import PROV, apply_provenance

STATES = {s["id"]: s for s in load("states.json")}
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
GSDP = GSDP_LAKH_CR  # shared with gen_states.py (UP 24.39, OR 8.65 per PRS; see shared_figures.py)
ind("gsdp_lakh_cr", "GSDP", "economy", "₹ lakh crore", True,
    "Gross State Domestic Product at current prices, 2023-24 (approx., rounded; latest state estimates, some are advance/quick estimates). No series for DNH&DD, Ladakh or Lakshadweep.",
    "MoSPI / State DES — GSDP at current prices (RBI Handbook of Statistics on Indian States)", "2023-24", GSDP)
# INR_PER_USD (82.8, FY2023-24 average) comes from shared_figures.py; states.json uses the same rate
ind("gsdp_usd_bn", "GSDP (USD)", "economy", "USD bn", True,
    f"GSDP 2023-24 converted at the FY2023-24 average of ₹{INR_PER_USD}/USD (derived from gsdp_lakh_cr; approx.).",
    "Derived: MoSPI GSDP ÷ RBI FY24 average exchange rate", "2023-24",
    {k: round(v * 1e12 / INR_PER_USD / 1e9, 1) for k, v in GSDP.items()})
NATIONAL_GDP = 295.4  # ₹ lakh cr, 2023-24 (MoSPI provisional estimates, May 2024)
ind("gdp_share_pct", "Share of national GDP", "economy", "%", True,
    "State GSDP 2023-24 as a share of India's nominal GDP (₹295.4 lakh cr). Sum exceeds 100% slightly because state and national estimates are compiled separately (approx.).",
    "Derived: MoSPI GSDP ÷ national GDP (Provisional Estimates 2023-24)", "2023-24",
    {k: round(v / NATIONAL_GDP * 100, 2) for k, v in GSDP.items()})
ind("nsdp_per_capita", "Per-capita income (NSDP)", "economy", "₹ thousand", True,
    "Per-capita Net State Domestic Product at current prices, 2023-24 (approx., rounded to ₹ thousand). National per-capita NNI ≈ ₹185k.",
    "MoSPI / State DES — per-capita NSDP at current prices", "2023-24",
    """SK 588 GA 520 DL 462 CH 370 TG 356 KA 332 HR 325 TN 315 GJ 297 KL 281 MH 278 UT 260
       PY 262 AN 255 AP 242 HP 235 AR 215 MZ 210 PB 196 TR 177 RJ 167 OR 162 WB 154 NL 150
       CT 147 MP 142 JK 142 ML 140 AS 136 MN 110 JH 105 UP 94 BR 60""")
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
ind("fdi_equity_usd_bn", "FDI equity inflows", "economy", "USD bn", True,
    "FDI equity inflows reported to RBI regional offices, FY2023-24 (approx.; DPIIT attributes inflows to the RBI regional office of the investee's registered office, so HQ states are over-represented). Top states only. Karnataka is the FY2025-26 figure (USD 12.93 bn, Outlook Money); the other states are still FY2023-24, so do not rank Karnataka against them.",
    "DPIIT — FDI Factsheet (state-wise equity inflows); Karnataka: FY2025-26 as reported by Outlook Money", "2023-24 (Karnataka 2025-26)",
    "MH 15.1 GJ 7.3 KA 12.93 DL 6.0 TG 3.0 TN 2.3 HR 1.9")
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
    "Unemployment rate, persons aged 15+, usual status (ps+ss), July 2023–June 2024 (approx., rounded; small-state estimates have wide sampling error). India 3.2%.",
    "MoSPI — Periodic Labour Force Survey (PLFS) Annual Report 2023-24", "2023-24",
    """AN 11.0 LD 11.1 GA 8.5 KL 7.2 NL 7.1 MN 6.3 JK 6.1 LA 6.1 AR 6.0 HP 5.4 PB 5.4 UT 4.5
       RJ 4.4 TG 4.4 CH 4.4 PY 4.2 AP 4.1 AS 3.6 TN 3.5 HR 3.4 OR 3.4 MH 3.3 BR 3.0 UP 3.0
       KA 2.6 WB 2.6 CT 2.5 MZ 2.5 SK 2.2 DH 2.0 DL 1.9 ML 1.8 TR 1.4 JH 1.3 GJ 1.1 MP 1.0""")
ind("female_lfpr", "Female labour force participation", "prosperity", "%", True,
    "Labour force participation rate of women aged 15+, usual status, 2023-24 (approx., rounded; large states). India 41.7%.",
    "MoSPI — PLFS Annual Report 2023-24", "2023-24",
    """HP 67 SK 63 CT 59 JH 52 MP 50 AP 49 RJ 49 TN 47 TG 46 MH 44 GJ 43 OR 43 KA 41
       KL 42 UT 42 WB 38 AS 33 UP 33 BR 27 PB 26 JK 34 HR 23 DL 18""")
ind("mpce_rural", "Monthly spending per person (rural)", "prosperity", "₹/month", True,
    "Average monthly per-capita consumption expenditure, rural households (without imputed free items). India ₹3,773.",
    "MoSPI — Household Consumption Expenditure Survey (HCES) 2022-23 Factsheet", "2022-23",
    """AP 4870 AR 5276 AS 3432 BR 3384 CT 2466 GA 7367 GJ 3798 HR 4859 HP 5561 JH 2763 KA 4397
       KL 5924 MP 3113 MH 4010 MN 4360 ML 3514 MZ 5224 NL 4393 OR 2950 PB 5315 RJ 4263 SK 7731
       TN 5310 TG 4802 TR 5206 UP 3191 UT 4641 WB 3239 AN 7332 CH 7467 DH 4184 DL 6576 JK 4296
       LA 4035 LD 5895 PY 6590""")
ind("mpce_urban", "Monthly spending per person (urban)", "prosperity", "₹/month", True,
    "Average monthly per-capita consumption expenditure, urban households (without imputed free items). India ₹6,459.",
    "MoSPI — Household Consumption Expenditure Survey (HCES) 2022-23 Factsheet", "2022-23",
    """AP 6782 AR 8636 AS 6136 BR 4768 CT 4483 GA 8734 GJ 6621 HR 7911 HP 8075 JH 4931 KA 7666
       KL 7078 MP 4987 MH 6657 MN 4880 ML 6433 MZ 7655 NL 7098 OR 5187 PB 6544 RJ 5913 SK 12105
       TN 7630 TG 8158 TR 7405 UP 5040 UT 7004 WB 5267 AN 10268 CH 12575 DH 6298 DL 8217 JK 6179
       LA 6215 LD 5475 PY 7706""")
ind("women_bank_account_pct", "Women with own bank account", "prosperity", "%", True,
    "Women aged 15-49 with a bank or savings account they themselves use (approx. for smaller states/UTs). India 78.6%.",
    "MoHFW/IIPS — National Family Health Survey (NFHS-5) state fact sheets", "2019-21",
    """AP 81.8 AR 74.3 AS 78.5 BR 76.7 CT 81.4 GA 88.3 GJ 70.0 HR 73.5 HP 83.0 JH 80.8 KA 88.7
       KL 78.5 MP 74.7 MH 72.8 MN 74.4 ML 72.9 MZ 71.7 NL 64.2 OR 86.5 PB 81.6 RJ 79.6 SK 83.2
       TN 92.2 TG 84.2 TR 79.0 UP 74.4 UT 82.0 WB 76.2 AN 89.2 CH 82.4 DH 81.6 DL 70.7 JK 82.5
       LA 87.8 LD 92.4 PY 92.2""")
ind("clean_cooking_fuel_pct", "Clean cooking fuel", "prosperity", "% of households", True,
    "Households using clean fuel (LPG, electricity, biogas, natural gas) for cooking (approx. for smaller UTs). India 58.6%.",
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
CAT = ["Coal & lignite", "Gas", "Nuclear", "Large hydro", "Solar", "Wind", "Other RE (bio, small hydro)"]
brk("installed_capacity_by_source", "Installed power capacity by source", "energy", "GW",
    "CEA Installed Capacity Report (location-based, all sectors) + MNRE state-wise RE capacity", "31 Mar 2024 (approx., rounded to 0.1 GW)",
    CAT, """
IN 218.0 25.0 8.2 46.9 81.8 45.9 15.4
RJ 11.0 1.0 1.2 0.4 20.5 5.2 0.2
GJ 15.0 6.0 1.8 2.0 14.2 11.8 0.2
TN 13.0 1.0 2.4 2.2 8.1 10.6 1.1
KA 9.5 0.4 0.9 3.7 9.5 6.0 3.2
MH 24.0 3.0 1.4 3.0 6.3 5.2 3.0
AP 15.0 4.8 0.0 1.8 4.6 4.1 0.6
TG 10.0 0.0 0.0 2.4 4.7 0.1 0.2
MP 22.0 0.0 0.0 2.4 3.5 2.8 0.2
UP 25.0 1.5 0.4 0.5 2.8 0.0 2.3
CT 23.0 0.0 0.0 0.1 1.3 0.0 0.3
OR 9.0 0.0 0.0 2.2 0.5 0.0 0.1
WB 13.0 0.1 0.0 1.3 0.2 0.0 0.4
JH 5.0 0.0 0.0 0.2 0.1 0.0 0.0
BR 9.0 0.0 0.0 0.0 0.2 0.0 0.2
PB 5.7 0.0 0.0 1.1 1.3 0.0 0.7
HR 5.3 0.4 0.0 0.0 1.6 0.0 0.3
DL 0.0 2.2 0.0 0.0 0.3 0.0 0.1
HP 0.0 0.0 0.0 11.1 0.1 0.0 1.0
UT 0.0 0.0 0.0 4.0 0.6 0.0 0.2
JK 0.0 0.2 0.0 3.4 0.1 0.0 0.2
SK 0.0 0.0 0.0 2.3 0.0 0.0 0.1
KL 0.0 0.4 0.0 2.0 1.1 0.1 0.3
AS 0.8 0.6 0.0 0.4 0.2 0.0 0.0
AR 0.0 0.0 0.0 1.2 0.0 0.0 0.1
TR 0.0 1.1 0.0 0.0 0.0 0.0 0.0
""")
cap = BRK[-1]["values"]
ind("installed_capacity_mw", "Installed power capacity", "energy", "MW", True,
    "Total installed generating capacity located in the state, all sectors and sources (approx.; sum of the capacity-by-source breakdown; smaller states/UTs omitted). India ≈ 442 GW (31 Mar 2024).",
    "CEA Installed Capacity Report + MNRE state-wise RE capacity", "31 Mar 2024",
    {k: int(round(sum(v) * 1000)) for k, v in cap.items() if k != "IN"})
ind("solar_capacity_mw", "Solar capacity", "energy", "MW", True,
    "Cumulative installed solar capacity (ground-mounted + rooftop + off-grid share), approx., rounded. India ≈ 81.8 GW.",
    "MNRE — state-wise installed RE capacity", "31 Mar 2024",
    {k: int(round(v[4] * 1000)) for k, v in cap.items() if k != "IN" and v[4] > 0})
ind("wind_capacity_mw", "Wind capacity", "energy", "MW", True,
    "Cumulative installed wind capacity. India ≈ 45.9 GW.",
    "MNRE — state-wise installed RE capacity", "31 Mar 2024",
    "GJ 11823 TN 10603 KA 6019 MH 5207 RJ 5195 AP 4097 MP 2844 TG 128 KL 63")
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
    "Total fertility rate (replacement ≈ 2.1). India 2.0.",
    "MoHFW/IIPS — NFHS-5 state fact sheets", "2019-21",
    """AP 1.70 AR 1.80 AS 1.87 BR 2.98 CT 1.82 GA 1.30 GJ 1.86 HR 1.91 HP 1.71 JH 2.26 KA 1.66
       KL 1.79 MP 1.99 MH 1.71 MN 2.17 ML 2.91 MZ 1.87 NL 1.73 OR 1.82 PB 1.63 RJ 2.01 SK 1.05
       TN 1.76 TG 1.75 TR 1.66 UP 2.35 UT 1.85 WB 1.64 AN 1.30 CH 1.40 DH 1.75 DL 1.62 JK 1.42
       LA 1.30 LD 1.42 PY 1.50""")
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
    "Sex ratio at birth for children born in the 5 years before the survey (approx.; small-UT values are noisy). India 929.",
    "MoHFW/IIPS — NFHS-5 state fact sheets", "2019-21",
    """AP 934 AR 979 AS 964 BR 908 CT 960 GA 838 GJ 955 HR 893 HP 875 JH 899 KA 978 KL 951
       MP 956 MH 913 MN 967 ML 989 MZ 969 NL 945 OR 894 PB 904 RJ 891 SK 809 TN 878 TG 894
       TR 1028 UP 941 UT 984 WB 973 AN 914 CH 838 DH 817 DL 923 JK 976 PY 959""")

# ------------------------------------------------------------------ KNOWLEDGE
ind("literacy_2011", "Literacy rate", "knowledge", "%", True,
    "Literacy rate, population aged 7+, Census 2011. India 74.0%. JK, LA and DH are re-tabulated from 2011 district figures (approx., ±0.3 pt).", "Census of India 2011", "2011",
    {k: s["literacy"] for k, s in STATES.items()})
ind("ger_higher_ed", "Higher-education enrolment (GER)", "knowledge", "%", True,
    "Gross Enrolment Ratio in higher education, ages 18-23 (approx. for smaller states/UTs). India 28.4%.",
    "Ministry of Education — All India Survey on Higher Education (AISHE) 2021-22", "2021-22",
    """CH 64.8 PY 61.5 DL 49.0 TN 47.0 SK 44.0 HP 43.1 UT 41.8 KL 41.3 TG 40.0 AP 36.5 KA 36.2
       AR 35.0 MH 34.7 MN 34.0 HR 32.0 GA 30.0 MP 28.9 RJ 28.6 PB 27.0 WB 26.3 MZ 26.0 JK 25.0
       ML 25.0 UP 24.1 GJ 23.2 AN 23.0 OR 22.1 CT 20.0 TR 20.0 NL 19.6 JH 18.6 AS 17.3 BR 17.1
       LA 14.0 DH 9.0 LD 7.0""")
ind("colleges_per_lakh", "College density", "knowledge", "colleges per lakh (18-23)", True,
    "Colleges per lakh population aged 18-23 (approx., rounded). India 30.",
    "Ministry of Education — AISHE 2021-22", "2021-22",
    """KA 66 TG 52 PY 53 AP 49 HP 47 CH 47 KL 46 UT 40 RJ 40 TN 40 MH 34 GJ 33 HR 32 MZ 32
       MP 30 PB 30 UP 30 GA 30 SK 30 CT 30 MN 28 JK 27 AN 25 NL 25 ML 23 OR 21 AS 21 AR 19
       TR 16 DH 16 WB 12 DL 9 JH 8 LA 8 BR 7""")
ind("women_internet_use_pct", "Women who have used the internet", "knowledge", "%", True,
    "Women aged 15-49 who have ever used the internet (approx. for smaller states/UTs). India 33.3%. TRAI subscriber data is by telecom circle, not state, so this survey measure is used instead.",
    "MoHFW/IIPS — NFHS-5 state fact sheets", "2019-21",
    """AP 21.0 AR 45.1 AS 28.2 BR 20.6 CT 26.7 GA 73.7 GJ 30.8 HR 48.6 HP 49.7 JH 19.1 KA 35.0
       KL 61.1 MP 26.9 MH 38.0 MN 46.0 ML 33.0 MZ 60.0 NL 45.0 OR 24.9 PB 52.1 RJ 33.6 SK 76.7
       TN 46.9 TG 26.5 TR 22.9 UP 30.6 UT 45.7 WB 25.5 AN 62.0 CH 75.9 DH 50.0 DL 64.6 JK 41.0
       LA 58.0 LD 73.0 PY 58.0""")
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
    "Infant deaths per 1,000 live births (approx. for small states/UTs, which SRS reports with high variance). India 28.",
    "Registrar General — Sample Registration System (SRS) Statistical Report 2020", "2020",
    """MP 43 UP 38 CT 38 OR 36 AS 36 RJ 32 ML 29 HR 28 BR 27 JH 25 AP 24 UT 24 GJ 23 TG 21
       AR 21 KA 19 WB 19 HP 19 PB 18 TR 18 JK 17 MH 16 DH 16 TN 13 DL 12 LD 9 CH 8 AN 7 KL 6
       MN 6 PY 6 GA 5 SK 5 MZ 3 NL 3""")
ind("life_expectancy", "Life expectancy at birth", "health", "years", True,
    "Life expectancy at birth, both sexes, 2016-20 (approx., rounded; published for the larger states only). India 70.0.",
    "Registrar General — SRS Abridged Life Tables 2016-20", "2016-20",
    """DL 75.9 KL 75.2 JK 74.2 HP 73.1 MH 72.7 PB 72.6 TN 72.6 WB 72.1 UT 71.0 GJ 70.5 AP 70.3
       HR 69.9 KA 69.8 TG 69.6 OR 69.6 BR 69.5 RJ 69.1 JH 69.0 MP 67.4 AS 67.2 UP 66.0 CT 65.3""")
ind("stunting_pct", "Child stunting", "health", "% of under-5s", False,
    "Children under 5 who are stunted (height-for-age). India 35.5%.",
    "MoHFW/IIPS — NFHS-5 state fact sheets", "2019-21",
    """BR 42.9 ML 46.5 UP 39.7 JH 39.6 GJ 39.0 DH 39.4 MP 35.7 KA 35.4 AS 35.3 MH 35.2 CT 34.6
       WB 33.8 TG 33.1 NL 32.7 TR 32.3 LD 32.0 RJ 31.8 AP 31.2 OR 31.0 DL 30.9 HP 30.8 LA 30.5
       MZ 28.9 AR 28.0 HR 27.5 UT 27.0 JK 26.9 GA 25.8 CH 25.3 TN 25.0 PB 24.5 KL 23.4 MN 23.4
       AN 22.5 SK 22.3 PY 20.0""")
ind("anaemia_women_pct", "Anaemia among women", "health", "% of women 15-49", False,
    "All women aged 15-49 who are anaemic. India 57.0%.",
    "MoHFW/IIPS — NFHS-5 state fact sheets", "2019-21",
    """LA 92.8 WB 71.4 TR 67.2 AS 65.9 JK 65.9 JH 65.3 GJ 65.0 OR 64.3 BR 63.5 DH 62.5 CT 60.8
       HR 60.4 CH 60.3 AP 58.8 PB 58.7 TG 57.6 AN 57.5 PY 55.1 MP 54.7 RJ 54.4 MH 54.2 ML 53.8
       TN 53.4 HP 53.0 UP 50.4 DL 49.9 KA 47.8 UT 42.6 SK 42.1 AR 40.3 GA 39.0 KL 36.3 MZ 34.8
       MN 29.4 NL 28.9 LD 25.8""")
ind("institutional_births_pct", "Institutional births", "health", "% of births", True,
    "Births in a health facility, 5 years before survey (approx. for smaller UTs). India 88.6%.",
    "MoHFW/IIPS — NFHS-5 state fact sheets", "2019-21",
    """KL 99.8 PY 99.9 GA 99.7 TN 99.6 LD 99.6 DH 98.0 KA 97.0 TG 97.0 CH 96.9 AP 96.5 AN 96.4
       RJ 94.9 HR 94.9 MH 94.7 SK 94.7 GJ 94.3 PB 94.3 LA 92.7 JK 92.4 OR 92.2 DL 91.8 WB 91.7
       MP 90.7 TR 89.2 HP 88.2 MZ 85.8 CT 85.7 AS 84.1 UP 83.4 UT 83.2 MN 79.9 AR 79.2 BR 76.2
       JH 75.8 ML 58.1 NL 45.7""")
ind("full_immunization_pct", "Full immunisation", "health", "% of children 12-23 months", True,
    "Children aged 12-23 months fully vaccinated (approx. for smaller states/UTs). India 76.4%.",
    "MoHFW/IIPS — NFHS-5 state fact sheets", "2019-21",
    """OR 90.5 TN 89.7 HP 89.3 LA 88.2 WB 87.8 JK 86.5 DH 86.0 LD 85.4 KA 84.1 GA 81.9 UT 80.8
       SK 80.8 CH 80.6 RJ 80.4 CT 79.7 TG 79.1 HR 77.9 KL 77.8 MP 77.1 PY 76.9 GJ 76.3 PB 76.2
       DL 76.0 MZ 74.8 JH 73.9 MH 73.5 AN 73.2 AP 73.0 BR 71.0 UP 69.6 MN 68.8 AS 66.6 AR 64.9
       TR 63.8 ML 61.5 NL 57.9""")

# ------------------------------------------------------------------ CULTURE
cl = cities()
wonders = load("wonders.json")
wc = {k: 0 for k in STATE_ORDER}
# Fact-check round 2: sites whose nearest listed city lies across a state border.
STATE_FIX = {"keoladeo": "RJ", "army-western": "HR", "afs-pathankot": "PB", "afs-chandigarh": "CH", "itr-chandipur": "OR"}
for w in wonders: wc[STATE_FIX.get(w["id"]) or nearest_state(w["lat"], w["lon"], cl)] += 1
ind("wonders_count", "Wonders on the map", "culture", "count", True,
    "Number of India Civ wonders (data/wonders.json) located in the state (derived; Keoladeo is counted in Rajasthan).",
    "Derived: India Civ wonders.json", "2024", wc)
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
    "Forest cover (canopy density >10%, area >1 ha) as share of geographic area (approx. for smaller UTs). India 21.71%.",
    "Forest Survey of India — India State of Forest Report (ISFR) 2021", "2021",
    """LD 90.3 MZ 84.53 AN 81.74 AR 79.33 ML 76.00 MN 74.34 NL 73.90 TR 73.64 GA 60.62 KL 54.70
       SK 47.08 UT 45.44 CT 41.21 JK 39.15 AS 36.09 OR 33.50 JH 29.76 HP 27.73 MP 25.14 CH 22.88
       DH 20.5 TN 20.31 KA 20.19 WB 18.96 TG 18.93 AP 18.28 MH 16.51 DL 13.15 PY 10.88 BR 7.84
       GJ 7.61 UP 6.15 RJ 4.87 PB 3.67 HR 3.63 LA 1.35""")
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
        "Derived: India Civ military.json (public sources)", "2024", mc)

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

com_path = os.path.join(os.path.dirname(mil_path), "commerce.json")
if os.path.exists(com_path):
    com = json.load(open(com_path, encoding="utf-8"))
    pc = {}
    for t in com["traffic"]:
        if t["kind"] == "port":
            s = nearest_state(t["lat"], t["lon"], cl); pc[s] = round(pc.get(s, 0) + t["value"], 1)
    ind("port_cargo_mt", "Port cargo handled", "commerce", "million tonnes", True,
        "Cargo handled at the major and principal non-major ports listed in commerce.json, summed by state (derived; minor ports omitted, so state totals are lower bounds).",
        "Derived: IPA major-port traffic + state maritime boards (commerce.json)", "2023-24", pc)

apply_provenance(IND, BRK)
dump("indicators.json", {"indicators": IND, "breakdowns": BRK})
from collections import Counter
print(len(IND), "indicators", Counter(i["theme"] for i in IND), len(BRK), "breakdowns")
