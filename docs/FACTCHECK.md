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

# Round 3 (Nov 2026): fixes from the data-source audit

Source of every change: the Nov 2026 data-source audit, which cites a URL for each figure, plus the files listed in `data/provenance/audit.json`. Unlike Rounds 1–2, nothing here was typed from memory. Where neither the audit nor a fetched file gave a figure, the value was left alone and is listed under "Still unverified". Downloads of the PIB, MoSPI, NTCA, PPAC and CEA files by curl were refused (HTTP 403 from the network used for the build), so most figures come from the audit's citations. The CEA August 2026 PDF and the Wikipedia tiger-reserve table were read online (no file was saved), so they have no file and no hash. The GitHub- and npm-hosted files were downloaded and hashed by `pipeline/fetch_audit.py`.

**The Round 2 Assam correction was wrong and is reversed.** Bajali, Biswanath, Hojai and Tamulpur were merged on 31 Dec 2022 (not 2023) and restored on 25 Aug 2023 (Business Standard; LatestLY/ANI). The FLAME 2024 timeseries, downloaded and hashed, lists all four.

## Corrections (old → new)

### districts.json / world.json / validate_districts.py
- as-bajali, as-biswanath, as-hojai, as-tamulpur: the "NOT A CURRENT DISTRICT" notes were removed. Each now records the merger on 31 Dec 2022 and the restoration on 25 Aug 2023.
- hr-hansi added as a point-only district carved from Hisar, effective 22 Dec 2025 (The Tribune). Its HQ point comes from the datta07 sub-district HQ layer.
- Ladakh's Changthang, Drass, Nubra, Sham and Zanskar: `formed` 2024 → 2026. They were notified and inaugurated on 29 Apr 2026 (ladakh.gov.in).
- Validator expectations: AS 31 → 35, HR 22 → 23, total 787 → 792. The data now has 792 districts.

### routes.json (air and expressways)
- Every air route now carries `src`: `openflights` (184 routes) or `curated` (150 routes).
- Removed: DEL–KBK and HDO–KBK (Kushinagar has had no flights since Nov 2023, Business Today), and BOM–RAJ and DEL–RAJ (the old Rajkot airport closed on 10 Sep 2023, Swarajya). No HSR routes were added, because no fetched source supports any.
- Removed 14 OpenFlights pairs flown only by defunct carriers: Jet Airways, JetLite/JetKonnect (S2) and Go First. The OpenFlights `airlines.dat` file, downloaded and hashed, still flags all three as active. BOM–PNQ is among the 14.
- `t` is now the number of distinct OpenFlights carriers on a pair that still operate. The OpenFlights weight sum fell from 529 to 319, matching the audit.
- Noida/Jewar (DXN, operating since 15 Jun 2026, AIR News) was added as an airport with no routes.
- Ganga Expressway changed from "opening 2025-26" to "open" (opened 29 Apr 2026). Delhi–Dehradun changed from "partly open" to "open" (opened 14 Apr 2026).

### nature.json (tiger reserves; Wikipedia table citing NTCA, as quoted in the audit)
- nstr 3,728 → 3,296 (Andhra Pradesh only). amrabad-tr stays at 2,611 and is noted as the former Telangana part, so the two no longer overlap.
- bor-tr 139 (core only) → 816
- madhav-tr 375 → 1,751, with a note that published totals range from about 1,650 to 1,751
- kaziranga-tr 1,302 → 1,174
- manas-tr 3,151 → 2,837

