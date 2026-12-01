"""Figures that more than one generator writes (states.json via gen_states.py, indicators.json via adv_indicators.py).
Keep each quantity here once so the two files cannot drift apart again (Nov 2026 audit, item 6).

Provenance: values are transcriptions, not parsed files, unless noted (GSDP and the exchange rate are read from
data/provenance/official_2026b.json). See docs/FACTCHECK.md (Round 3).
"""
from adv_common import V

import json as _json, os as _os
# Newer official state tables read on the owner's PC (Dec 2026, issue #27): data/provenance/official_2026b.json.
OFFICIAL_B = _json.load(open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", "provenance", "official_2026b.json"),
                             encoding="utf-8"))

# One exchange rate for every INR -> USD conversion of 2024-25 money values: the FY2024-25 average of the RBI reference
# rate, Handbook of Statistics on the Indian Economy 2025-26, Table 133 (the FY2023-24 average there is 82.79, which
# confirms the 82.8 used before).
INR_PER_USD = round(OFFICIAL_B["rbi_hsie_usd_inr"]["values"]["IN"][1], 2)
GSDP_YEAR = "2024-25"

# GSDP at current prices, Rs lakh crore: RBI Handbook of Statistics on Indian States 2025-26, Table 21 (Rs lakh,
# source NSO). 2024-25 for every state that has it; Nagaland and Ladakh have no 2024-25 estimate yet, so their
# 2023-24 value is used and GSDP_OLDER_YEAR says so.
_G = OFFICIAL_B["hsis_gsdp"]["values"]
GSDP_LAKH_CR = {k: round((v[1] if v[1] is not None else v[0]) / 1e7, 2) for k, v in _G.items()}
GSDP_OLDER_YEAR = {k: "2023-24" for k, v in _G.items() if v[1] is None}
# No published GSDP series: rough game estimates used only in states.json (gsdpYear "2023-24 (est.)")
GSDP_EST_LAKH_CR = V("DH 0.45 LD 0.02")

# Projected population on 1 March 2025, millions (approx., rounded; NCP Technical Group on Population Projections
# 2011-2036, report of 2020). One label everywhere: "2025 projection".
POP_PROJ_2025_MN = V("""UP 241 BR 131 MH 128 WB 101 MP 88 RJ 82 TN 77 GJ 72 KA 68 AP 53.5 OR 46.5 JH 40.6
       TG 38.5 KL 36 AS 36 PB 31 HR 30.5 CT 30.4 DL 22 JK 13.9 UT 11.8 HP 7.5 TR 4.2 ML 3.4
       MN 3.2 NL 2.25 GA 1.6 AR 1.6 PY 1.7 MZ 1.25 CH 1.2 DH 1.0 SK 0.69 AN 0.4 LA 0.3 LD 0.07""")
POP_PROJ_LABEL = "2025 projection (1 March 2025; NCP Technical Group 2020, approx.)"

# National railway network length, wherever a national total is stated: 70,142 broad-gauge route-km
# (PIB, April 2026, https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/apr/doc2026415847301.pdf).
RAIL_BG_ROUTE_KM = 70142
RAIL_BG_ROUTE_KM_SRC = "PIB, April 2026"
