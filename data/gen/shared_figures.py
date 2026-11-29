"""Figures that more than one generator writes (states.json via gen_states.py, indicators.json via adv_indicators.py).
Keep each quantity here once so the two files cannot drift apart again (Nov 2026 audit, item 6).

Provenance: values are transcriptions, not parsed files, unless noted. See docs/FACTCHECK.md (Round 3).
"""
from adv_common import V

# One exchange rate for every INR -> USD conversion of 2023-24 money values: the FY2023-24 average RBI reference
# rate as labelled in the repo since Round 1. Not re-fetched (RBI HSIS links redirected to the RBI home page during
# the audit); see FACTCHECK Round 3, "unverified".
INR_PER_USD = 82.8

# GSDP at current prices, 2023-24, Rs lakh crore. UP 24.39 and Odisha 8.65 per PRS state budget figures as quoted by
# the Nov 2026 audit (Wikipedia list citing PRS). Other values are the Round 2 transcriptions (approx.).
GSDP_LAKH_CR = V("""MH 40.4 TN 27.2 KA 25.0 GJ 24.6 UP 24.39 WB 17.0 RJ 15.3 TG 14.6 AP 14.4 MP 13.6
 KL 11.5 DL 11.1 HR 10.9 BR 8.5 OR 8.65 PB 7.4 AS 5.7 CT 5.1 JH 4.6 UT 3.5 JK 2.4 HP 2.1
 GA 1.0 TR 0.81 CH 0.55 PY 0.49 ML 0.47 MN 0.46 SK 0.45 AR 0.38 NL 0.37 MZ 0.33 AN 0.12""")
# No published GSDP series: rough game estimates used only in states.json (gsdpYear "2023-24 (est.)")
GSDP_EST_LAKH_CR = V("DH 0.45 LA 0.07 LD 0.02")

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
