# Data sources for the curated datasets

**Data as of:** Compiled November 2026; each figure reflects its source's vintage. `data/sources.json` lists every dataset used in the app with its source, vintage (date) and licence.

The gameplay datasets in `data/` (`states.json`, `cities.json`, `wonders.json`, `resources.json`, `infra.json`, `routes.json`) were put together by hand from the public sources listed below. **All figures are approximate.** They are rounded and meant for a game-style visualisation, not for research or official use. All flavour text (state mottos, city titles, district names, wonder blurbs) is original writing for this project.

Run `python3 data/validate.py` to check them against the interfaces in `src/core/types.ts`.

## States and UTs (`states.json`)
- **Population, literacy, sex ratio, urban %:** Census of India 2011 (Office of the Registrar General & Census Commissioner). Andhra Pradesh and Telangana use the post-2014 district split of the 2011 figures. J&K and Ladakh use the post-2019 split. Dadra & Nagar Haveli and Daman & Diu (`DH`) are summed or population-weighted.
- **`populationProj2025`:** projected population on 1 March 2025, approx. and rounded, from the MoHFW / National Commission on Population Technical Group report "Population Projections for India and States 2011-2036" (2020). The same values are `population_2025_proj` in `indicators.json` (both come from `data/gen/shared_figures.py`). These are not official counts.
- **Area:** Survey of India / Census 2011 state areas. For J&K and Ladakh this is the area India administers.
- **GSDP (`gsdpUsdBn`, `gsdpYear`):** state GSDP at current prices (2011-12 base, source NSO) for 2024-25 from the RBI Handbook of Statistics on Indian States 2025-26, Table 21, read into `data/provenance/official_2026b.json`. Nagaland and Ladakh have no 2024-25 figure yet, so they show 2023-24 (`gsdpYear` says so). Converted at ₹84.58 per US$, the FY2024-25 average from the RBI Handbook of Statistics on the Indian Economy 2025-26, Table 133, the one rate used everywhere (`data/gen/shared_figures.py`). The values are shared with `indicators.json`. DNH&DD and Lakshadweep have no published series; their figures are estimates marked "(est.)".
- **Per capita:** derived as GSDP ÷ `populationProj2025`, so it is only indicative.
- **Rainfall:** India Meteorological Department (IMD) normal annual rainfall by state / meteorological subdivision, rounded.
- **Languages:** Census 2011 language tables and state official-language acts. Only the primary languages are listed.

## Cities (`cities.json`)
- **`population`:** Census of India 2011 urban agglomeration (UA) population where a UA exists, otherwise the city or town. A few small towns use approximate town figures.
- **`populationEst`:** rough current estimates. For the biggest metros these are informed by UN World Urbanization Prospects agglomeration estimates. Elsewhere they are a simple growth factor on the 2011 figure.
- **`gdpUsdBn`:** given only for about 28 large metros. These are loose metro-economy estimates drawn from published think-tank / consultancy studies (e.g. Oxford Economics, Brookings Global Metro Monitor) and state data. They have wide error bars.
- **Tier rule:** 1 = 8 largest metros; 2 = other million-plus UAs (Census 2011); 3 = 250k–1M; 4 = smaller.
- **Coordinates:** standard city-centre coordinates (two decimals), cross-checked against the DataMeet state boundaries in `pipeline/cache`.
- **Yields:** counts from fetched tables for each city's Census 2011 district(s): workers counted for Food (farm), Production (industry), Science (sections J–M) and Culture (arts and other services, R–U) from Census 2011 B-04, a GSDP-share estimate for gold (RBI state GSDP) and places of worship (Overture Places). Each count is shown on a 1–30 display scale, and the city panel shows the count and the rule. See `pipeline/README.md`, "City yields".
- **Facts:** short, commonly documented facts (UNESCO listings, founding dates, institutions).

## Wonders (`wonders.json`)
- UNESCO World Heritage Centre list for India, plus Archaeological Survey of India (ASI) monument records for other iconic sites. Dates are construction or completion dates as commonly cited; "c." marks approximate dates.

