# Geographic data pipeline

Builds `data/world.json` (the `WorldFile` contract in `src/core/types.ts`): an odd-r pointy-top hex grid
(hexR = 8 km) over lon 67.0–98.5, lat 5.5–37.6 in the "India km" projection (`pipeline/geo.py`).

## Re-run

```sh
pip install numpy shapely pillow pyshp      # shapely >= 2.1 (uses coverage_simplify)
pip install scipy                           # for build_relief.py only
python3 pipeline/build_world.py             # downloads inputs into pipeline/cache/ on first run (~80 MB), ~20 s + ~35 s districts
python3 pipeline/build_districts.py         # (re)apply only the district layer to an existing data/world.json
python3 data/gen/build_districts_data.py    # data/districts.json (needs the district layer's cache output)
python3 data/validate_districts.py          # checks districts.json, sources.json and the world.json district layer
python3 pipeline/build_rail.py                # data/railnet.json (full rail network) + real track paths for named rail routes
python3 pipeline/build_routes.py              # expressways (traced alignments, status) + domestic air routes into data/routes.json
python3 pipeline/fetch_lgd.py                 # data/provenance/lgd_districts.json: official district list (LGD web service)
python3 pipeline/extract_osm.py india-latest.osm.pbf   # rail + main-road ways from a Geofabrik India extract (~1.7 GB) -> cache/osm/
python3 pipeline/build_rail.py                # (again) adds the freight corridors and untraced track from cache/osm/
python3 pipeline/build_roads.py               # data/roadnet.json: National Highways, State Highways, major district roads
python3 pipeline/build_groundwater.py         # data/layers.json groundwater (CGWB 2025)
python3 pipeline/build_migration.py           # data/layers.json migration (Census 2011 D-02)
python3 data/gen/fetch_official.py            # data/provenance/official_2026.json: CEA Aug 2026, PLFS 2025, NFHS-6 state tables
python3 pipeline/build_relief.py              # data/relief.b64: relief raster for the 3D view
python3 pipeline/build_rivers3d.py            # data/rivers3d.json: true river courses for the 3D view
python3 pipeline/fetch_audit.py               # data/provenance/audit.json: files behind the Nov 2026 audit fixes
python3 pipeline/provenance.py                # data/provenance.json: URL, date, size and SHA-256 of every raw input
python3 pipeline/preview.py [px_per_km] [lon0 lat0 lon1 lat1]   # QA render -> pipeline/cache/preview.png
```

| Script | What it does |
| --- | --- |
| `fetch.py` | Downloads and caches every input (idempotent). |
| `build_world.py` | Grid, state assignment, DEM sampling, terrain rules, rivers, borders; writes `data/world.json`, prints stats, then runs `build_districts.py`. |
| `build_districts.py` | District layer: per-cell `district` array (base64 Uint16), `districts` list and `district` border polylines added to `data/world.json`; writes `cache/districts/district_geo.json` (centroids, areas, cell counts) for `data/gen/build_districts_data.py`. |
| `district_names.py` | Canonical district list: OSM name clean-up to current official names, ids (`<state>-<kebab-name>`), and official districts with no polygon (point-only). |
| `regions.py` | Hand-drawn approximate climate and landform polygons (lon/lat) that the terrain rules use. |
| `preview.py` | Renders the grid with borders and rivers, for visual checks. |

## Sources and licenses

