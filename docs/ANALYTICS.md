# Visitor numbers: how visits and features are counted

Added in #94 so we can see how many people open the site, where they come from and what they use, without cookies
or any third-party service. Counting runs only on the Cloudflare site (and localhost); the offline single-file build sends nothing.

## What is sent

`src/core/track.ts` sends small JSON bodies to the site's own `POST /e` (handled by `worker/index.js`):

- **When the page opens:** one `view` event, before any map data loads, so a visit counts even if the map fails.
- **Each time the tab is hidden** (switching apps or tabs, closing the page): the features opened since the last send.
  Each event and detail is counted **once per page load**, so every count means "page loads that did this".

| Event | Detail | Meaning |
|---|---|---|
| `view` | `home`, `link` (a shared link to a place, lens, mode or advisor), `hash` (a link to a map position) | The page was opened |
| `explore` | | The intro card was closed with Explore |
| `lens` | lens id, for example `population` | A lens was chosen (the lens a shared link opens is not counted) |
| `history` | | History mode was opened |
| `select` | kind: `city`, `state`, `district`, `wonder`, … | A panel was opened by clicking or searching |
| `search` | | A search result was picked |
| `3d` | | The 3D view was opened |
| `open` | `share`, `pedia`, `rankings`, `compare`, `almanac`, `advisors`, `gdp`, `chiphist`, `lenspicker` | A dialog or the Advisors drawer was opened |
| `chip` | `gold`, `pop`, … | A top-bar chip was clicked |
| `click` | the element's `data-track` value | Any element with a `data-track="name"` attribute was clicked |
| `time` | | Seconds the tab was visible before the visitor first left it (the value; capped at an hour) |

Each send also carries: the referring site's host name (only when the visitor came from another site; for example
`linkedin.com` or `com.linkedin.android`), a `utm_source` (or `src`) tag from the address if there is one, `phone`,
`tablet` or `desktop`, the window size, the page path (no query string or hash), and the same random per-page-load
visit ID the failure reporter uses. The Worker adds the country and tags the traffic `visitor`, `bot` or `cloud`
(worker/source.js).

**Not sent or stored:** IP addresses, cookies, stored IDs, anything the visitor typed (search text, names), the full
referring address, or the hash. Nothing is written to Workers Logs; the counts go only to Workers Analytics Engine
(dataset `indiaciv_events`, binding `EVENTS`), which keeps data for 3 months.

To add a count for a new button, give it `data-track="short-name"` (letters, digits, `-`); nothing else is needed.

## Reading the numbers

- **Every Monday morning (09:11 IST)** the **Visitor numbers** GitHub Action (`.github/workflows/visitor-summary.yml`,
  code in `scripts/analytics/`) posts last week's numbers as a comment on the GitHub issue titled **Visitor numbers**
  (label `visitor-stats`; it opens that issue the first time). The Worker's cron trigger starts it, with GitHub's own
  schedule as the backup (see #79).
- **Any time:** Actions → **Visitor numbers** → **Run workflow**, with the number of days. Tick "Only show the numbers"
  to see them on the run page without a comment.
- The summary shows page loads per day, how people arrived (home page or a shared link), referring sites, campaign
  tags, phone vs desktop, countries, the share who closed the intro with Explore, the share who left within 10 seconds
  or stayed a minute or more, and every feature with how many page loads used it. Bots and cloud networks are left out.

It uses the failure monitor's read-only secrets `CLOUDFLARE_API_TOKEN` (Account Analytics: Read) and `CLOUDFLARE_ACCOUNT_ID`.

## Tagging links you post

Add `?utm_source=<where>` to links you share, for example `https://indiaciv.3yp.workers.dev/?utm_source=linkedin`.
The tag shows up under "Campaign tags". Apps often hide the referring site, so tags are the reliable way to tell posts apart.

## Not counting your own visits

Open the site once with `#count=off` at the end of the address (for example `https://indiaciv.3yp.workers.dev/#count=off`).
That browser then sends no counts (a flag in its local storage, not an ID). `#count=on` turns counting back on.
Failure reports are not affected.

## Limits

- Cloudflare's free plan allows 100,000 Worker requests a day; each visit makes about two (the page view and one send
  when the tab is hidden), and static files do not count.
- A visitor whose browser blocks `sendBeacon` and `fetch` to the site, or who closes the page within a split second,
  is not counted. `time` is measured only until the first time the tab is hidden.