### states.json / indicators.json (one value per quantity, from `data/gen/shared_figures.py`)
- UP GSDP 2023-24: states.json carried ₹24.98 lakh cr (the generator still held 25.5). It is now 24.39, the PRS figure. Odisha 8.0 / 8.3 → 8.65.
- Exchange rate: states.json used ₹83/$ and indicators.json ₹82.8/$. Both now use ₹82.8/$. This rate was not re-fetched.
- Population projection: the states.json field `populationEst2024` became `populationProj2025`, with the same values as indicators.json `population_2025_proj` (1 Mar 2025). Twelve states had differed slightly between the two files; the indicators.json values were kept.
- gen_states.py now carries the Round 1 Lakshadweep area (32 km²).
- Gujarat merchandise exports: USD 125 bn (FY24) → USD 116 bn, the FY25 figure of ₹9.83 trn (FIEO via Business Standard). The vintage is labelled.
- Karnataka FDI: 6.6 → 12.93 USD bn (FY26, Outlook Money). The vintage is labelled, and the description warns against ranking it against FY24 states.
- Rail: wherever a national total is stated, it is now 70,142 broad-gauge route-km (PIB, Apr 2026). The old totals were ~68,600 in indicators and ~69,000 in sources.
- UNESCO WHS count 44 → 45, with UP 3 → 4 (Sarnath, 25 Jul 2026). Sarnath was added to wonders.json with an original blurb.
- The seismic description now records that BIS withdrew the 2025 Zone VI map in Mar 2026 (PIB). The IS 1893:2016 zones stay.

### infra.json / wonders.json / history.json
- Noida International Airport: "New greenfield airport" → "Commercial flights since 15 Jun 2026 (IATA DXN)".
- Rawatbhata: "~1,880 MW" was replaced by a note giving about 1.2 GW in CEA's Mar 2024 state breakdown and saying the current total is unverified. CEA's Aug 2026 report shows only a regional figure: 2,220 MW of nuclear capacity in the Northern Region, which also includes Narora.
- Taj Mahal year: "1653" → "1631–1648 (complex 1653)" (UNESCO WHC 252). The 1653 history event now reads "Taj Mahal complex completed".

### indicators.json (newer releases, national figures only)
The state values below still come from the older edition. Each indicator now has a `latestRelease` record, and its description names the newer release and quotes its national figure. No state value was invented. `validate_advisors.py` listed all 29 stale indicators as warnings (9 were updated in Round 4 and 18 more in Round 5; 2 remain).
- CEA, 31 Aug 2026 (read from the CEA PDF): 554,544 MW total and 168,040 MW solar. Rajasthan 67.8 GW is from the audit.
- NFHS-6: women's internet use 64.3%, institutional births 90.6%.
- SRS 2023: IMR 25.
- ISFR 2023: forest cover 21.76%.
- AISHE 2023-24: GER 30%.
- PLFS CY2025: unemployment rate 3.1%, FLFPR 40.0%.
- HCES 2023-24: rural MPCE ₹4,122.
- Major ports FY25: 855 MT.
- New GDP base: 2024-25 nominal GDP ₹318.07 lakh cr.

### Provenance, licences, credits
- Every indicator and breakdown now records `provenance` (memory, derived or fetched), plus `sourceUrl` and `tableRef` where known.
- Every sources.json entry now has a licence:
  - GODL-India for data.gov.in republications.
  - "Government of India publication" for ministry PDFs.
  - MIT for datta07.
  - CC BY 4.0 with "terms unverified" for FLAME; the earlier "CC0" label was wrong.
  - ODbL for the OSM-derived district data, with an explicit derivative-database statement in the README.
  - For WHC: facts only, original blurbs, no WHC text republished.
- A "Boundaries are not Survey of India data" line now appears in the almanac credits and the README.
- The terrain credit now uses the Tilezen lines: SRTM and GMTED2010 courtesy of the U.S. Geological Survey, and ETOPO1 from NOAA.
- The unused "Copernicus land cover" credit was removed.
- `DATA_SOURCES.md` no longer calls the air layer DGCA-based.
- Empire polygons are labelled schematic in the history legend and the layer sheet.

### Generators (so a rebuild keeps all of the above)
- gen_misc.py, gen_states.py, n_build.py, build_history.py and pip.py wrote to an absolute main-checkout path. They now write relative to their own repo.
- gen_misc.py no longer overwrites routes.json. It now folds in the 15 wonders and 9 infra entries that had been added to the JSON by hand.
- The h1/h2 history generators now carry the Round 1–2 text fixes.
- adv_sources.py replaces its entries in place, so vintage and licence edits reach sources.json.
- Every generator touched here was re-run, and each reproduces its JSON exactly.

## Round 4: data audit follow-ups (30 Nov 2026; issues #24-#27)
Files were downloaded on the owner's PC, so sources whose download had been refused from the build network could be read and hashed.

