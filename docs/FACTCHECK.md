# Fact-check log

Scope: every curated file in `data/` (states, cities, wonders, resources, infra, routes, history, culture, nature). Ids, schema and required fields are unchanged. Both validators pass afterwards (`data/validate.py`: 0 errors, 0 warnings; `data/validate_history.py`: OK).

## What was checked

- **Point-in-polygon (shapely + DataMeet `pipeline/cache/datameet/Admin2`):** every city is inside its own state (237 of 237). Every wonder, park, peak, pass, infra point and India-located history site falls inside India. The only exceptions are intentional: marine parks (Gulf of Mannar), offshore oil/gas fields, and the sites in Pakistan and Nepal (Harappa, Mohenjo-daro, Taxila, Lumbini), which are labelled as such. All new entries were checked the same way.
- **Coordinates by hand (within about 10 km):** all 61 tier 1–2 cities, all 60 original wonders, about 70 tier 3–4 cities (all state capitals and the hill, pilgrim and port towns), all ports, airports, power plants, IITs, IIMs, refineries and history sites.
- **States:** Census 2011 population, literacy and sex ratio for all 36 (AP/TG and J&K/Ladakh splits, DNH+DD combined), areas, capitals, and the 2023-24 GSDP order.
- **Cities:** Census 2011 UA population for all 53 million-plus UAs (the list is complete), plus facts, titles and current official names (Prayagraj, Chhatrapati Sambhajinagar, Sri Vijaya Puram, Bengaluru, Mysuru, Mangaluru, Belagavi, Kalaburagi, Vijayapura, Ballari, Shivamogga, Hosapete, Rajamahendravaram, Gurugram, Thoothukudi, Puducherry).
- **Infra:** the 12 major ports, 7 operating nuclear sites with capacities, 23 IITs (all in the correct state), IIMs, refinery capacities, and dam and hydro capacities.
- **History:** dates, capitals and rulers for 31 empires; years for 78 events (for example Kalinga −261, Plassey 1757, Third Panipat 1761, Taj 1653, Partition 1947); and the blurbs and coordinates of 126 sites.
- **Culture:** dances, festivals and cuisine checked against their states; Census 2011 religion % for every state (each sums to 100); language % plausibility; the UNESCO intangible heritage list (16 entries, including Deepavali 2025).
- **Nature:** peak and pass elevations, the tiger-reserve list (58), and the Ramsar and biosphere entries.
- **Tone:** neutral wording on religions, communities and contested history. Animal-fight "sports" that have been banned or are under litigation were removed. India's boundaries follow the official depiction (J&K and Ladakh areas are the administered figures, as documented in DATA_SOURCES.md).

## Corrections (old → new)

