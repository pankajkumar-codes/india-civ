# indiaciv

**India as a strategy map, from real data.** Every district of India on a hex map.

An original strategy-game-style map of India that you explore rather than play. The whole country is drawn as a hex grid: terrain from the Himalaya to Kanyakumari, all of India's districts with Census and NFHS-5 figures, cities with yields, GDP shown as gold, wonders, resources, parks and peaks, over 120 lenses on people, prosperity, health, hazards and defence, a council of advisors with linked charts, a 3D diorama view, and a history mode where empires rise and fall across 4,600 years.

It was inspired by Andrej Karpathy's "USA civ" map. Everything here is written from scratch. The code, the procedurally drawn art, the icons and the text are all original, and no game assets, fonts, icons or text from any commercial game are used.

![Whole-India terrain view](docs/screens/01-india-terrain.png)

| | |
| --- | --- |
| ![The opening card with its five Start-here tiles](docs/screens/12-intro.png) | ![The Start-here tiles on a phone](docs/screens/m-iphone14-intro.png) |
| ![Close zoom on Mumbai with districts and the city panel](docs/screens/03-close-mumbai.png) | ![History mode, 250 BCE: the Maurya Empire](docs/screens/07-history.png) |
| ![Political lens with the Maharashtra state panel](docs/screens/08-state-panel.png) | ![Demographics / rankings](docs/screens/23-rankings-india.png) |
| ![Language lens](docs/screens/14-language.png) | ![Gazetteer](docs/screens/21-pedia-states.png) |
| ![Lok Sabha 1977 by state, with the election year slider](docs/screens/65-lok-sabha-1977.png) | ![Uttar Pradesh election history since 1951, assemblies by year lens](docs/screens/68-state-election-history.png) |
| ![India's GDP growth since 1950-51, opened from the Gold chip in the top bar](docs/screens/83-gdp-growth.png) | ![GDP growth on a phone](docs/screens/m-iphone14-gdp.png) |
| ![India's population every year since 1960, opened from the Population chip](docs/screens/85-population-history.png) | ![UNESCO World Heritage properties by year inscribed, opened from the Heritage sites chip](docs/screens/88-heritage-sites-history.png) |
| ![How the IITs and IIMs grew, opened from the IITs & IIMs chip](docs/screens/87-iits-iims-history.png) | ![Population history on a phone](docs/screens/m-iphone14-pop-history.png) |
| ![The daily Guess the district quiz after three guesses, with the result to share](docs/screens/91-quiz-result.png) | ![The daily quiz on a phone, with two guesses marked](docs/screens/92-mobile-quiz.png) |

The phone layout is in [`docs/screens/17-mobile-india.png`](docs/screens/17-mobile-india.png) and [`11-mobile-city.png`](docs/screens/11-mobile-city.png). All screenshots are in [`docs/screens/`](docs/screens/).

## Features

- **Start here.** The opening card has five one-tap tiles, each opening a ready-made view: **4,600 years of empires** (history mode, playing from 2600 BCE), **Lok Sabha 2024** (the winning party in every constituency), **Taj Mahal in 3D** (the 3D view, flown to the Taj), **India's GDP since 1950** (the same view as the Gold chip) and **Find your district** (search). **Explore**, Escape, Enter or a click outside the card close it and leave the map as it is. From the keyboard the card takes focus and keeps Tab inside it, the map's shortcut keys do nothing until it closes, / opens search, Enter on a tile runs that tile, and focus then moves to the control of the view it opened. The card is skipped when a link opens a specific view.
- **Hex map of India.** About 8 km hexes, built from real elevation, coastline, rivers and state boundaries. The terrain classes are grassland, plains, farmland, desert, salt flat, forest, jungle, mangrove, hills, mountains, snow and cold desert. Hill shading, rivers and borders are drawn on top. Beyond the edge of the grid, soft parchment-white clouds mark the "unexplored" area, as at the edge of a strategy-game map.
- **Smooth camera.** You can drag, fling, use the mouse wheel or trackpad, pinch, double-click, or pan with the arrow keys and zoom with +/−. The view flies between selections, and a minimap supports click and drag.
- **Level of detail.** Zoomed out, you see the metros and a few far-zoom extras: water shimmer and light high-altitude cloud wisps. Zoomed in, you see every city, its districts, resources, infrastructure, parks, peaks with heights, and per-hex yield pips.
- **Districts.** About 790 administrative districts with their own borders and names (shown from mid zoom; toggle under Layers → Administrative). Clicking one opens a district panel with Census 2011 figures (population, density, literacy, sex ratio, urbanisation, SC/ST, religion) and NFHS-5 health and household indicators, each block with its source caption. Districts formed after 2011 are flagged and point to their parent district. Districts are searchable, listed in the Gazetteer and the Rankings, and each state panel has a Districts tab you can sort.
- **Top bar.** India-wide figures: population, Food and Production (farm and industry output, US$), Gold (GDP, US$), and three counts with their own icons and names so they are not mistaken for a city's scores out of 30: 🎓 **IITs & IIMs**, 🏰 **Heritage sites** (UNESCO World Heritage properties, each counted once) and 🛕 **Sacred sites** (temple wonders and historic temple and Buddhist sites on the map, each place once, in India only). Every chip has a hand pointer and works two ways: hover or focus it for its name, what it counts and its source; click, tap, or press Enter on it for the details, which load only then. **Gold** opens India's GDP growth: every year since 1950-51 and every quarter since 2023-24, with the latest quarter and year up front (MoSPI national accounts, refreshed monthly). **Population**, **Food** and **Production** open every year since 1960 (World Bank, refreshed monthly). **IITs & IIMs** shows how the count grew, institute by institute, from the year each became an IIT or IIM. **Heritage sites** shows every property by the year UNESCO inscribed it (refreshed monthly). **Sacred sites** shows which era each one dates from. **Year** opens the list of sources and their dates.
- **Cities.** 237 cities with tiered city glyphs, population banners, capitals, six yields (food, production, gold, science, culture and faith), each shown as a score out of 30 on a log scale of a real count for the city's Census 2011 district(s) (farm, industry, knowledge and services workers, a GSDP-share estimate, places of worship; tap a yield for the count and the rule), and city "districts" for the industries where the city has at least 1.25× India's share of workers (drawn on neighbouring hexes). Every other marker (cities, wonders, resources, infrastructure, parks, peaks, sites, defence and disaster events) sits at its true latitude/longitude, and wonders use their own silhouette and material colour (white marble Taj, red-sandstone Red Fort, golden Golden Temple, pink Hawa Mahal and so on).
- **Lenses.** Over 120 lenses in twelve groups (base map, people, elections, prosperity, knowledge, health, daily life, faith & culture, hazards, land, energy, history). The quick bar at the bottom holds the common ones; **Lenses ▾** opens a filterable picker. State lenses colour whole states, district lenses colour each district (districts with no data are hatched), and overlay lenses add markers such as defence sites or earthquake, cyclone, flood, drought, landslide and heatwave zones. Every legend carries a source caption, with "≈ approx." on estimates.
- **Election history.** Every Lok Sabha election from 1951 to 2024 and every state assembly election since the first ones in 1951-52 (414 with results), from ECI's statistical reports. Two lenses under Elections have a year slider in the legend: **Lok Sabha by year** colours each constituency by its winner for 2009-2024 and each state as it was then by its largest party before that (constituency maps from before 2008 are not available); **Assemblies by year** colours each state by the largest party in its latest assembly election held by the chosen year, with former states (Bombay, Madras, PEPSU, undivided Andhra Pradesh and others) drawn on the states they became. Each state panel has an "Election history since 1951" section listing every assembly and Lok Sabha result for that state.
- **Advisors.** Press <kbd>A</kbd> (or the 🏛 button) for a council of ten advisors (economy, prosperity & housing, commerce, energy & resources, people, knowledge, culture, land, defence and an Explorer). Each is a dashboard of charts linked to the map: hovering a bar lights up the place on the map, hovering the map lights up its bars, clicking flies there, and **Map it** switches to the matching lens.
- **Explorer.** Pick any column for states, districts or cities and view it as a sortable table, a bar chart, a scatter plot or on the map (colour the map, or light up the top N). **Copy CSV** copies the current table.
- **3D view.** The **3D** button turns the map into a three.js diorama with relief, trees, cities, labels, borders and rivers, a time-of-day slider and the current lens colouring. Routes follow the Layers panel: 3D drapes only the ticked ones (railways by default; highways and expressways when ticked, State Highways on desktop only), and ticking or unticking one while in 3D adds or hides it. With Highways off, opening 3D neither waits for the road network nor builds it. Selections and searches fly the 3D camera; **Back to 2D** returns to the 2D view where you left it.
- **Almanac.** How the map is built, yields, states, terrain, every lens with its source, resources, the full sources and credits table (each dataset with its vintage and its proof: the archived raw file's address, date and SHA-256 where there is one), and the automatic data-refresh status. The "Data as of" chip at the bottom opens its Sources page.
- **Layers.** Cities, districts, wonders, resources, infrastructure, labels, railways (with the Dedicated Freight Corridors), highways and main roads (National Highways, State Highways and major district roads from OpenStreetMap), expressways, air routes, rivers, parks & reserves, peaks & passes, city territories, yield pips, animated trains / ships / planes, weather, and the hex grid.
- **Panels.** Panels open for a city, a state (Economy, People and Culture tabs), a wonder, a historic site, a park, a peak or pass, a resource, an infrastructure item and an empire. On phones the panel becomes a bottom sheet.
- **History mode.** A timeline from 2600 BCE to the present with play, ±25-year steps and dragging. It shows empire extents and capitals, historic sites that fade in and out with their era, a chronicle of events you can click to fly there, and the list of realms that exist in the selected year. Cloud wisps are turned off in this mode.
- **Search.** Press <kbd>/</kbd> to search (case, accents and extra spaces are ignored) cities, states, wonders, empires, historic sites, parks, peaks, passes, infrastructure and languages. Picking a language turns on the Language lens and opens the state where that language has its largest share.
- **Gazetteer.** Every dataset in sortable, filterable tables. A "Show on map" button, or a click on the row, opens the item on the map.
- **Demographics.** National summary cards plus leaderboards of states and cities by GSDP, per-capita income, literacy, population, yields and more.
- **Compare.** Any two states or cities side by side.
- **Share.** The URL hash stores the camera, lens, mode, year, selection and open advisor, for example `#x=-985&y=330&z=6&sel=city:mumbai`, `#lens=d:literacy&sel=district:mh-pune&adv=people` or `#mode=history&year=1650`. A hand-edited link is kept in range: a centre outside India's bounding box opens the whole-India view, the zoom stays within its limits, and a year outside 2600 BCE to 2024 opens the nearest end of the timeline; a place the map does not know (for example `sel=state:ZZ`) opens no panel. Pasting another link into a tab where the map is already open moves the map to that view, lens and place, and a link without a place closes the open panel. The Share dialog copies the link and makes a captioned picture of the map (2D or 3D) that you can copy to the clipboard or download. In the single-file build, which usually runs inside a sandboxed frame, it copies a view code instead of a link (paste it back into Share → **Go to view**) and offers copy and right-click save instead of a download.
- **Keyboard and screen readers.** <kbd>/</kbd> search · <kbd>A</kbd> advisors · <kbd>L</kbd> cycles the quick-bar lenses (<kbd>Shift</kbd>+<kbd>L</kbd> goes back) · <kbd>R</kbd> switches to the Resources lens and back · <kbd>Esc</kbd> closes dialogs, then the panel · arrow keys pan · <kbd>+</kbd>/<kbd>−</kbd> zoom. The clickable rows and controls can also be reached with <kbd>Tab</kbd> and used with <kbd>Enter</kbd> or <kbd>Space</kbd>: panel rows and tabs, Rankings, Compare, the Almanac's lens list, the history timeline, realms and Chronicle events. The Almanac, Rankings, Compare and Share dialogs keep focus inside while open and return it to where it was when they close. Search results are a list you move through with the arrow keys, and buttons, lists and the year slider carry labels for screen readers.
- **State and city pages.** `npm run build:web` also writes a plain HTML page for every state and union territory (`/india/<state>/`) and every city of a million or more people at the 2011 Census (`/india/city/<id>/`), an index at [`/india/`](https://indiaciv.3yp.workers.dev/india/), `sitemap.xml` and (from `public/`) `robots.txt`, so search engines can read what the canvas draws. A state page lists its figures from `data/indicators.json` by theme, each with its value, its rank among the states, and its source and year; its capital, languages, cities, wonders and districts; and a drawing of its hexes with its cities. A city page has its population and rank, the districts it is counted from, what its workers do (Census 2011) and similar cities. Every page has an **Open on the map** link (`/#sel=state:MH`, `/#sel=city:mumbai`) and every district and wonder links to its panel. Built by `scripts/pages/build.mjs` from the same data files as the map; `npm run validate:pages` checks the HTML.
- **Daily quiz.** The 🧭 **Quiz** button (in the ☰ menu on phones), or a link to [`/#quiz`](https://indiaciv.3yp.workers.dev/#quiz), opens "Guess the district": one district a day, the same for everyone, new at midnight IST. It shows the district's shape on the hex map and a first clue (its 2011 population and area); each wrong guess shows how far it is and in which direction, colours it on a small map of India and adds a clue (literacy and towns, crops and industries, the state, what it is known for, the first letter). Type a name (suggestions list every district with its state) or tap the small map. Six guesses. The end card has a result to share (squares only, no spoiler, with the link), "Show on the map", and played, won and streak counts. Answers come from districts with their own Census 2011 figures and at least six hexes, in a fixed shuffled order, so no district repeats until all have come up. Everything is built from the map's own data; guesses, progress and the streak stay in the browser's local storage and are never sent. The visit counts ([`docs/ANALYTICS.md`](docs/ANALYTICS.md)) record only that the quiz was opened (`click` `quiz` for the 🧭 Quiz button, `open` `quiz` for the dialog) and, after **Show on the map**, that a district panel was opened (`select` `district`, not which district). The quiz's code, styles and the census details it needs load only when it is first opened. A district whose name is in its state's name (such as New Delhi) is never the answer, no clue before the last names the district, its headquarters or an older name (Mysore for Mysuru), even in another form (Bhagalpuri) or spelling, and a puzzle opened later with `?quiz=N` does not count towards the streak. Screen readers hear each guess's distance, direction and new clue. Rules (day number, answer order, clues, distances, streaks) are in `src/ui/quizcore.ts` with unit tests in `scripts/quiz.test.mjs`.
- **Responsive HUD.** At narrow widths the lower-priority top-bar chips hide themselves instead of being clipped. The layout works on desktop, tablet and phone.
- **Two builds.** `npm run build` makes one offline file, `dist/index.html` (about 10 MB, about 4.5 MB gzipped, all data inlined) that runs from `file://` or inside a sandboxed frame with no network. `npm run build:web` makes `dist-web/` for hosting: hashed JS chunks (three.js and the advisors load only when used, the Almanac's source-proof list after the map appears) and every data JSON as a separate content-hashed, long-cacheable file. Before the map appears the page downloads only what the opening map and its controls (search, top bar, lens menu) need. The road network and the details that only panels and lenses read (district census, NFHS-5 and notes, city ranks and peers, election results, PM2.5, crop, mother-tongue, groundwater, migration and monsoon values; see `DETAILS` in `src/core/late.ts`) load in the background right after it. The lens menu is built from the small headers that stay in the startup files. A panel, lens or list opened in that moment waits for them, and a shared link that opens a place, lens or advisor loads them with the map.

## Run it

Requirements: Node 18 or later.

```sh
npm i
npm run dev        # Vite dev server with hot reload
npm run build      # type-check (tsc, strict) + build -> dist/index.html (single self-contained file)
npm run preview    # serve the built file
npm run build:web  # type-check + multi-file web build + state and city pages -> dist-web/ (what Cloudflare Workers deploys)
npm run validate:pages  # html-validate the state and city pages in dist-web/india/
npm run preview:web  # serve dist-web/ at http://localhost:4173
```

You can also open `dist/index.html` directly in a browser. Add `?debug` to the URL to expose the debug globals that the helper scripts use (`window.__app`, `__frames`, `__hooks`).

Dev helpers (they need Playwright):

```sh
node scripts/shots.cjs [outdir] [name-filter…]           # docs/screens views 01-49, 51 and 65-82, from dist/index.html
node scripts/shots-devices.cjs [outdir] [name-filter…]   # views 50 and 52-64, city-yield-breakdown, 3d-mobile-iphone, m-* devices, adv-* dashboards
node scripts/perf.cjs                                    # pan frame-time benchmark at three zoom levels
```

Both scripts write `51-rail-network.png` with different cameras. The committed image is the `shots.cjs` view, so run `shots-devices.cjs` first or give it name filters that leave 51 out.

The other `3d-*` images and `adv-linking.png` come from the standalone dev harnesses, not the app: `src/view3d/dev.html` (`?cam=x,y,dist,pitch,azimuth`, `?t=` time of day) and `src/ui/advisors/dev.html` (`?adv=`). Open them with `npm run dev` and capture by hand. Both scripts exit non-zero and keep the committed file when a view fails.

## Data pipeline

The map grid and the curated datasets are built ahead of time and committed in `data/`. The app imports them at build time, so a normal build does not need to rebuild them.

```sh
# 1. Geography: hex grid, terrain, elevation, rivers, borders -> data/world.json
pip install numpy shapely pillow pyshp            # shapely >= 2.1
python3 pipeline/build_world.py                   # downloads inputs into pipeline/cache/ on first run (~80 MB)
python3 pipeline/preview.py                       # optional QA render -> pipeline/cache/preview.png

# 2. Curated datasets (states, cities, history, culture, nature, ...) are generated by the scripts in data/gen/
python3 data/gen/gen_states.py
python3 data/gen/gen_misc.py
(cd data/gen && python3 build_history.py && python3 c2_build.py && python3 n_build.py)
python3 data/gen/build_districts_data.py          # districts.json, after pipeline/build_districts.py (see its header)
python3 data/gen/build_sources.py                 # data/sources.json, the Sources page
for f in indicators military hazards commerce sources; do python3 data/gen/adv_$f.py; done   # advisor datasets

# 3. City yields: real counts from fetched tables -> data/cities.json (see pipeline/README.md, "City yields")
pip install pyarrow                               # for the Overture extract only
python3 pipeline/fetch_overture_worship.py        # places of worship (reads ~300 MB of row groups over HTTP)
python3 pipeline/fetch_city_sources.py            # Census 2011 worker tables, RBI GSDP; writes data/provenance/cities.json
python3 pipeline/build_city_yields.py

# 4. Source proof: URL, date, size and SHA-256 of each archived raw input -> data/provenance.json
python3 pipeline/provenance.py                    # keeps existing cache rows when pipeline/cache/ is absent

# 5. Validate against the TypeScript data contract (src/core/types.ts)
python3 data/validate.py
python3 data/validate_history.py
python3 data/validate_advisors.py
python3 data/validate_layers.py
```

For the projection, grid and terrain rules, see [`pipeline/README.md`](pipeline/README.md). For per-field sourcing, see [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md), and for the fact-check log, see [`docs/FACTCHECK.md`](docs/FACTCHECK.md).

## Releases and deploys (Cloudflare Workers)

The site is served from Cloudflare Workers at https://indiaciv.3yp.workers.dev/: static files plus a small Worker for failure reports, cookie-free visit counts and starting the scheduled GitHub workflows. Since v1.0.0 (#88) the live site changes only when a release is deployed, not on every merge to `main`:

- **Code changes go live with a release.** Merging a pull request to `main` does not change the live site. To ship what is on `main`, publish a GitHub Release: Releases → **Draft a new release** → **Choose a tag** → type the next version (`v1.1.0` for features, `v1.0.x` for fixes) → target `main` → **Generate release notes** → **Publish release**. The **Deploy** workflow ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) then checks that the tag is a commit on `main`, builds it with `npm run build:web` (Node 22) and runs `wrangler deploy` with the settings in [`wrangler.jsonc`](wrangler.jsonc) (worker `indiaciv`, code `worker/index.js`, assets from `dist-web/`, cron triggers, observability). The Cloudflare version is tagged with the release name, and the workflow fails unless the live page serves the files it just built. Drafts and pre-releases are not deployed; a pre-release is deployed when it is later edited into a full release.
- **Data refreshes go live on their own.** When a merge to `main` changes only files under `data/` since the latest release (a merged data-refresh PR), the Deploy workflow cuts the next patch release after the latest published release itself (`v1.0.1`, `v1.0.2`, ...) and deploys it. A file moved into `data/` from elsewhere counts as a code change. If `main` also holds code that has not been released yet, the data waits for the next release, so code never goes live without one; the run's summary lists the unreleased files.
- **If a Deploy run fails**, the live site stays on the previous release. Fix the cause, then use **Re-run all jobs** on that run (a data patch release that was already cut is deployed again) or **Run workflow** with the release tag.
- **Rolling back (or forward).** Actions → **Deploy** → **Run workflow** → type a release tag (for example `v1.0.0`) → **Run workflow**. That release's code and data are rebuilt and deployed. The next release or data patch moves the site forward again.
- **Pull requests** are still built by Cloudflare Workers Builds (the required `Workers Builds: indiaciv` check). Workers Builds also builds `main`, but its deploy command there is `npx wrangler versions upload`, which uploads a version without making it live.
- **Secrets:** `CLOUDFLARE_DEPLOY_TOKEN` (a Cloudflare API token made from the **Edit Cloudflare Workers** template, limited to this account) is a secret of the `production` environment (Settings → Environments → production), whose deployment branches and tags are limited to `main` and `v*`, so no other workflow or branch can read it. `CLOUDFLARE_ACCOUNT_ID` is a repository secret. The failure monitor's `CLOUDFLARE_API_TOKEN` stays read-only (Account Analytics: Read) and cannot deploy.
- Every deploy is listed under the repository's **Environments → production** and in Cloudflare under Workers & Pages → indiaciv → **Deployments**.
- Headers come from [`public/_headers`](public/_headers): hashed files under `/assets/` are cached for a year, the page itself is always revalidated, and every page and file the site serves carries baseline security headers (a Content-Security-Policy that allows only the site's own files, `nosniff`, a referrer policy, a permissions policy that turns off camera, microphone and location, and no framing by other sites). HTTPS is already forced for every `.dev` domain by the browsers' preload list.
- An address that matches no file (a mistyped or badly pasted link) gets [`public/404.html`](public/404.html), a short page with a link back to the map, still with status 404. Missing files under `/assets/` stay plain 404s.
- Cron triggers: GitHub drops many of its own scheduled runs under load (it dropped the 1 Dec 2026 data refresh, #79), so the Worker's cron triggers in `wrangler.jsonc` start the data refresh every day at 08:47 IST, the failure monitor every hour and the weekly visitor numbers on Mondays at 09:11 IST, through GitHub's workflow-dispatch API. This needs one Worker secret, `GH_DISPATCH_TOKEN` (Cloudflare → Workers & Pages → indiaciv → Settings → Variables and Secrets, the Worker's own section, not the one under Build): a fine-grained GitHub token for this repository only with "Actions: Read and write". Without it the triggers only log a warning and the workflows' own GitHub schedules remain.
- Failure monitoring: static files are served before the Worker runs; the Worker receives failure reports from visitors' browsers at `POST /log` (`src/core/report.ts`) and logs paths that match no file (people get the 404 page). Workers Logs and Traces are on, and an hourly GitHub Action turns real visitors' repeated failures into GitHub issues. [docs/MONITORING.md](docs/MONITORING.md) explains what is recorded (the failure reports carry no IP address, cookies or typed text; Cloudflare's own request logs may) and where to see and count failures in the Cloudflare dashboard.
- Visitor numbers (#94): the page sends cookie-free counts (page views, referring site, phone or desktop, which features were opened, time on page) to the Worker at `POST /e` (`src/core/track.ts`), which writes them only to Workers Analytics Engine (Cloudflare's own invocation logs record each request, as for `/log`), with at most 20 points a request and 30 requests a minute per address. The site sends no IP address, cookies, stored IDs or typed text. Every Monday the **Visitor numbers** Action posts the last 7 whole days on the GitHub issue "Visitor numbers", and it can be run by hand for any number of days. Add `?utm_source=linkedin` (or similar) to links you post to tell them apart, and open the site once with `#count=off` so your own visits are not counted. See [docs/ANALYTICS.md](docs/ANALYTICS.md).

## Continuous integration

Every pull request to `main` runs `.github/workflows/ci.yml`, three jobs that branch protection requires:

- **build**: `npm ci`, the failure-monitor, visitor-numbers, Worker cron and release-plan unit tests (`node --test scripts/monitor/*.test.mjs scripts/analytics/*.test.mjs scripts/release/*.test.mjs scripts/pages/*.test.mjs scripts/quiz.test.mjs`, which include the state and city pages' addresses, titles, sources and sitemap, and the daily quiz's day number, answer order, distances and streaks), `npm run build:web` (TypeScript check + web build + state and city pages), `npm run validate:pages` (html-validate on every state and city page) and `npm run build` (offline single file)
- **data-validation**: `data/validate.py`, `validate_history.py`, `validate_advisors.py`, `validate_layers.py` (which also fails if a dataset on the Sources page has no entry in `data/provenance.json`), and the refresh-schedule tests (`python3 -m unittest refresh/test_schedule.py`)
- **ui-smoke**: `npm run smoke` serves the built site and checks the main flows. At desktop and phone sizes: the map paints, startup encodes only a few icons before the loading screen clears and requests the road network and the panel and lens details only after the map is up, and search finds places (extra spaces ignored) and opens their panels with their details. Every top-bar chip opens its details by click or tap and by Enter, closes with Escape and gives focus back: Gold opens GDP growth with the latest quarter; Population, Food, Production, IITs & IIMs, Heritage sites and Sacred sites open their history (whose data is not requested before the click) with the chip's figure, cards, a chart and a full table, and Sacred sites puts each place in one era and leaves out Lumbini (Nepal); Year opens the sources list. Each of the intro card's five Start-here tiles opens its view in one click or tap and closes the card (history starts in BCE; the Taj tile is skipped where the browser has no WebGL). From the keyboard, the card takes focus, the map's shortcut keys do nothing behind it (also with focus on the page itself), "/" closes it and focuses search, Tab reaches the tiles, Escape closes it without changing the map, and Enter on the GDP tile opens GDP growth only, with focus going to the Gold chip when it closes. At desktop size, hovering a chip still shows its tooltip and every chip has the hand pointer. At phone size: 3D opens close on the selected place, draws only rail with the default layers, adds national highways and expressways (without State Highways) when those layers are ticked in 3D and hides the highways when Roads is unticked, and names places. At both sizes the page view is counted at once, and the intro closing, the Gold chip, the GDP dialog, a search pick and time on page when the tab is hidden, each once, with nothing typed into search sent; `#count=off` stops a browser sending counts; the GDP Start-here tile counts as the tile, not a Gold chip click. At desktop size a chip opened with Enter is counted too. At desktop size: election links and the year picker work, 3D with Roads and Expressways ticked draws rail, national and state highways and expressways, and an uncaught error is reported to `/log` once (a normal visit sends none). Separate runs check that roads arriving late are drawn in 2D and draped in 3D, that 3D still opens with rail if the road file fails, that a district, a district lens, the Lok Sabha 2024 lens (hover names constituencies), a state panel's election history, the Advisors (A key) and a pasted link picked before the details arrive open whole when they do, that a shared link to a district shows its census on the first paint, that panels still open if the details fail to load, that animated units move under reduced motion, that Reset restores the default layers, and, at desktop size, that hand-edited links with a centre outside India's bounding box open the home view while a tiny zoom or an out-of-range year is clamped, an unknown place opens no panel, and a link pasted into the open tab is applied, and that the panel, Rankings, Compare, the Almanac, Share, the timeline and search work from the keyboard, with focus returning after a dialog closes, and that a new search typed right after a pick keeps its list open. In a narrow 360 px window, closing the panel from the keyboard moves focus to the search button. A separate run checks the state and city pages: `robots.txt` points to `sitemap.xml`, every sitemap address answers, the Maharashtra page has a source and year on every facts row, its shape and a map link that opens Maharashtra's panel, and the Mumbai page links to its state and the map, and the map opened from a state page counts as a view from `site-pages`. A separate run checks the daily quiz at desktop and phone sizes: none of its code loads before it is opened; the Quiz button opens today's puzzle with its shape, one clue and the map; a wrong guess shows its distance and direction and adds a clue; the right one ends the game with a result to share that does not name the district; the result and streak stay after a reload; Show on the map opens the district; a `/#quiz` link opens the quiz without the intro, and one Escape closes it. No page errors may occur.

Ruleset for `main` (Settings → Rules): require a pull request; require status checks `build`, `data-validation`, `ui-smoke` with source **GitHub Actions** (so no other app's check of the same name counts); require branches to be up to date; block force pushes; no bypass list.

## Data refresh (owner only)

A monthly GitHub Action re-fetches open feeds (World Bank national figures and their yearly series since 1960, MoSPI GDP growth, UNESCO World Heritage inscriptions, IMD district monsoon rainfall, optionally data.gov.in), validates them and keeps the last good data if anything fails. If the full data validation fails after the feeds are written, `data/` is restored and the feeds written in that run are marked as failed. It then opens (or updates) one pull request from the `data-refresh` branch, with the owner's `DATA_PR_TOKEN` secret so that the PR's CI runs without anyone approving it; merging it cuts a data patch release that goes live (see Releases and deploys). The status appears in the Almanac. It runs once a month, on the 1st or the first day after it that a start gets through: it is started every morning (by the Worker's cron trigger, with GitHub's own schedule as a backup), and each start first checks whether the month already has a successful refresh and stops if it does. A run in which any feed fails does not count, so the next morning retries. From the 3rd of a month with no successful refresh, the hourly monitor opens a `data-refresh-overdue` issue, which closes itself once the refresh succeeds. Setup, feeds and API-key secrets are described in [`refresh/README.md`](refresh/README.md).

## Data sources and licenses

| Data | Source | License / terms |
| --- | --- | --- |
| State and UT boundaries | DataMeet India community, `datameet/maps` | **CC BY 4.0**. "India state boundaries by DataMeet India community (CC BY 4.0)" |
| District boundaries | OpenStreetMap, via the vardhan-maps package (with Government of India depiction patches) | **ODbL 1.0**. "© OpenStreetMap contributors (ODbL)". See the ODbL note below |
| District statistics | Census of India 2011 (Primary Census Abstract, religion tables); NFHS-5 district fact sheets 2019-21 (IIPS / MoHFW), via the pigshell and jvargh7 mirrors | Government of India publications; mirrors MIT (both warn their data is unvalidated) |
| Coastline, rivers, lakes, neighbouring countries | Natural Earth 1:10m | Public domain |
| Elevation and bathymetry | AWS Terrain Tiles (Mapzen terrarium) | Public-domain sources with required attribution ([Tilezen list](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)): "SRTM data courtesy of the U.S. Geological Survey", "GMTED2010 data courtesy of the U.S. Geological Survey", "Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration" |
| Population, literacy, sex ratio, urbanisation, languages, religion | Census of India 2011 (Office of the Registrar General & Census Commissioner) | Government of India open data |
| GSDP and per-capita income | NSO (MoSPI) state estimates via the RBI Handbook of Statistics on Indian States 2025-26 (2024-25; Nagaland and Ladakh 2023-24); India GDP and the FY2024-25 rupee-dollar rate from the RBI Handbook of Statistics on the Indian Economy 2025-26 | Government of India open data |
| Normal rainfall | India Meteorological Department (IMD) | Government of India open data |
| Wonders and intangible heritage | UNESCO World Heritage Centre and ICH lists, Archaeological Survey of India | Facts only; all blurbs are original |
| Tiger reserves, parks, biosphere reserves, wetlands | NTCA, WII / ENVIS, MoEFCC, Ramsar Sites Information Service | Facts only |
| Peaks and passes | Survey of India and standard references | Facts only |
| Infrastructure and routes | Ministry of Ports, AAI, CEA, CWC, ISRO, Ministry of Education, PPAC, Indian Railways, NHAI / MoRTH | Facts only; Government of India publications |
| Rail freight corridors and extra track; highways and main roads | OpenStreetMap, Geofabrik India extract (data of 29 Nov 2026) | **ODbL 1.0**. "© OpenStreetMap contributors (ODbL)". See the ODbL note below |
| Groundwater use; migration | CGWB National Compilation on Dynamic Ground Water Resources of India 2025; Census of India 2011 table D-02 | Government of India publications |
| State health and household indicators | NFHS-6 2023-24 and NFHS-5 2019-21 (IIPS / MoHFW; NFHS-5 for clean cooking fuel, sex ratio at birth and anaemia, which the NFHS-6 state fact sheets do not report) | Government of India publications |
| State unemployment and women's labour force participation | MoSPI Periodic Labour Force Survey, Annual Report 2025 | Government of India publications |
| State installed power capacity | Central Electricity Authority (location-wise state tables) and MNRE state-wise renewable capacity, both 31 Oct 2026 | Government of India publications |
| State FDI equity inflows | DPIIT Quarterly FDI Fact Sheet to March 2026 (2025-26, top 10 states) | Government of India publications |
| State household consumption | MoSPI Household Consumption Expenditure Survey 2023-24 (HCES), Fact Sheet | Government of India publications |
| State higher education | Ministry of Education, AISHE Final Report 2023-24 | Government of India publications |
| State infant mortality | Office of the Registrar General, SRS Statistical Report 2024 | Government of India publications |
| State forest cover | Forest Survey of India, India State of Forest Report 2023 (ISFR 2023) | Government of India publications |
| State port cargo | Ministry of Ports, Shipping and Waterways (Transport Research Wing), cargo handled at major and non-major ports, 2025-26 | Government of India publications |
| Mother tongue by district | Census of India 2011 table C-16, via the saketlab/censusindia package | Government of India open data; package MIT |
| Crop production by district | Directorate of Economics & Statistics (MoA&FW) Crops APY 2022-23, via Bharatnomy-in/BN-DATA | Government of India open data (GODL-India) |
| Air quality (PM2.5) | ACAG / Washington University in St. Louis, SatPM V6.GL.03, annual mean 2024 | **CC BY 4.0**. Cite Shen et al. (satpm.org) |
| Election results | Election Commission of India results and statistical reports, via the arjunswaj/elections and sameerumralkar/india-lok-sabha-results compilations | ECI public results; compilations MIT or no licence stated |
| Places of worship (city Faith yield) | Overture Maps Foundation Places, release 2026-11-18.0 | **CDLA-Permissive-2.0** |
| Official district count | Local Government Directory (LGD), read 30 Nov 2026 | Government of India open data |
| National population and GDP (monthly refresh) | World Bank World Development Indicators | **CC BY 4.0** |
| Population, farm output and industry output every year since 1960 (top bar panels, monthly refresh) | World Bank World Development Indicators (SP.POP.TOTL, NV.AGR.TOTL.CD, NV.IND.TOTL.CD) | **CC BY 4.0** |
| UNESCO World Heritage properties by year inscribed (Heritage sites panel and count, monthly refresh) | UNESCO World Heritage Centre, World Heritage List via the UNESCO open data platform (dataset whc001) | UNESCO open data (CC BY-SA 3.0 IGO) |
| IITs and IIMs by founding year and the year each became an IIT or IIM | Wikipedia lists "Indian Institutes of Technology" and "Indian Institutes of Management" (fixed revisions, Dec 2026) | **CC BY-SA 4.0** |
| India GDP growth since 1950-51, annual and quarterly (monthly refresh) | MoSPI, National Statistics Office: National Accounts Statistics via the eSankhyiki NAS API; GDP at constant prices (2011-12 prices to 2022-23, 2022-23 prices after) | Government of India open data (no licence stated; attribute MoSPI) |
| Air routes | OpenFlights route database (frozen June 2014) plus hand-curated additions (marked `src: "curated"`) | ODbL 1.0 / DbCL (OpenFlights); not DGCA data |
| District HQ points | datta07/INDIAN-SHAPEFILES | MIT |
| District formation years | FLAME University "India State Stories" tables via yashveeeeeeer/india-geodata | CC BY 4.0 repository; source terms unverified |
| History | Standard survey histories (Thapar, Singh, Chandra and others), with NCERT cross-checks. Empire extents loosely follow Schwartzberg's *Historical Atlas of South Asia* | Facts only; all text and outlines are original |

**ODbL note (OpenStreetMap-derived data).** The district geometry, the road network and part of the rail network are derived from OpenStreetMap (© OpenStreetMap contributors). The derived databases in this repository — the district layer of `data/world.json` (the per-hex `district` array, the `districts` list and the `district` border polylines), the geometry-derived fields of `data/districts.json` (`areaKm2`, point placement), `data/roadnet.json`, and the OpenStreetMap lines of `data/railnet.json` (those marked `f` or `o`) — are made available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Any rights in individual contents are licensed under the Database Contents License. The project's MIT licence covers the code only.

**Not Survey of India data.** State lines come from DataMeet and district lines from OpenStreetMap, adjusted to India's official depiction. They are not Survey of India boundaries and not an official or survey-grade map.

**Credit lines:** District boundaries © OpenStreetMap contributors (ODbL). India state boundaries by DataMeet India community (CC BY 4.0). Natural Earth (public domain). Terrain: AWS Terrain Tiles; SRTM and GMTED2010 data courtesy of the U.S. Geological Survey; global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration. Air routes: OpenFlights (ODbL). Statistics: Census of India 2011, NFHS-5 and NFHS-6, MoSPI (including PLFS and HCES 2023-24), RBI (Handbooks of Statistics on Indian States and on the Indian Economy, 2025-26), CEA and MNRE (31 Oct 2026), DPIIT (FDI 2025-26), Ministry of Education (AISHE 2023-24), Office of the Registrar General (SRS 2024), Forest Survey of India (ISFR 2023), MoPSW (port cargo 2025-26), IMD, ECI, LGD and DES. Air quality: ACAG SatPM (CC BY 4.0, Shen et al.). Places of worship: Overture Maps Foundation (CDLA-Permissive-2.0). National figures: World Bank (CC BY 4.0) and MoSPI national accounts. IIT and IIM lists: Wikipedia (CC BY-SA 4.0). Heritage and nature: UNESCO, ASI, NTCA, MoEFCC and Ramsar.

## Disclaimer

- All figures are approximate. They are rounded and simplified for a game-style view, and some are estimates (for example the 2025 population projections and the city economy estimate behind Gold, which assumes state-average output per person). Do not use them for research or official purposes.
- India's area is shown as the official **3,287,263 km²**. The per-state areas in the data cover the area India administers and add up to about 3.17 million km².
- The map follows **India's official boundary depiction**. Jammu & Kashmir and Ladakh include PoK, Gilgit-Baltistan and Aksai Chin, and Arunachal Pradesh is shown in full. Boundaries are simplified to an 8 km hex grid, so this is not a survey-grade map.
- Empire extents are schematic sketches of each polity at its peak, not authoritative historical borders. The map says so in history mode.

## Project structure

```
index.html            app shell (HUD, panels, modals)
src/
  main.ts             boot and data loading
  app.ts              render loop (cached terrain base + per-frame overlay), input wiring
  state.ts            global app state + tiny event bus
  view.ts             camera: pan / zoom / inertia / fly-to, pointer, touch and keyboard input
  core/               data loading, hex grid & projection, territories, lore text, data contract (types.ts)
  render/             terrain chunks, lenses, fog/clouds, scene overlay (cities, labels, markers), animation, icons
  ui/                 HUD + lens picker, panel, search, minimap, history timeline, compare, Gazetteer, rankings,
                      almanac, share, 3D toggle, intro, URL hash, keyboard and screen-reader helpers (a11y.ts)
  ui/advisors/        council of advisors drawer, charts, Explorer
  view3d/             three.js diorama (lazy-loaded)
  style.css
data/                 curated datasets (*.json), generators (gen/), validators (validate*.py)
pipeline/             geography pipeline -> data/world.json (see pipeline/README.md)
refresh/              monthly data-refresh job (see refresh/README.md)
scripts/              screenshot, smoke-test and perf helpers (Playwright), failure monitor, visitor numbers, release planning, 3D footprint generator,
                      state and city pages + sitemap (pages/build.mjs)
worker/               Cloudflare Worker: failure reports (POST /log), visit counts (POST /e), not-found logging and the 404 page
public/               icons, manifest, link-preview image, 404 page, robots.txt, response headers (_headers)
docs/                 DATA_SOURCES.md, FACTCHECK.md, MONITORING.md, ANALYTICS.md, screens/
```

## License

Code: MIT, see [LICENSE](LICENSE). Data keeps its source licenses (see above). In particular, the state boundaries are CC BY 4.0 and need the DataMeet attribution, and the district boundaries are ODbL and need "© OpenStreetMap contributors".
