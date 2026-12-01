# Data refresh (owner only)

The site is static. Fresh data reaches it through a scheduled GitHub Action in this repository:

1. `.github/workflows/refresh-data.yml` refreshes once a month. GitHub creates scheduled runs on a best-effort basis and drops many of them under load (it dropped this workflow's only run on 1 Dec 2026, #79), so the workflow is started **every morning at 08:47 IST** by two independent clocks: the site's Cloudflare Worker cron trigger (`worker/index.js`, needs the `GH_DISPATCH_TOKEN` Worker secret below) and the workflow's own `schedule` as a backup. Its first job, `due` (`refresh/schedule.py due`), looks for a run this month (UTC) whose `refresh` job succeeded, and if there is one it stops there. So the refresh runs on the 1st, or the first later day a start gets through, and then waits for next month. A run where any enabled feed failed ends as failed (after its PR step), so it does not count and the next morning retries. To run it again in a month that is already done, press **Actions → Refresh data → Run workflow** with **force** ticked. A run limited to some feeds (the **feeds** box) is titled `Refresh data (<feeds>)` and never counts as the month's refresh, so the daily starts still run the full refresh.
2. `refresh/run.py` runs every enabled feed in `refresh/registry.json`: fetch → validate (plausible ranges, coverage, no going backwards) → write.
3. **Last-known-good:** if a source is down, slow, or returns odd values, its file is left untouched. All data validators run afterwards; if any fails, `data/` is restored (changed files are checked out again and new files are removed) and the feeds this run wrote are recorded as failed (`python3 refresh/run.py --mark-reverted`). A feed can also update its own `sources.json` caption after writing: the monsoon feed sets the season and dates there. If that step fails, the feed's file is put back.
4. `data/refresh-status.json` records `lastChecked`, `lastUpdated`, `status` and `message` per feed; the Almanac's data-refresh table shows it.
5. Every run that changes anything (the feed status file always changes) rebuilds the `data-refresh` branch from `main`, force-pushes it, and opens a pull request, or updates the one already open, so there is never more than one refresh PR. It then starts CI on the branch. Merging the PR redeploys the site. This needs Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests" turned on.

**Worker secret `GH_DISPATCH_TOKEN`** (owner, once): on GitHub, Settings → Developer settings → Fine-grained tokens → Generate: repository access *Only select repositories* → `india-civ`; permissions → Repository → **Actions: Read and write** (nothing else); pick an expiry and note it. In Cloudflare: Workers & Pages → indiaciv → Settings → Variables and Secrets → Add → type *Secret*, name `GH_DISPATCH_TOKEN`. Each start is logged in Workers Logs as `refresh_dispatch` (status 204 = started). When the token expires, starts fail with 401 there and the overdue issue below appears; make a new token and replace the secret.

**Overdue alert:** from the 3rd of a month with no successful refresh, the hourly **Monitor failures** workflow (`refresh/schedule.py overdue`) opens one issue labelled `data-refresh-overdue`; it closes itself once the month's refresh succeeds.

Anyone can see the workflow and its runs, because the repository is public; only people with write access can run it. API keys live in **Settings → Secrets and variables → Actions** and never ship to the site.

## Feeds
| id | source | key needed | default |
|---|---|---|---|
| worldbank-national | World Bank WDI API | no | on |
| mospi-gdp | MoSPI eSankhyiki NAS API (GDP at constant prices: annual back series, 2011-12 and 2022-23 series, quarterly 2022-23 series; `fetchers/mospi_gdp.py`) → `data/gdp.json`, shown from the top bar's Gold chip. A new quarter's press note (end of Feb, May, Aug, Nov) adds a quarter; the build stops if a year or quarter has no growth rate or the latest quarter goes backwards. First built from saved API responses by `data/gen/build_gdp.py` | no | on |
| datagovin-resources | data.gov.in OGD API | `DATA_GOV_IN_API_KEY` | off until configured |
| imd-monsoon-districts | IMD District Rainfall Distribution, via the open sayantan-aquacarta/rainfall-pipeline CSVs on GitHub (parser: `pipeline/build_monsoon.py`) → `data/monsoon.json` | no | on (Jun-Sep: latest report; Oct-May: keeps the season's final report) |

To enable data.gov.in: get a free key at data.gov.in (My Account → API key), add it as the `DATA_GOV_IN_API_KEY` secret, add resource ids under `params.resources` in `registry.json`, set `"enabled": true`.

## Sources that are not machine-readable
Census 2011, NFHS-5, PLFS, MoSPI GSDP, ISFR, CEA capacity, AISHE, SRS and similar are published as PDF/Excel on release schedules (mostly yearly). They are curated by hand: read the new table, record it with its URL, SHA-256 and size in `data/provenance/official_2026*.json` (see `data/gen/fetch_official.py`), point the relevant `data/gen/*.py` script at it, run it and its validator, and commit. Release calendar reminders (the vintage in use in brackets):
- MoSPI GSDP: ~August each year · RBI Handbook of Statistics on Indian States: ~late November (2025-26 edition, GSDP 2024-25, in use) · RBI Handbook of Statistics on the Indian Economy: ~July (2025-26) · PLFS annual: ~September (2025) · HCES: irregular (2023-24) · CEA and MNRE installed capacity: monthly (31 Oct 2026) · DPIIT FDI fact sheet: quarterly (to March 2026) · MoPSW port cargo: monthly (2025-26) · ISFR: every 2 years (2023, published Dec 2024) · AISHE: yearly (2023-24) · SRS statistical report: yearly (2024) · DGCI&S state exports: quarterly reports list only the top 10 states (not yet updated) · NFHS-6: state fact sheets out May 2026 (in use; they omit clean cooking fuel, sex ratio at birth and anaemia, so those stay NFHS-5) · Census: next round pending.

Run locally: `python3 refresh/run.py` (all) or `python3 refresh/run.py worldbank-national`.
