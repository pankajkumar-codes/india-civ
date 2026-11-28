# Data sources for the curated datasets

The gameplay datasets in `data/` (`states.json`, `cities.json`, `wonders.json`, `resources.json`, `infra.json`, `routes.json`) were put together by hand from the public sources listed below. **All figures are approximate.** They are rounded and meant for a game-style visualisation, not for research or official use. All flavour text (state mottos, city titles, district names, wonder blurbs) is original writing for this project.

Run `python3 data/validate.py` to check them against the interfaces in `src/core/types.ts`.

## States and UTs (`states.json`)
- **Population, literacy, sex ratio, urban %:** Census of India 2011 (Office of the Registrar General & Census Commissioner). Andhra Pradesh and Telangana use the post-2014 district split of the 2011 figures. J&K and Ladakh use the post-2019 split. Dadra & Nagar Haveli and Daman & Diu (`DH`) are summed or population-weighted.
- **`populationEst2024`:** rough projections in the spirit of the MoHFW / National Commission on Population "Population Projections for India and States 2011-2036". These are not official counts.
- **Area:** Survey of India / Census 2011 state areas. For J&K and Ladakh this is the area India administers.
- **GSDP (`gsdpUsdBn`, `gsdpYear`):** state GSDP at current prices for 2023-24 from MoSPI (state-wise GSDP releases) and state economic surveys / RBI Handbook of Statistics on Indian States. Converted at about ₹83 per US$. Figures for the smallest UTs (DH, LD, LA, AN) are estimates and are marked "(est.)".
- **Per capita:** derived as GSDP ÷ `populationEst2024`, so it is only indicative.
- **Rainfall:** India Meteorological Department (IMD) normal annual rainfall by state / meteorological subdivision, rounded.
- **Languages:** Census 2011 language tables and state official-language acts. Only the primary languages are listed.

## Cities (`cities.json`)
- **`population`:** Census of India 2011 urban agglomeration (UA) population where a UA exists, otherwise the city or town. A few small towns use approximate town figures.
- **`populationEst`:** rough current estimates. For the biggest metros these are informed by UN World Urbanization Prospects agglomeration estimates. Elsewhere they are a simple growth factor on the 2011 figure.
- **`gdpUsdBn`:** given only for about 28 large metros. These are loose metro-economy estimates drawn from published think-tank / consultancy studies (e.g. Oxford Economics, Brookings Global Metro Monitor) and state data. They have wide error bars.
- **Tier rule:** 1 = 8 largest metros; 2 = other million-plus UAs (Census 2011); 3 = 250k–1M; 4 = smaller.
- **Coordinates:** standard city-centre coordinates (two decimals), cross-checked against the DataMeet state boundaries in `pipeline/cache`.
- **Yields (1–30):** a game abstraction, not a measurement. They are computed from city size, `gdpUsdBn` and district types (e.g. holy → faith, university/space/tech → science, steel/mining/petro → production, agri/fishing/tea → food, plus a regional farm base), with a few manual adjustments for headline cities.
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
- **Air routes:** DGCA domestic traffic data for the busiest city pairs, plus a few strategic island and Himalayan links.

## Caveats
- Recent changes (e.g. Port Blair → Sri Vijaya Puram, Aurangabad → Chhatrapati Sambhajinagar, the USBRL rail link to Srinagar, new airports at Navi Mumbai and Jewar) reflect public announcements up to 2025. Statuses of projects marked "under construction" or "commissioning" may have changed since.
- Where sources disagree, a single representative value was chosen.
