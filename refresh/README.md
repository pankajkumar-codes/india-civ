# Data refresh (owner only)

The site is static. Fresh data reaches it through a scheduled GitHub Action in this repository:

1. `.github/workflows/refresh-data.yml` runs on the 1st of each month (07:00 IST) or when you press **Actions → Refresh data → Run workflow**.
2. `refresh/run.py` runs every enabled feed in `refresh/registry.json`: fetch → validate (plausible ranges, coverage, no going backwards) → write.
3. **Last-known-good:** if a source is down, slow, or returns odd values, its file is left untouched. All data validators run afterwards; if any fails, `data/` is restored (changed files are checked out again and new files are removed) and the feeds this run wrote are recorded as failed (`python3 refresh/run.py --mark-reverted`). A feed can also update its own `sources.json` caption after writing: the monsoon feed sets the season and dates there. If that step fails, the feed's file is put back.
4. `data/refresh-status.json` records `lastChecked`, `lastUpdated`, `status` and `message` per feed; the Almanac's data-refresh table shows it.
5. Every run that changes anything (the feed status file always changes) rebuilds the `data-refresh` branch from `main`, force-pushes it, and opens a pull request, or updates the one already open, so there is never more than one refresh PR. It then starts CI on the branch. Merging the PR redeploys the site. This needs Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests" turned on.

Anyone can see the workflow and its runs, because the repository is public; only people with write access can run it. API keys live in **Settings → Secrets and variables → Actions** and never ship to the site.

## Feeds
| id | source | key needed | default |
|---|---|---|---|
| worldbank-national | World Bank WDI API | no | on |
| datagovin-resources | data.gov.in OGD API | `DATA_GOV_IN_API_KEY` | off until configured |
| imd-monsoon-districts | IMD District Rainfall Distribution, via the open sayantan-aquacarta/rainfall-pipeline CSVs on GitHub (parser: `pipeline/build_monsoon.py`) → `data/monsoon.json` | no | on (Jun-Sep: latest report; Oct-May: keeps the season's final report) |

To enable data.gov.in: get a free key at data.gov.in (My Account → API key), add it as the `DATA_GOV_IN_API_KEY` secret, add resource ids under `params.resources` in `registry.json`, set `"enabled": true`.

## Sources that are not machine-readable
Census 2011, NFHS-5, PLFS, MoSPI GSDP, ISFR, CEA capacity, AISHE, SRS and similar are published as PDF/Excel on release schedules (mostly yearly). They are curated by hand: update the relevant `data/gen/*.py` script, run it and its validator, and commit. Release calendar reminders:
- MoSPI GSDP: ~August each year · PLFS annual: ~September · CEA installed capacity: monthly · ISFR: every 2 years · AISHE: yearly · SRS bulletins: yearly · NFHS-6: state fact sheets out May 2026 (in use) · Census: next round pending.

Run locally: `python3 refresh/run.py` (all) or `python3 refresh/run.py worldbank-national`.
