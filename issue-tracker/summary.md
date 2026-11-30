# Issue tracker summary

One row per GitHub issue. Update this file in the same PR whenever an issue is opened, changes status, or is closed by a fix PR (workflow Section 14).

Last updated: 30 Nov 2026. 30 issues: 29 closed, 1 open.

## Rules

- Every bug or request from the owner gets an issue before work starts. Title in the owner's words; body has steps, expected vs actual, screen, evidence and severity.
- Issues labelled `reported-by-monitoring` are opened and updated automatically by the hourly failure monitor (docs/MONITORING.md); they are tracked on GitHub by that label, not in the table below.
- Labels: source (`reported-by-owner`, `found-in-review`, `found-by-ci`, `reported-by-monitoring`), `severity: high|medium|low`, `already-fixed` for issues filed after the fix merged, `blocked` when waiting on a source or the owner. Type labels (`bug`, `enhancement`, `documentation`, `process`, `question`) and topic labels (`demo-video`, `launch-assets`) are added where they fit.
- A fix PR references its issue (`Fixes #N`) and the issue closes when that PR merges. Issues backfilled after the fix were verified on `main` at c9476c0 before closing.
- Evidence (frames from the owner's recordings, screenshots) lives in `issue-tracker/evidence/<date>-<source>/`; issue bodies link to it on `main`.
- `demo-video` and `launch-assets` items have no PR because those files are kept outside the repo.

## Issues

| Issue | Title | Reported | Source | Severity | Status | Fixing PR |
|---|---|---|---|---|---|---|
| #7 | Demo without audio is waste: add an audio briefing of what the demo is doing | 30 Nov 2026 | reported-by-owner | medium | Closed | no PR (asset outside repo) |
| #8 | Change the demo narration to a male voice | 30 Nov 2026 | reported-by-owner | low | Closed | no PR (asset outside repo) |
| #9 | Rebuild the demo video to cover the new election-history feature, with male voice | 30 Nov 2026 | reported-by-owner | medium | Closed | no PR (asset outside repo) |
| #10 | Demo video must show the new text (Gazetteer) and the new trains and layer defaults | 30 Nov 2026 | reported-by-owner | medium | Closed | no PR (asset outside repo) |
| #11 | Add the CI checks needed for pull requests | 30 Nov 2026 | reported-by-owner | high | Closed | #1, #2 |
| #12 | Monthly data refresh: which actions run, are they scheduled, and do they still work now main only takes PRs? | 30 Nov 2026 | reported-by-owner | high | Closed | #1, #2 |
| #13 | LinkedIn: the URL preview card is not working | 30 Nov 2026 | reported-by-owner | medium | Closed | no PR (LinkedIn blocks *.workers.dev; needs custom domain) |
| #14 | Update the images in the repo wherever they still show the old branding | 30 Nov 2026 | reported-by-owner | medium | Closed | #3 |
| #15 | When a feature is added or changed, update its screenshots in the repo in the same PR | 30 Nov 2026 | reported-by-owner | low | Closed | #3, #4, #5, #6 |
| #16 | Build India's full political history: every Lok Sabha and every state assembly election since the first one after independence | 30 Nov 2026 | reported-by-owner | medium | Closed | #4 |
| #17 | Rename the Civilopedia panel (a Civilization game term) to Gazetteer | 30 Nov 2026 | found-in-review | low | Closed | #5 |
| #18 | Animated trains, ships & planes show a static object on web but move on mobile | 30 Nov 2026 | reported-by-owner | high | Closed | #6 |
| #19 | The train graphic doesn't look like a train | 30 Nov 2026 | reported-by-owner | low | Closed | #6 |
| #20 | Turn on only the core layers by default and let users tick the rest | 29 Nov 2026 | reported-by-owner | medium | Closed | #6 |
| #21 | Enable Cloudflare observability logs for the worker | 30 Nov 2026 | reported-by-owner | low | Closed | #6 |
| #22 | Loading screen can stay up forever on desktops with reduced motion | 30 Nov 2026 | found-by-ci | high | Closed | #6 |
| #23 | Use the latest images for the LinkedIn post, matching the newest site | 30 Nov 2026 | reported-by-owner | low | Closed | no PR (asset outside repo) |
| #24 | District count: map draws 792 districts but the official LGD count is 790 | 29 Nov 2026 | found-in-review | low | Closed | #43 |
| #25 | Rail layer is missing the Dedicated Freight Corridors and lines opened after 2016 | 29 Nov 2026 | found-in-review | medium | Closed | #43 |
| #26 | Add migration and groundwater data layers | 29 Nov 2026 | found-in-review | low | Closed | #43 |
| #27 | State-level indicators are behind the latest official releases (NFHS-6, PLFS 2025, CEA Aug 2026) | 29 Nov 2026 | found-in-review | medium | Open (9 of 29 refreshed; 20 listed in docs/FACTCHECK.md) | #43 (partial) |
| #29 | When I search for a place, I can't see where it is on the map: no name on it until I zoom in a lot | 30 Nov 2026 | reported-by-owner | medium | Closed | #36 |
| #30 | The bottom sheet for a searched wonder doesn't show its coordinates | 30 Nov 2026 | reported-by-owner | low | Closed | #36 |
| #31 | 3D view of a searched place opens very zoomed out; I have to zoom in a lot to see it | 30 Nov 2026 | reported-by-owner | high | Closed | #36 |
| #32 | Searching while in 3D: the sheet opens for the new place but the map stays where it was and drops back to 2D | 30 Nov 2026 | reported-by-owner | high | Closed | #36 |
| #33 | Airports have no name label in 3D, so I can't tell which airport I'm looking at | 30 Nov 2026 | reported-by-owner | medium | Closed | #36 |
| #34 | Search shows Pune twice, as a city and as a district: is that correct? | 30 Nov 2026 | reported-by-owner | low | Closed | #36 |
| #37 | Enable logging and traces in Cloudflare for any failure, so I know how many failures we get and can fix them | 30 Nov 2026 | reported-by-owner | high | Closed | #39 |
| #38 | Stop hosting on Vercel and remove everything about Vercel from the repo, actions and CI | 30 Nov 2026 | reported-by-owner | low | Closed | #40 |
| #41 | Monitor error logs automatically and raise real failures as GitHub issues, so I don't have to dig through logs | 30 Nov 2026 | reported-by-owner | medium | Closed | #42 |