| Data | Source | License |
| --- | --- | --- |
| State/UT boundaries (36, post-2019; J&K and Ladakh shown with India's official depiction, incl. PoK, Gilgit-Baltistan and Aksai Chin; Arunachal Pradesh in full; DNH&DD merged) | [DataMeet India community](http://datameet.org/), `datameet/maps` `States/Admin2.shp` | CC BY 4.0. Attribution is required: "India state boundaries by DataMeet India community (CC BY 4.0)". |
| Rivers (`ne_10m_rivers_lake_centerlines`), lakes, coastline, neighbouring countries (`ne_10m_admin_0_countries`), minor islands | [Natural Earth](https://www.naturalearthdata.com/) 1:10m, via `nvkelso/natural-earth-vector` on GitHub | Public domain |
| Elevation and bathymetry | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen terrarium PNG, zoom 7, about 1.1 km/px) | Free to use. Attribution is required to the underlying sources: SRTM (NASA), GMTED2010 (USGS), ETOPO1 (NOAA) and others. See [the attribution list](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). |
| District boundaries (787 districts, Nov 2026 snapshot; India's official depiction of J&K/Ladakh/Arunachal state outlines) | [OpenStreetMap](https://www.openstreetmap.org/) `admin_level=5` boundaries as packaged, with GoI-depiction border patches, in the [`vardhan-maps`](https://www.npmjs.com/package/vardhan-maps) npm package v0.21.0 (pinned; the tarball's per-state GeoJSON literals are parsed as JSON, nothing is executed) | ODbL 1.0. Attribution is required: "© OpenStreetMap contributors". |
| Terrain classes, hand-traced river courses (Damodar, Hooghly, Sabarmati, Luni) | This project (rule-based, see `classify()` and `regions.py`) | Project license |

## Method notes
- **Election history.** Results stay per state as it was then; `UNITS` in `build_elhist.py` lists which of today's states each former state is drawn on and for which years (e.g. Bombay → Maharashtra and Gujarat to 1957, undivided Bihar, Madhya Pradesh and Uttar Pradesh to 2000, Andhra Pradesh → Telangana to 2014). 2009-2019 winners are placed on the 2024 constituency outlines (same 2008 delimitation) by name, then seat number, then the closest spelling in the same state; Assam and J&K, redrawn in 2022-23, stay at state level. ECI reused some party codes for different parties (SP was the Socialist Party in 1951 and the Samajwadi Party from 1996), so a code whose name changes completely gets its own entry. Assembly turnout above 100% in ECI's report (Kerala 1960) is not shown.

- **State.** A cell gets the state whose polygon contains the cell centre. Any state polygon part of at least 2 km² that has no cell (for example Lakshadweep atolls, Puducherry, Chandigarh or islands) is given its nearest non-India cell, so every one of the 36 states/UTs has at least one cell.
- **Land and sea.** A cell is India land if its centre is in a state polygon. It is OutsideLand if its centre is in a Natural Earth country other than India. Every other cell is water. Coast means water within 1 hex of land, or water within 3 hexes of land that is shallower than 60 m. Lake comes from Natural Earth lakes.
- **Elevation.** Each cell is sampled at 37 points on the DEM. The output stores the mean, rounded to Int16, and clamps it to at least 0 on land and at most 0 at sea. The standard deviation and the relief (max − min) drive the Hills, Mountains and Snow rules.
- **Terrain.** Each cell is classified by rules that combine elevation, roughness, the hand-drawn regions and states, with domain-warped value noise so region edges look organic. The noise is deterministic, so reruns give identical output.
- **Rivers.** River courses are Natural Earth centerlines (plus four hand-traced rivers) with display names and size classes 1–3. They are simplified with a 1.2 km tolerance. A cell's `river` value is the largest size class of any river that crosses it.
- **Borders.** These are made from the DataMeet coverage after topology-preserving simplification. The India outline is classed as `international` where it is within about 5 km of a Natural Earth neighbour, and as `coast` everywhere else. Internal state boundaries are `state`. Coastlines of neighbouring countries are also emitted as `coast`. All coordinates are projected km, rounded to 0.1 km.
- **Districts.** Newer district boundaries than DataMeet's Census 2011 set (640) are not available from DataMeet; the current set comes from OpenStreetMap (787 polygons; 3 more official districts without a polygon are listed as points: Changthang, Sankoo and Hansi. Mahe and Yanam are part of Puducherry district and Itanagar Capital Complex of Papum Pare, as in the Local Government Directory). A cell gets the district (of its own state) whose polygon contains the cell centre; the `state` array is never changed. Cells left over at coasts and edges (OSM and DataMeet outlines differ slightly) take the nearest same-state district polygon. In J&K and Ladakh this is limited to ~10 km, so about 700 cells in the parts of Ladakh/J&K shown in India's official map but without OSM district polygons (Gilgit-Baltistan, Aksai Chin) keep district 0. A district too small to contain a cell centre takes the cell nearest its interior point if that cell's owner keeps at least one cell; otherwise it is point-only (currently Diu, Karaikal and 5 Delhi districts, since Delhi has 8 cells for 13 districts). District border polylines are the shared edges between districts of the same state: OSM polygons are not a perfect coverage, so each district (largest first) contributes only the parts of its outline more than ~400 m from its state's outline and from edges already emitted; they are simplified at 1 km and rounded to 0.1 km (about 1,440 polylines, +0.7 MB). `world.json` stays about 1.5 MB.


## City yields (`data/cities.json`)

Every city number is a count from a fetched table, made by a rule the city panel shows (`src/core/yieldcalc.ts` holds the same rules as text).

```sh
pip install pyarrow numpy
python3 pipeline/fetch_overture_worship.py   # Overture Places 2026-11-18.0: places of worship in India's bbox (range reads, ~300 MB)
python3 pipeline/fetch_city_sources.py       # Census 2011 worker tables (Mint collation), RBI GSDP CSV; provenance with sha256
python3 pipeline/build_city_yields.py        # -> data/cities.json (deterministic)
```

| Script | What it does |
| --- | --- |
| `fetch_city_sources.py` | Downloads inputs into `pipeline/cache/cities/src/` and writes `data/provenance/cities.json` ({source, url, retrieved, sha256, bytes, usedBy}). |
| `fetch_overture_worship.py` | Reads only the footers and the India row groups of the Overture Places GeoParquet files over HTTP range requests; keeps rows whose taxonomy hierarchy contains `place_of_worship`. |
| `city_area.py` | The city-to-district rule: home Census 2011 district from the map hex under the city; explicit lists for Delhi (9 NCT districts), Mumbai (Mumbai + Mumbai Suburban), Hyderabad (Hyderabad + Rangareddy); fixes where the 8 km hex falls in a neighbour or the sea. |
| `build_city_yields.py` | Counts, 1–30 log display scale, location-quotient districts and titles, ranks on 8 measures, 5 peers. |
| `cities_base.json` | Names, map points, Census 2011 UA population, tier, capital and short facts carried over from the curated list (Kolkata UA corrected to 14,057,991, Census A-4). |

Rules: Food = cultivators + agricultural labourers + livestock/forestry/fishing/plantation workers; Production = mining + manufacturing (household and other) + electricity/gas/water + construction workers; Science = information & communication + finance/real estate/professional workers (Census sections J, K–M); Culture = arts, entertainment, other services and household employers (R–U); Gold = state GSDP 2023-24 × the city district(s)' share of state population (Census 2011), an estimate; Faith = Overture places of worship with confidence ≥ 0.5 in the city's district(s). Display = 1 + 29 × (ln count − ln min) ÷ (ln max − ln min). A district badge appears when the city's share of workers in an industry is ≥ 1.25 × India's share (top 5); the title comes from the strongest one.

Not available when the city yields were built (Nov 2026): censusindia.gov.in, data.gov.in, MoSPI, UN WUP, the World Bank API and the Overpass API were not reachable from the build machine at the time, so the B-04 table comes via Mint's collation, there is no recent city population estimate (only Census 2011), no PLFS state totals, and places of worship come from Overture rather than OSM directly.
## Data layers (elections, monsoon, air, crops, languages, digital)

Each layer is one reproducible script. Raw downloads go to `pipeline/cache/layers/<layer>/` (git-ignored) and every
file is recorded in `data/provenance/layers.json` as `{source, url, retrieved, sha256, bytes, usedBy}` by
`pipeline/layer_fetch.py`. A cached file is reused; pass `--refresh` to download again. Shared helpers (state-name
normalisation, district-name matching against `data/districts.json` + `data/gen/districts_aliases.py`, sources.json
upsert, run-length encoding) are in `pipeline/layer_common.py`. Each script prints its district match rate.

```sh
pip install numpy shapely netCDF4 pyreadr
python3 pipeline/build_lok_sabha.py       # data/elections.json   (+ per-hex constituency, run-length encoded)
python3 pipeline/build_elhist.py         # data/elhist.json      (every Lok Sabha 1951-2024 and state assembly election; run after build_lok_sabha.py)
python3 pipeline/build_monsoon.py         # data/monsoon.json     (latest IMD season; also refreshed monthly, see refresh/)
python3 pipeline/build_pm25.py            # data/layers.json pm25
python3 pipeline/build_crops.py           # data/layers.json crops
python3 pipeline/build_mother_tongue.py   # data/layers.json motherTongue
python3 pipeline/build_digital.py         # data/layers.json digital
python3 data/validate_layers.py           # checks the three files, sources.json entries and provenance records
```

| Layer | Script | Source (vintage) | Licence |
| --- | --- | --- | --- |
| Lok Sabha 2024: winner, party, vote share, margin per constituency; hexes assigned to constituencies | `build_lok_sabha.py` | ECI results declared 4 Jun 2024, candidate-wise CSV scraped by [arjunswaj/elections](https://github.com/arjunswaj/elections); PC outlines: [DataMeet `india_pc_2019_simplified`](https://github.com/datameet/maps/tree/master/parliamentary-constituencies) (2008 delimitation) | ECI public results; outlines CC0 |
| Election history: every Lok Sabha (1951-2024) and state assembly election (1951-2026), party seats and vote shares per state as it was then; 2009-2019 winners per constituency | `build_elhist.py` | ECI statistical reports, constituency-wise CSV compiled by [sameerumralkar/india-lok-sabha-results](https://github.com/sameerumralkar/india-lok-sabha-results) (pinned commit). Checked here: candidate votes add up to the valid votes in every Lok Sabha constituency that has a valid-vote figure (26 of 9,352 have none), and all 543 2024 winners match `elections.json` (by name, or by seat number when the spelling differs); the build stops otherwise. No results for 7 elections whose ECI report is a scanned document | ECI public results; compilation MIT |
| Monsoon rainfall departure from normal, by district and state | `build_monsoon.py` | IMD District Rainfall Distribution (season to date from 1 June), parsed daily by [sayantan-aquacarta/rainfall-pipeline](https://github.com/sayantan-aquacarta/rainfall-pipeline); 2026 season, report of 29 Sep 2026 | IMD public data; parser MIT |
| PM2.5 annual mean by district (area mean over map hexes) and state (population-weighted) | `build_pm25.py` | ACAG / WashU SatPM V6.GL.03, 2024, 0.1° global grid and India region summary, from the public bucket `s3://satpmdata` | CC BY 4.0 |
| Foodgrain, rice, wheat, pulses production by district | `build_crops.py` | DES Crops APY report (district, all seasons), 2022-23, CSV compiled by [Bharatnomy-in/BN-DATA](https://github.com/Bharatnomy-in/BN-DATA) | GODL-India |
| Largest mother tongue by district | `build_mother_tongue.py` | Census 2011 C-16 (district), from the [saketlab/censusindia](https://github.com/saketlab/censusindia) R package v0.4.0 data | Census of India; package MIT |
| Internet use (women, men), women's own phone and bank account, by state | `build_digital.py` | NFHS-5 (2019-21) state fact sheets, CSV by [pratapvardhan/NFHS-5](https://github.com/pratapvardhan/NFHS-5) | CC BY 4.0 |

Method notes
- **Constituency hexes.** A hex takes the 2019-outline constituency containing its centre; leftovers take the nearest
  outline of the same state (< 25 km); 8 small constituencies (city seats, Lakshadweep, Chandigarh...) borrow their
  nearest hex. 2024 results are matched to outlines by name within the state (J&K and Ladakh pooled), with the PC
  number as a tiebreak. Assam (2023 delimitation) and J&K (2022) were redrawn: outlines whose name survives carry the
  2024 result (marked as old outlines); Kaliabor, Tezpur, Nowgong, Mangaldoi and Autonomous District have no 2024
  successor by name, so 218 Assam hexes are left blank and Kaziranga, Sonitpur, Nagaon, Darrang-Udalguri and Diphu are
  listed in the state panel only. The DataMeet file names PC 30 of Maharashtra "Mumbai South"; it is matched to
  Mumbai South Central by number.
- **Not built**: TRAI state/circle internet subscriptions (published as PDFs only). Migration (Census 2011 D-02), groundwater
  (CGWB 2025) and the NFHS-6 state tables are built: see `build_migration.py`, `build_groundwater.py` and
  `data/gen/fetch_official.py`.
