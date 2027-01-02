#!/usr/bin/env python3
"""Raise an issue when MoSPI publishes GDP at a newer base year than the site uses.

The GDP feed (fetchers/mospi_gdp.py) is fixed to one base year, BASE. When MoSPI withdraws it the refresh fails, but
while MoSPI serves an old and a new base year side by side the refresh keeps succeeding on the old one. So this asks
the API for GDP at every base year it has and, if one is newer than BASE:

  - opens one issue for it, listing the series available (the site can switch once the back series is out);
  - comments on that issue, while it is open, when more series arrive;
  - leaves it alone once someone has closed it.

An open issue is closed when its base year is no longer newer than BASE, that is, once the feed has switched.

Run: python3 refresh/base_year.py   (add --dry-run to print what it finds and change nothing)
Started by its own job in .github/workflows/refresh-data.yml. Needs GITHUB_TOKEN (issues: write) and
GITHUB_REPOSITORY unless --dry-run. Standard library only.
"""
import os, re, sys, urllib.error, urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import schedule  # noqa: E402
from fetchers import mospi_gdp as M  # noqa: E402
from fetchers.common import get_json  # noqa: E402

LABEL = "gdp-new-base-year"
TITLE = "MoSPI has GDP at a new base year: "
SERIES = "Series available: "
# at most 5 pages of 2 tries of 20 s each, well inside the job's timeout: a job GitHub cancels would spoil the refresh run
MAX_PAGES, TIMEOUT, TRIES = 5, 20, 2


def fetch_rows():
    """every GDP row the API has, at any base year"""
    rows, page, pages = [], 1, 1
    while page <= pages:
        q = {"indicator_code": 5, "account_code": 1, "page": page, "limit": 200}
        r = get_json(M.API + "?" + urllib.parse.urlencode(q), timeout=TIMEOUT, retries=TRIES)
        if not isinstance(r, dict) or r.get("statusCode") is not True or not r.get("data"):
            raise ValueError(f"page {page}: no data in the response")
        rows += r["data"]
        pages = r["meta_data"]["totalPages"]
        if pages > MAX_PAGES:
            raise ValueError(f"{pages} pages of GDP rows, more than the {MAX_PAGES} expected")
        page += 1
    return rows


def is_newer(base):
    return M.fy_start(base) > M.fy_start(M.BASE)


def newer_bases(rows):
    """{base year newer than BASE: sorted series names, e.g. ["Annual Back", "Quarterly Current"]}"""
    out, odd = {}, set()
    for d in rows:
        if not re.match(r"\d{4}\b", str(d.get("base_year"))):
            odd.add(str(d.get("base_year")))  # an unreadable label must not hide a readable new one
        elif is_newer(d["base_year"]):
            out.setdefault(d["base_year"], set()).add(f"{d.get('frequency')} {d.get('series')}")
    if odd:
        print(f"::warning::MoSPI rows with an unreadable base year were skipped: {', '.join(sorted(odd))}")
    return {b: sorted(s) for b, s in out.items()}


def issue_body(base, series):
    back = ("The annual back series is out, so the feed can switch once someone has checked its figures."
            if "Annual Back" in series else
            "The annual back series is not out yet. Until it is, the years before the new series cannot be shown at the new base year.")
    return (f"MoSPI's API now has GDP at base year **{base}**. The site uses **{M.BASE}**, and the monthly refresh stays on it "
            f"without an error for as long as MoSPI still serves it.\n\n{SERIES}{', '.join(series)}\n\n{back}\n\n"
            "To switch: change `BASE` and `QUERIES` in `refresh/fetchers/mospi_gdp.py`, rebuild with `data/gen/build_gdp.py`, and "
            "compare past growth rates before and after, because a new base year rewrites them.\n\n"
            "This issue closes itself once the feed uses the new base year. See refresh/README.md.")


def sync(repo, found):
    """Bring the issues in line with the newer base years found."""
    gh = schedule.gh
    q = urllib.parse.urlencode({"state": "all", "labels": LABEL, "per_page": 100})
    issues = {i["title"]: i for i in gh("GET", f"/repos/{repo}/issues?{q}") if "pull_request" not in i}
    wanted = {TITLE + b: b for b in found}
    for title, i in issues.items():
        # only when the feed has switched: a base year missing from one response must not close its issue
        if i["state"] == "open" and title.startswith(TITLE) and not is_newer(title[len(TITLE):]):
            gh("PATCH", f"/repos/{repo}/issues/{i['number']}", {"state": "closed", "state_reason": "completed"})
            print(f"Closed #{i['number']} ({title})")
    for title, base in wanted.items():
        body, i = issue_body(base, found[base]), issues.get(title)
        if i is None:
            try:  # make sure the label exists, so the next run finds this issue by it
                gh("POST", f"/repos/{repo}/labels", {"name": LABEL, "color": "d93f0b", "description": "MoSPI publishes GDP at a newer base year than the site uses"})
            except urllib.error.HTTPError as e:
                if e.code != 422:  # 422 = already exists
                    raise
            new = gh("POST", f"/repos/{repo}/issues", {"title": title, "body": body, "labels": [LABEL]})
            print(f"Opened #{new['number']}: {title}")
        elif i["state"] == "open" and SERIES + ", ".join(found[base]) not in (i.get("body") or "").splitlines():
            gh("POST", f"/repos/{repo}/issues/{i['number']}/comments", {"body": f"MoSPI changed what it has at base year {base}. {SERIES}{', '.join(found[base])}"})
            gh("PATCH", f"/repos/{repo}/issues/{i['number']}", {"body": body})
            print(f"Updated #{i['number']}: {title}")
        else:
            print(f"Already raised: #{i['number']} ({i['state']})")


def main(argv):
    if argv not in ([], ["--dry-run"]):
        sys.exit(__doc__)
    found = {}
    try:
        found = newer_bases(fetch_rows())
        print(f"The site uses base year {M.BASE}. Newer at MoSPI: " + ("; ".join(f"{b} ({', '.join(s)})" for b, s in found.items()) or "none"))
        if not argv:
            sync(os.environ["GITHUB_REPOSITORY"], found)
    except Exception as e:
        what = f"MoSPI has GDP at a newer base year ({', '.join(found)}) but its issue could not be updated" if found else "The check for a newer GDP base year failed"
        print(f"::warning::{what}: {type(e).__name__}: {e}")
        raise


if __name__ == "__main__":
    main(sys.argv[1:])