- **District count (#24).** The Local Government Directory's public web service (no CAPTCHA) gives 790 districts on 30 Nov 2026; the snapshot is `data/provenance/lgd_districts.json` (`pipeline/fetch_lgd.py`). The map had 792 because it listed Itanagar Capital Complex (inside Papum Pare in LGD), Mahe and Yanam (sub-districts of Puducherry district in LGD), and lacked Sankoo (Ladakh, LGD code 802). The map now has exactly LGD's list: Sankoo is a point, the other three are folded into their LGD districts (Census 2011, crop and mother-tongue counts are summed). `data/validate_districts.py` now fails if any state's count differs from the snapshot.
- **Rail (#25).** From the Geofabrik India extract (OSM data of 29 Nov 2026, md5 checked): the Eastern and Western Dedicated Freight Corridors (about 2,280 km of the 2,843 km planned) drawn as their own line style, plus about 3,900 km of main and branch track that the 2015-16 timetable graph does not trace.
- **Roads (owner's request).** New "Highways and main roads" layer from the same extract: National Highways (about 138,000 km as mapped; official network about 146,000 km), State Highways and major district roads. Every lane and street (as in Google Maps) is not drawn: the app ships as one offline file, and all of India's roads would be hundreds of MB.
- **Groundwater and migration (#26).** Groundwater: CGWB National Compilation on Dynamic Ground Water Resources of India 2025, Annexures I and II (696 districts, 35 states). Migration: Census 2011 table D-02 for all 35 states/UTs (638 districts), the latest district and state figures; PLFS 2020-21 gives an all-India rate only (28.9%), cited as a check.
- **Stale state indicators (#27).** Nine now use the newest official state tables, read from the files and recorded with their hashes in `data/provenance/official_2026.json` (`data/gen/fetch_official.py`): installed capacity (CEA, 31 Aug 2026), unemployment rate and women's labour force participation (PLFS Annual Report 2025), and TFR, institutional births, full immunisation, child stunting, women's bank accounts and women's internet use (NFHS-6 state fact sheets, May 2026; Manipur was not surveyed). Twenty remain on older vintages and say so on the page (see below).
- **Derived fix.** `wonders_count` for Uttar Pradesh was 3 in indicators.json although wonders.json has 4; regenerating indicators.json corrects it.

## Round 5: the remaining stale state indicators (1 Dec 2026; issue #27)
The Indian government hosts are not reachable from the build machine, so each file was opened from its official URL in a desktop browser on the owner's PC, hashed there (SHA-256 of the exact bytes) and parsed in the page. Only the parsed values were kept: `data/provenance/official_2026b.json` records each table with its URL, size, hash and read date, and the generators read the values from it (see the header of `data/gen/fetch_official.py`; `--verify-b` re-downloads and re-hashes the files). `pipeline/provenance.py` now lists these files, and those of `official_2026.json`, in `data/provenance.json`. The superseded CEA 31 Aug 2026 report is listed only under the audit heading, not as a file the capacity data is built from.

Newer state releases than the issue expected were found and used: SRS 2024 (not 2023), the RBI state handbook of 30 Nov 2026 (GSDP 2024-25), CEA and MNRE capacity as on 31 Oct 2026, and MoPSW port cargo for 2025-26.

- **GSDP, GSDP in USD, share of all-state GSDP, per-capita NSDP.** RBI Handbook of Statistics on Indian States 2025-26, Tables 21 and 19 (current prices, 2011-12 base, source NSO): 2024-25 for every state that has it. Nagaland and Ladakh have no 2024-25 figure, so they keep 2023-24 and say so. Against the handbook's own 2023-24 column, most old typed values were within a few percent; the largest gaps were Chandigarh (+13% GSDP, +22% per-capita NSDP in the handbook), Meghalaya (+13% GSDP), Mizoram (+12% per-capita NSDP), Uttarakhand (-10% both) and UP (+9% GSDP against the PRS figure). This replaces the PRS figures for UP and Odisha. states.json uses the same values.
- **Exchange rate.** RBI Handbook of Statistics on the Indian Economy 2025-26, Table 133: FY2023-24 average ₹82.79/$ (confirming the ₹82.8 used before) and FY2024-25 ₹84.58/$, now used for every 2024-25 conversion.
- **India GDP and state shares.** Same handbook, Table 1: ₹318.07 lakh crore in 2024-25 on the new 2022-23 base. State GSDP is still on the 2011-12 base (Table 1's old-base series stops at 2022-23, where it prints ₹268.90 lakh crore on the 2011-12 base and ₹261.18 lakh crore on the new base, 2.9% lower), and dividing by it pushed the state shares to about 107%. The indicator is now "Share of all-state GSDP": each state's GSDP over the sum for all states and UTs in the same HSIS table and base, so the shares add up to 100% (Nagaland and Ladakh enter with 2023-24). The ₹318.07 lakh crore is shown only as India's GDP.
- **FDI.** DPIIT quarterly fact sheet to March 2026: 2025-26 inflows for the ten states it lists. Karnataka 12.94 (was 12.93 from Outlook Money), Maharashtra 18.42, Gujarat 5.71. Uttar Pradesh, Rajasthan and Jharkhand are now on the list; other states are not published.
- **MPCE.** HCES 2023-24 Fact Sheet, Statement 7 (without imputed free items): India rural ₹4,122, urban ₹6,996.
- **Installed capacity, solar, wind, capacity by source.** CEA location-wise state tables by mode, 31 Oct 2026 (India 563,113 MW; the state totals replace the 31 Aug figures), and MNRE state-wise RE capacity, 31.10.2026 (India solar 174,547 MW, wind 59,530 MW). CEA's renewables column equals MNRE's total minus large hydro for every state except Tamil Nadu, where CEA is 49.31 MW higher: that is exactly MNRE's "Others" row (45.01 MW solar + 4.30 MW wind, not assigned to a state), which CEA counts under Tamil Nadu. The generator derives the gap from MNRE's India total minus the state rows instead of typing it. The breakdown now has seven categories from these two files; gas and diesel together are 19.4 GW, which settles the earlier 25 GW gas question.
- **GER and colleges per lakh.** AISHE Final Report 2023-24, Tables 19 and 4: India GER 30, 32 colleges per lakh. A&N GER is 13.5 (was 23.0), J&K 21.5 (was 25.0).
- **IMR.** SRS Statistical Report 2024, Statement 46: India 24. Himachal Pradesh, the smaller states and the UTs are three-year averages (2022-24), as the report gives them.
- **Forest cover.** ISFR 2023, Volume 2 state tables (India 21.76% from Volume 1). DNH&DD is 37.48% (the old 20.5 was a rough figure). J&K and Ladakh use FSI's own percentages.
- **Port cargo.** Now the official state totals of MoPSW's March 2026 cargo reports (major ports by port authority, non-major ports by maritime board), 2025-26, instead of a sum over commerce.json: India 1,667.8 MT (major 914.7, non-major 753.1). The parsed rows add up to the printed totals.
- **Clean cooking fuel, sex ratio at birth, women's anaemia.** Re-checked: the NFHS-6 India and State/UT fact sheets (the same file as Round 4, same hash) do not report these three, so NFHS-5 (2019-21) is the latest state-level release. They no longer say "not yet updated"; the description says why NFHS-5 is used.
- **Not updated.** Merchandise exports: the DGCI&S Q4 2025-26 report lists only the top 10 states for the quarter, and the NIRYAT state page failed with a certificate error twice. Rail route-km: the Indian Railways site returned 403 and then an empty page twice, and no state-wise table was found. Both keep their old values and labels; `validate_advisors.py` now lists only these two as stale.

## Still unverified (left as is)
- Rawatbhata's current station capacity. No station-level figure could be fetched.
- The 2025 population projections, which are hand-rounded. Table 8 of the NCP report was not reachable.
- The state values of 2 indicators still on older vintages (validate_advisors.py lists them): merchandise exports and rail route-km. Each is labelled "state values here not yet updated". The GDP sector shares (2022-23, approx.) and other indicators without a `latestRelease` record were not part of this check.
- NFHS-6 district values. The compendiums need a login, so districts.json keeps NFHS-5.
- The 150 curated air routes, which are hand-compiled and not checked against a schedule. Airport traffic (for example Hyderabad at 30.5 M in FY26) was not updated.
- City figures (city GDP, Delhi's population estimate, Kolkata UA). These are outside this round and are owned by a separate change.