## Resources (`resources.json`)
- **Coal / lignite:** Ministry of Coal, Coal India and Singareni coalfield maps.
- **Iron, bauxite, gold, diamonds, marble, zinc regions:** Indian Bureau of Mines (Indian Minerals Yearbook), NMDC, NALCO, Hutti Gold Mines.
- **Uranium:** UCIL / Department of Atomic Energy.
- **Oil and gas:** Ministry of Petroleum & Natural Gas, ONGC, Oil India and DGH basin information. Offshore fields (Mumbai High, KG-D6, Bassein, Tapti-Daman) are placed at sea on purpose.
- **Crops (tea, coffee, spices, rubber, cotton, rice, wheat, sugarcane, jute, apples, mangoes, saffron, silk):** Ministry of Agriculture & Farmers Welfare statistics; Tea Board, Coffee Board, Spices Board, Rubber Board and Central Silk Board; GI registry for named varieties.
- **Fish and salt:** Department of Fisheries; Salt Commissioner's Organisation.
- Points mark representative producing districts, not exact mine or field boundaries.

## Infrastructure (`infra.json`)
- **Ports:** Ministry of Ports, Shipping and Waterways (12 major ports; Kolkata's Haldia dock is listed separately) and state maritime boards / operators for private ports. Cargo figures are rounded recent annual throughput.
- **Airports:** Airports Authority of India traffic statistics (passenger figures rounded).
- **Power:** Central Electricity Authority installed-capacity reports; NTPC, NHPC, SJVN and NPCIL plant pages; MNRE / SECI for solar parks and wind clusters.
- **Dams:** Central Water Commission National Register of Large Dams.
- **Spaceports:** ISRO.
- **IITs / IIMs:** Ministry of Education.
- **Refineries:** Petroleum Planning & Analysis Cell (PPAC) refinery capacity tables (MMTPA, rounded).

## Routes (`routes.json`)
- **Rail trunk lines:** Indian Railways zonal maps. Routes are simplified to sequences of major cities in this dataset, so lines follow the real alignment only roughly.
- **Expressways:** NHAI / MoRTH and state expressway authorities (UPEIDA, MSRDC).
- **Air routes:** OpenFlights 2014 plus curated additions. Built by `pipeline/build_routes.py` from the OpenFlights route database (domestic pairs between Indian airports; OpenFlights stopped route updates in June 2014), tagged `src: "openflights"`, plus a hand-curated list of pairs for airports and links started since, tagged `src: "curated"` and drawn as amber dashes. The curated pairs have not been checked against a schedule. This is not DGCA data. Pairs flown only by defunct carriers (Jet Airways, JetLite/JetKonnect, Go First) are dropped and defunct carriers do not count towards the traffic weight `t`. Kushinagar (no commercial flights since November 2023) and the old Rajkot airport (closed when Hirasar opened on 10 September 2023) are excluded. Noida/Jewar (operating since 15 June 2026) is listed with no routes, because no schedule source was fetched.
- **Expressway status:** as of late 2025, except Ganga (opened 29 April 2026) and Delhi–Dehradun (opened 14 April 2026).

- **Rail network (`railnet.json`):** DataMeet's 2015-16 timetable graph, plus, from OpenStreetMap (Geofabrik India extract, 29 Nov 2026, ODbL): the Eastern and Western Dedicated Freight Corridors (purple with a gold core) and main/branch track the timetable does not trace.
- **Highways and main roads (`roadnet.json`):** OpenStreetMap (same extract): National Highways at every zoom, State Highways from mid zoom, major district roads when zoomed in. Simplified to 250-500 m; lengths are as mapped in OSM.

## Caveats
- Recent changes (e.g. Port Blair → Sri Vijaya Puram, Aurangabad → Chhatrapati Sambhajinagar, the USBRL rail link to Srinagar, new airports at Navi Mumbai and Jewar) reflect public announcements up to 2025. Statuses of projects marked "under construction" or "commissioning" may have changed since.
- Where sources disagree, a single representative value was chosen.

## History, culture & nature (`history.json`, `culture.json`, `nature.json`)
All blurbs are original writing for this project. Figures are rounded and approximate. Run `python3 data/validate_history.py` to check schema, ids, coordinates and state coverage.

### History (`history.json`)
- **Eras, empires, rulers, dates:** standard survey histories of India (e.g. Romila Thapar, *Early India*; Upinder Singh, *A History of Ancient and Early Medieval India*; Satish Chandra, *Medieval India*; Bipan Chandra et al., *India's Struggle for Independence*). NCERT history textbooks were used for cross-checks. Dates for early periods are conventional ("c.") and scholars disagree about many of them.
- **Empire extents:** hand-drawn simplified polygons of each polity *at its peak*, loosely following historical atlases (Joseph E. Schwartzberg, *A Historical Atlas of South Asia*). They are plausible outlines, not authoritative borders. Vassal and tributary zones are treated generously. The Republic of India polygon follows India's claimed boundary in simplified form.
- **Sites:** coordinates from ASI monument listings, the UNESCO World Heritage Centre and standard gazetteer coordinates, rounded to about 0.01°. Battlefield points mark the conventional battle location, which is approximate for older battles. Harappa, Mohenjo-daro, Taxila and Lumbini lie outside India and are included for context.
- **Events:** widely cited dates. Ancient dates (e.g. the Buddha's enlightenment, Rigveda) are traditional or approximate. Modern events use official dates (ISRO, Election Commission, UN DESA population estimates).

### Culture (`culture.json`)
- **Languages per state (`languagesSpoken`):** Census of India 2011, Statement 1/C-16 "language" tables (scheduled and non-scheduled languages, rounded %). The Census groups many mother tongues under Hindi (for example Bhojpuri, Rajasthani, Chhattisgarhi, Garhwali, Gojri), and labels say so where it matters. Figures for the post-2014 Andhra Pradesh/Telangana split, the post-2019 J&K/Ladakh split, the merged DH UT and the mother-tongue shares for Nagaland, Meghalaya, Ladakh and DH are approximate reconstructions.
- **Religion (`religionPct`):** Census of India 2011 religion tables (C-1). "Other" includes other religions, persuasions and "religion not stated". J&K and Ladakh are split from the 2011 J&K district totals. DH is population-weighted.
- **Language list (`languages`):** Census 2011 speaker strength (first language, millions) for the 22 Eighth Schedule languages, English and major non-scheduled languages. Entries marked "counted under Hindi" give the Census mother-tongue figure. Colours are grouped by family: Indo-Aryan warm hues, Dravidian greens, Tibeto-Burman purples, Austroasiatic teals, Germanic grey-blue.
- **Dances, festivals, cuisine, crafts, music, attire, sports:** Ministry of Culture and Sangeet Natak Akademi lists, state tourism departments, and the Geographical Indications Registry (Controller General of Patents, Designs & Trade Marks) for items marked "(GI)". The lists are representative, not exhaustive.
- **UNESCO Intangible Cultural Heritage:** UNESCO ICH Lists (ich.unesco.org), entries for India through the December 2025 session (Deepavali). Multinational entries such as Nowruz have no state.

### Nature (`nature.json`)
- **Tiger reserves:** National Tiger Conservation Authority (NTCA) list of 58 tiger reserves up to Madhav (March 2025). Areas are core plus buffer (km², rounded). Nagarjunasagar-Srisailam (3,296 km², Andhra Pradesh only), Amrabad (2,611 km², its former Telangana part, listed separately with no overlap), Bor (816), Kaziranga (1,174) and Manas (2,837) were corrected in Nov 2026 from the Wikipedia "Tiger reserves of India" table (citing NTCA). Madhav is shown at 1,751 km²; published totals range from about 1,650 to 1,751 km². Points mark approximate reserve centres.
- **National parks:** Wildlife Institute of India ENVIS / National Wildlife Database. Major parks that are not already listed as tiger reserves.
- **Biosphere reserves:** MoEFCC list of 18 biosphere reserves. "UNESCO MAB" marks those in UNESCO's World Network of Biosphere Reserves (Cold Desert was added in 2025).
- **Ramsar sites:** Ramsar Sites Information Service. This is a selection of about 28 notable sites; India has 103 as of 15 October 2026 (per aggregators such as Vajiram; not yet confirmed on RSIS).
- **Peaks and passes:** Survey of India heights where available, otherwise commonly cited figures (Himalayan Index / standard references), rounded to the metre. Some pass heights (e.g. Khardung La) are often quoted higher on road signs. Here the surveyed figure is used. Saltoro Kangri, Rimo and Mamostong Kangri lie in the Siachen / Karakoram region that India administers.

## Districts (`districts.json`, district layer of `world.json`)
Built by `pipeline/build_districts.py` and `data/gen/build_districts_data.py`; checked by `python3 data/validate_districts.py`.
- **District list and boundaries:** 787 district polygons from OpenStreetMap (`admin_level=5`, © OpenStreetMap contributors, ODbL), as packaged with Government-of-India-depiction border patches in the `vardhan-maps` npm package v0.21.0 (snapshot of November 2026). The list follows the Local Government Directory (LGD, read 30 November 2026 through its public web service; snapshot in `data/provenance/lgd_districts.json`): 790 districts. Three have no polygon and are shown as points: Changthang (Ladakh, notified 29 April 2026), Sankoo (Ladakh, LGD code 802) and Hansi (Haryana, effective 22 December 2025). LGD counts Mahe and Yanam as sub-districts of Puducherry district and does not list Itanagar Capital Complex (it lies in Papum Pare), so they are part of those districts here; their Census 2011 figures are added to Puducherry's. Names were normalised to current official spellings (e.g. Prayagraj, Ayodhya, Chhatrapati Sambhajinagar, Dharashiv, Ahilyanagar, Narmadapuram, Gurugram, Sribhumi, Bengaluru South, Vijayanagara). Assam is mapped with 35 districts: Bajali, Biswanath, Hojai and Tamulpur were merged into their parents on 31 December 2022 and restored as full districts by the state cabinet on 25 August 2023 (Business Standard; the FLAME 2024 timeseries also lists them). District boundaries have been frozen for Census 2027 since 31 December 2025.
- **Formation year and parent (`formed`, `parent`):** FLAME University "India State Stories" district change tables 1951–2024 (via `yashveeeeeeer/india-geodata`; its metadata now says "Source terms unverified" under a CC BY 4.0 repository) and state notifications for 2023–26 changes (Rajasthan's August 2023 districts minus the nine abolished in December 2024; Madhya Pradesh 2023; Goa, Gujarat, Andhra Pradesh and Haryana (Hansi) 2025; Delhi's 2025 redrawing; Ladakh's five districts, announced August 2024 and notified 29 April 2026). `formed: "pre-2011"` means the district existed in Census 2011.
- **HQ and coordinates:** district and sub-district headquarters points from `datta07/INDIAN-SHAPEFILES` (2011–2019 vintage), spellings modernised; standard gazetteer coordinates for newer HQs. Each point is checked to lie within 8 km of its district polygon, else the polygon's interior point is used. Three Delhi districts created in 2025 have no HQ listed.
- **`areaKm2`:** computed from the current OSM polygon (so it reflects today's extent, not 2011's).
- **`census2011`:** Census of India 2011 Primary Census Abstract district rows (Total and Urban; 640 districts) and the C-1 religion table. `literacy` is literates ÷ population aged 7+; `sexRatio` and `childSexRatio` (0–6) are females per 1,000 males; `urbanPct`, `scPct`, `stPct`, `workersPct` are shares of total population; `density` uses the Census area. Joined to current districts by state and normalised name with an alias table (`data/gen/districts_aliases.py`), so figures always describe the **2011 extent** of the district: where parts were later carved out, `dataNote` says so. Districts created after 1 March 2011 (151) carry no Census block; their `dataNote` names the 2011 district their area belonged to. The 640 joined districts sum exactly to India's 2011 population (1,210,854,977).
- **`nfhs5`:** National Family Health Survey 2019–21 (NFHS-5) district factsheets (IIPS / MoHFW), as parsed by `jvargh7/nfhs5_factsheets`. 17 indicators: sex ratio (total and at birth), households with electricity, improved water, improved sanitation, clean cooking fuel and health insurance, women's literacy and 10+ years of schooling, child marriage (women 20–24 married before 18), institutional births, full immunisation (12–23 months), stunting, wasting and underweight under 5, and anaemia in children (6–59 months) and women (15–49). Values refer to the district as it was in 2019–21 (707 districts); 704 of them match a current district by name. Some district values rest on small samples (shown in brackets in the factsheets), so extreme values such as sex ratio at birth above 1,400 should be read with care. NFHS-5 district factsheets do not report internet or mobile-phone use.
- **`economy.mainCrops`, `economy.industries`, `notes`:** short original descriptions written for this project from general references (state agriculture and industry departments, the GI registry, tourism and district gazetteers). They are representative, not exhaustive. No district GDP is included.

