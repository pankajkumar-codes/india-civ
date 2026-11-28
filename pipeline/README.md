# Geographic data pipeline

Builds `data/world.json` (the `WorldFile` contract in `src/core/types.ts`): an odd-r pointy-top hex grid
(hexR = 8 km) over lon 67.0–98.5, lat 5.5–37.6 in the "India km" projection (`pipeline/geo.py`).

## Re-run

```sh
pip install numpy shapely pillow pyshp      # shapely >= 2.1 (uses coverage_simplify)
python3 pipeline/build_world.py             # downloads inputs into pipeline/cache/ on first run (~80 MB), ~20 s
python3 pipeline/preview.py [px_per_km] [lon0 lat0 lon1 lat1]   # QA render -> pipeline/cache/preview.png
```

| Script | What it does |
| --- | --- |
| `fetch.py` | Downloads and caches every input (idempotent). |
| `build_world.py` | Grid, state assignment, DEM sampling, terrain rules, rivers, borders; writes `data/world.json` and prints stats. |
| `regions.py` | Hand-drawn approximate climate and landform polygons (lon/lat) that the terrain rules use. |
| `preview.py` | Renders the grid with borders and rivers, for visual checks. |

## Sources and licenses

| Data | Source | License |
| --- | --- | --- |
| State/UT boundaries (36, post-2019; J&K and Ladakh shown with India's official depiction, incl. PoK, Gilgit-Baltistan and Aksai Chin; Arunachal Pradesh in full; DNH&DD merged) | [DataMeet India community](http://datameet.org/), `datameet/maps` `States/Admin2.shp` | CC BY 4.0. Attribution is required: "India state boundaries by DataMeet India community (CC BY 4.0)". |
| Rivers (`ne_10m_rivers_lake_centerlines`), lakes, coastline, neighbouring countries (`ne_10m_admin_0_countries`), minor islands | [Natural Earth](https://www.naturalearthdata.com/) 1:10m, via `nvkelso/natural-earth-vector` on GitHub | Public domain |
| Elevation and bathymetry | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen terrarium PNG, zoom 7, about 1.1 km/px) | Free to use. Attribution is required to the underlying sources: SRTM (NASA), GMTED2010 (USGS), ETOPO1 (NOAA) and others. See [the attribution list](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). |
| Terrain classes, hand-traced river courses (Damodar, Hooghly, Sabarmati, Luni) | This project (rule-based, see `classify()` and `regions.py`) | Project license |

## Method notes

- **State.** A cell gets the state whose polygon contains the cell centre. Any state polygon part of at least 2 km² that has no cell (for example Lakshadweep atolls, Puducherry, Chandigarh or islands) is given its nearest non-India cell, so every one of the 36 states/UTs has at least one cell.
- **Land and sea.** A cell is India land if its centre is in a state polygon. It is OutsideLand if its centre is in a Natural Earth country other than India. Every other cell is water. Coast means water within 1 hex of land, or water within 3 hexes of land that is shallower than 60 m. Lake comes from Natural Earth lakes.
- **Elevation.** Each cell is sampled at 37 points on the DEM. The output stores the mean, rounded to Int16, and clamps it to at least 0 on land and at most 0 at sea. The standard deviation and the relief (max − min) drive the Hills, Mountains and Snow rules.
- **Terrain.** Each cell is classified by rules that combine elevation, roughness, the hand-drawn regions and states, with domain-warped value noise so region edges look organic. The noise is deterministic, so reruns give identical output.
- **Rivers.** River courses are Natural Earth centerlines (plus four hand-traced rivers) with display names and size classes 1–3. They are simplified with a 1.2 km tolerance. A cell's `river` value is the largest size class of any river that crosses it.
- **Borders.** These are made from the DataMeet coverage after topology-preserving simplification. The India outline is classed as `international` where it is within about 5 km of a Natural Earth neighbour, and as `coast` everywhere else. Internal state boundaries are `state`. Coastlines of neighbouring countries are also emitted as `coast`. All coordinates are projected km, rounded to 0.1 km.