### states.json (3)
- LD.areaKm2: 30 → 32 (official Lakshadweep land area)
- UP.gsdpUsdBn: 307.2 → 301.0 (MoSPI 2023-24 ≈ ₹24.99 lakh cr. KA is now #3 and UP #4, giving the order MH, TN, KA, UP, GJ)
- UP.perCapitaUsd: 1270 → 1250 (recomputed)

### cities.json (6): provisional → final Census 2011 UA totals
- mumbai: 18,414,288 → 18,394,912
- delhi: 16,314,838 → 16,349,831
- kolkata: 14,112,536 → 14,035,959
- chennai: 8,696,010 → 8,653,521
- hyderabad: 7,749,334 → 7,677,018
- ahmedabad: 6,352,254 → 6,357,693

### wonders.json (3 fixes + 15 added)
- qutub-minar blurb: "fluted brick victory tower" → "fluted red-sandstone victory tower"
- somnath blurb: "facing an ocean with no land until Antarctica" → "tradition holds there is no land between it and Antarctica" (this is a traditional claim, not a fact)
- chilika blurb: "Asia's largest brackish lagoon" → "India's largest coastal lagoon"
- Added missing UNESCO World Heritage Sites: agra-fort, churches-of-goa, pattadakal, darjeeling-railway (Mountain Railways of India), capitol-complex (Le Corbusier), ahmedabad-old-city, ramappa, dholavira, santiniketan, hoysala-belur, charaideo-moidams (2024), maratha-forts (Maratha Military Landscapes, 2025, placed at Raigad), keoladeo, manas, great-himalayan-np. With these, all 44 Indian WHS are covered, except two whose landmarks are already on the map: the Victorian Gothic & Art Deco Ensembles of Mumbai (near CSMT/Gateway) and the Jaipur walled city (Hawa Mahal/Jantar Mantar). They were not added to avoid stacking points.

### infra.json (9 added)
- port-vadhavan-port (under construction; approved 2024 as the 13th major port)
- 8 IIMs that were missing, completing the set of 21: Ranchi, Kashipur, Amritsar, Bodh Gaya, Jammu, Sambalpur, Sirmaur, Visakhapatnam

### resources.json (1)
- sugarcane-pravara-ahmednagar label: "Pravara (Ahmednagar)" → "Pravara (Ahilyanagar)" (city renamed in 2024; the id is unchanged)

### nature.json (1)
- mgmnp blurb: "south-west of Port Blair" → "south-west of Sri Vijaya Puram (Port Blair)"

### history.json (8)
- event "Alexander reaches the Indus": year −327 → −326 (crossing of the Indus and the battle with Porus)
- event "Death of Aurangzeb": lat/lon 19.9, 75.3 (Khuldabad burial) → 19.09, 74.74 (he died at Ahmednagar); blurb now names Ahmednagar (now Ahilyanagar)
- event 1943 Azad Hind: blurb implied the government was proclaimed at Port Blair → proclaimed in Singapore (Oct 1943), tricolour raised at Port Blair (now Sri Vijaya Puram) in Dec 1943
- event 1951: "Over 170 million voters take part" → "About 173 million eligible voters…" (turnout was about 45%)
- site cellular-jail blurb: "in Port Blair" → "in Sri Vijaya Puram (Port Blair)"
- empire mughal blurb: "produced … a quarter of world GDP" → "an economy some historians put at about a quarter of world output" (this is an estimate)

### culture.json (5)
- AP.sports: "Kodi pandalu (Sankranti cockfight tradition)" → "Kho-kho" (cockfighting is illegal)
- AS.sports: "Buffalo fights (Moh juj, Bhogali Bihu)" → "Dhopkhel (traditional ball game)" (banned or under litigation)
- AS.sports: "Bulbul fights" → "Badminton" (same reason)
- GA.sports: "Dhirio (bull fights, banned)" → "Cricket"
- DL.crafts: "Ivory-style carving" → "Dariba Kalan silverwork"

**Total: 59 changes** (states 3, cities 6, wonders 18, infra 9, resources 1, nature 1, history 8, culture 5). routes.json: no changes.

## Remaining doubts (left unchanged)
- The 2023-24 GSDP figures for KA, UP and GJ are within about 3% of each other, so their order depends on the source (MoSPI or state budget estimates).
- The coordinates of the new IIM campuses (Ranchi, Amritsar, Sambalpur, Visakhapatnam) and the Charaideo moidams are approximate and believed to be within about 10 km.
- Gorichen peak's coordinates (27.32, 92.15) may be some distance south of the true summit. Not verified.
- A few small-town 2011 populations (Imphal UA, Ayodhya/Faizabad, Gandhinagar UA) depend on how the UA is defined.
- RAPS (Rawatbhata) capacity, about 1,880 MW, depends on whether RAPP-8 is counted as operating.

---

# Round 2: advisor datasets, districts, peaks and sources (Nov 2026)

**Scope:** `indicators.json` (59 indicators, 2 breakdowns), `military.json` (144 sites), `hazards.json` (27 zones, 43 events), `commerce.json` (17 flows, 50 traffic points), `districts.json` (80+ records spot-checked), `nature.json` peaks and `sources.json`. Everything was checked against the named source and vintage from memory; nothing was fetched. A value that was plausible but could not be pinned down was left alone if its description already says "approx." (the UI shows an ≈ badge for those). The same fixes were made in the generator scripts under `data/gen/` so that a rebuild does not undo them.

## What was verified and left unchanged
- **Indicators, coherence of national totals:** state GSDP sums to ₹303 lakh cr against national GDP of ₹295.4 lakh cr (the 2.6% gap is explained in the description). Installed capacity by source sums to 441 GW for India (coal and lignite 218, gas 25, nuclear 8.2, large hydro 46.9, solar 81.8, wind 45.9, other RE 15.4), and the listed states sum to 436.5 GW. Solar by state sums to exactly 81.8 GW. Wind sums to 45.98 GW (MNRE 45.89). The nuclear split matches the plants (RAPS 1.18, Kakrapar 1.84, Tarapur 1.4, Kudankulam + Madras 2.44, Kaiga 0.88, Narora 0.44 = 8.18 GW). Coal by state sums to 1,001 MT against 997 MT nationally. Census 2011 population sums exactly to 1,210,854,977. NH length is 1.44 lakh km against about 1.46 lakh km. Rail route-km is 68,791 against about 68,600. Domestic GST across states is about ₹14.9 lakh cr, which fits FY24 gross GST of ₹20.2 lakh cr less IGST on imports. Startups across the 20 largest states total 1.38 lakh against about 1.4 lakh. Projected 2025 population sums to 1,409 mn. There are 62 cantonments, 23 IITs, 21 IIMs and 20 functional AIIMS, each assigned to the correct state.
- **Indicator values checked:** MPI 2023 state values (exact); HCES 2022-23 rural and urban MPCE (exact); NFHS-5 TFR, stunting, anaemia, institutional births and SRB; SRS 2020 IMR; ISFR 2021 forest cover; Census 2011 density, decadal growth, child sex ratio and literacy for the large states; the revised 2023-24 coastline lengths; RBA flood-prone areas; MoRTH NH km; port cargo (derived and consistent with commerce.json).
- **military.json:** every site is publicly known and located correctly at city level. All 7 Army commands, the 3 Navy commands and the 7 IAF commands are in their stated cities (Northern–Udhampur, Western–Chandimandir, SW–Jaipur, Central–Lucknow, Eastern–Kolkata, Southern–Pune, ARTRAC–Shimla; WNC–Mumbai, ENC–Visakhapatnam, SNC–Kochi; WAC–Subroto Park, SWAC–Gandhinagar, CAC–Prayagraj, EAC–Shillong, SAC–Thiruvananthapuram, TC–Bengaluru, MC–Nagpur), and the branch and kind fields are correct. The file has no strategic-forces, nuclear-weapon, SSBN or undisclosed sites, so nothing was removed.
- **hazards.json:** event years, epicentres and the official or commonly cited tolls are consistent with official figures (for example Latur 9,748; Odisha 1999 9,887; tsunami 10,749; Kerala 2018 483; Bhopal 3,787 official immediate toll; Kosi 527; Malin 151; Pettimudi 70). The zone labels make sense.
- **commerce.json:** FY24 major-port cargo matches IPA (Paradip 145.4, Deendayal 132.4, JNPA 85.8, Visakhapatnam 81.1; the 12 major ports total about 818 MT against 819 MT reported), as does Mundra at about 180 MT. FY24 AAI passenger figures also match: DEL 73.7, BOM 52.8, BLR 37.5, HYD 25.0, MAA 20.9, CCU 19.8. The freight-corridor lengths are correct: EDFC 1,337 km, WDFC 1,506 km, GQ 5,846 km, NW-1 1,620 km, NW-2 891 km, NW-3 205 km.
- **districts.json:** Census 2011 population, literacy and sex ratio were spot-checked for the 70 largest districts, all metro districts (Delhi ×13, Mumbai ×2, Kolkata, Chennai, Hyderabad, Bengaluru Urban, Gurugram, Gautam Buddha Nagar, Medchal-Malkajgiri), Puducherry ×4, Sikkim ×6 and Goa ×3. All match the Census PCA. HQs and notes for about 140 post-2011 districts in AP, AR, CT, DL, GJ, LA, MN, MP, MZ, NL, PB, RJ, TG, TN, TR, UP and WB were checked: formation years, parents and HQs are correct and the notes are neutral. District populations sum exactly to the India total.

## Corrections (old → new)

### indicators.json (16 values, 2 removed, 9 descriptions)
- sex_ratio_2011.LA: 853 → 750 (Leh 690 and Kargil 810 combined: 117,533 F / 156,756 M)
- sex_ratio_2011.JK: 889 → 892 (889 is undivided J&K; 892 excludes Ladakh)
- sex_ratio_2011.DH: 711 → 706 (DNH 774, Daman 534 and Diu 1,031 combined)
- literacy_2011.LA: 77.2 → 74.2 (77.2 was the figure for Leh district alone; Kargil is 71.3)
- literacy_2011.JK: 67.2 → 67.0 (excluding Ladakh)
- urban_pct_2011.LA: 16.8 → 22.6 (Leh 34.2% and Kargil 11.6% urban combined)
- urban_pct_2011.JK: 27.4 → 27.5 (excluding Ladakh)
- unesco_whs_count.GA: 2 → 1 (Churches & Convents only: no Western Ghats or Maratha component lies in Goa; India's state-component total is now 50 for 44 properties)
- military_sites_count: CH 3 → 2, HR 1 → 2, HP 2 → 1, PB 2 → 3, WB 8 → 7, OR 2 → 3. The "nearest listed city" method had put Chandimandir in Chandigarh, AFS Pathankot in Himachal and ITR Chandipur in West Bengal. Explicit overrides are now in adv_indicators.py (STATE_FIX).
- wonders_count: UP 4 → 3, RJ 6 → 7 (Keoladeo had been assigned to Mathura instead of Bharatpur)
- rural_tap_water_pct.SK: 100 → removed; rural_tap_water_pct.LD: 100 → removed. 100% JJM coverage for Sikkim and Lakshadweep could not be confirmed.
- Descriptions changed: sex_ratio_2011, literacy_2011 and urban_pct_2011 now say how JK, LA and DH were re-tabulated (literacy and urban are marked approx.); rural_tap_water_pct notes the omissions; installed_capacity_mw states the India total (≈ 442 GW) and that smaller states are omitted; coal_production_mt notes that the state sum is slightly above the national total; wonders_count and military_sites_count describe the corrected assignment.

### states.json (7; same data as above, which indicators.json reads)
- LA.sexRatio 853 → 750; LA.literacy 77.2 → 74.2; LA.urbanPct 16.8 → 22.6
- JK.sexRatio 889 → 892; JK.literacy 67.2 → 67.0; JK.urbanPct 27.4 → 27.5
- DH.sexRatio 711 → 706

### hazards.json (2)
- zone fl-brahmaputra label: "Brahmaputra & Barak valley flood plains (Assam)" → "Brahmaputra valley flood plains (Assam)" (the polygon does not cover the Barak valley)
- event wayanad-2024 blurb: "(approx.; over 100 more missing)" → "(toll approx.; dozens more were listed missing)". The official count of missing people fell as identification progressed.

### nature.json (5 peaks added; all in India-administered territory)
- Saser Kangri II East 7,518 m (34.806, 77.806), Ladakh
- Jongsong Peak 7,462 m (27.881, 88.136), Sikkim–Nepal–Tibet tripoint
- Mana Peak 7,272 m (30.881, 79.616), Uttarakhand
- Mukut Parvat 7,242 m (30.949, 79.570), Uttarakhand
- Changabang 6,864 m (30.497, 79.925), Uttarakhand
- Saser Kangri I, Mamostong Kangri and Rimo I were already present with correct heights. K2 is not in India-administered territory and was not added.
- (Generator only) n_build.py now has the Round 1 mgmnp blurb fix ("Sri Vijaya Puram (Port Blair)"), so a rebuild keeps it.

### districts.json (4 dataNotes)
- as-bajali, as-biswanath, as-hojai, as-tamulpur: each dataNote now begins with "NOT A CURRENT DISTRICT". It says the Assam cabinet merged the district back into its parent (Barpeta, Sonitpur, Nagaon, Baksa) on 31 Dec 2023, before the delimitation boundary freeze; that Assam has had 31 districts since; that no restoration had been notified to our knowledge; and that the record is kept only because OSM still maps the polygon. The records were not deleted. validate_districts.py still prints its intended warning "AS: 35 districts, expected 31".

### sources.json (4 vintages, 2 entries added)
- military.json vintage 2024 → 2025 (includes the BrahMos Lucknow facility, 2025)
- commerce.json freight corridors 2024 → 2024-25 (WDFC status as of 2025)
- indicators rural tap water 2024 → late 2024; startups 2024 → mid-2024 (to match the indicator vintages)
- Added: "indicators.json: IITs, IIMs, AIIMS counts" (2024) and "indicators.json: derived counts" (2025)

**Round 2 total: 42 changes** (indicators 16 values + 2 removals; states 7; hazards 2; peaks 5 added; districts 4 notes; sources 4 vintages + 2 entries). No indicator was removed in full; none was judged substantially wrong.

## Remaining doubts (Round 2, left unchanged)
- **Merchandise exports, Gujarat (125 USD bn):** FY24 state-of-origin figures are reported anywhere from about 116 to 135 bn depending on the release. The value is marked approx.
- **Small-state and UT values** in PLFS (unemployment for A&N and Lakshadweep at about 11%), AISHE GER (SK, AR, MN, LA, DH, LD) and per-capita electricity (DNH&DD about 14,000 kWh) are noisy or rely on memory. All are marked approx.
- **AP/TG Census 2011 split:** indicators/states use AP 49,577,103 and TG 35,003,674, which include the 7 Polavaram mandals moved to AP in 2014. districts.json sums to the plain district split (AP 49,386,799, TG 35,193,978). Both are defensible but they are not reconciled.
- **Solar by state (RJ 20.5 GW, MH 6.3 GW):** MNRE's March 2024 state table may put Rajasthan nearer 22 GW. Left as is because the state values sum exactly to the national 81.8 GW.
- **JNPA FY24 cargo:** 85.8 MT is kept (IPA FY24). About 90+ MT is the FY25 figure.
- **Delhi districts:** the 13-district list follows the 2025 reorganisation, and Shahdara is not listed separately. Not verified independently.
- **AP 2025 districts (Markapuram, Polavaram):** these depend on the late-2025 notifications. Not verified independently.
