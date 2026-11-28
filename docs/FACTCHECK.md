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
