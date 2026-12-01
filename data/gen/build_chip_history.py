#!/usr/bin/env python3
"""First build of the files behind the top bar's click-for-history panels (#87). They load only when a panel opens.

  data/history/national.json   population, farm output, industry output since 1960   World Bank WDI API      refreshed monthly (feed worldbank-history)
  data/history/heritage.json   UNESCO World Heritage properties by year inscribed    UNESCO open data API    refreshed monthly (feed unesco-whs)
  data/history/institutes.json the IITs and IIMs, founding year and year joined      Wikipedia lists (one revision each), static

The two refreshed files are made here with the same code the monthly refresh runs (refresh/fetchers/worldbank_history.py,
refresh/fetchers/unesco_whs.py), from saved copies of the API responses. The cloud build machine cannot reach these hosts, so on
1 Dec 2026 the responses were downloaded with curl on a desktop PC and copied here byte for byte. Nothing was typed in.
Each response's URL, retrieval date, size and SHA-256 go to data/provenance/chip-history.json.

The IIT and IIM tables come from the English Wikipedia articles "Indian Institutes of Technology" and "Indian Institutes of
Management" (MediaWiki parse API, fixed revision ids below). The lists and years agree with the Ministry of Education's IIT
and IIM lists; the IIM list adds IIM Guwahati (IIM (Amendment) Act, 2025), so the IIM count for Assam becomes 1.

Run: python3 data/gen/build_chip_history.py <dir with the saved responses> [YYYY-MM-DD]
Then: python3 pipeline/provenance.py
"""
import datetime, hashlib, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "refresh"))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
from fetchers import worldbank_history as WB, unesco_whs as WH  # noqa: E402
from layer_common import upsert_source  # noqa: E402

WP = "https://en.wikipedia.org/w/api.php?action=parse&page={page}&prop=wikitext|revid&format=json&formatversion=2&redirects=1"
WP_FILES = {"iit": ("Indian_Institutes_of_Technology", "wp_Indian_Institutes_of_Technology.json", "IITs and their locations"),
            "iim": ("Indian_Institutes_of_Management", "wp_Indian_Institutes_of_Management.json", "{{sronly|List of institutes}}")}


def _clean(c):
    c = re.sub(r"\{\{efn\|.*?\}\}", "", c, flags=re.S)
    m = re.search(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", c)
    return (m.group(1) if m else c).strip()


def _rows(wikitext, start):
    i = wikitext.find(start)
    if i < 0:
        raise ValueError(f"table '{start}' not found")
    t = wikitext[i:wikitext.find("\n|}", i)]
    t = re.sub(r"<ref[^>]*/>", "", t)
    t = re.sub(r"<ref[^>]*>.*?</ref>", "", t, flags=re.S)
    out = []
    for r in t.split("\n|-")[1:]:
        cells = []
        for line in r.strip("\n").split("\n"):
            if not line.startswith("|") or line.startswith("|+"):
                if cells:
                    cells[-1] += " " + line
                continue
            cells += line[1:].split("||")
        out.append([c.strip() for c in cells])
    return out


def institutes(doc_iit, doc_iim):
    iit, iim = [], []
    for c in _rows(doc_iit["wikitext"], WP_FILES["iit"][2]):
        if len(c) >= 6 and c[0].isdigit():
            iit.append({"name": _clean(c[1]), "founded": int(c[3]), "joined": int(c[4]), "state": _clean(c[5] or c[6])})
    for c in _rows(doc_iim["wikitext"], WP_FILES["iim"][2]):
        if len(c) >= 6:
            ys = [int(y) for y in re.findall(r"\b(1[89]\d\d|20\d\d)\b", c[1])]
            iim.append({"name": _clean(c[2]), "founded": ys[0], "joined": ys[-1], "state": _clean(c[5])})
    for lst in (iit, iim):
        lst.sort(key=lambda r: (r["joined"], r["founded"], r["name"]))
    return {"source": "Wikipedia: Indian Institutes of Technology; Indian Institutes of Management (lists of institutes)",
            "revisions": {k: {"title": WP_FILES[k][0].replace("_", " "), "revid": d["revid"],
                              "url": f"https://en.wikipedia.org/w/index.php?title={WP_FILES[k][0]}&oldid={d['revid']}"}
                          for k, d in (("iit", doc_iit), ("iim", doc_iim))},
            "iit": iit, "iim": iim}


def main(src, retrieved):
    recs, raw_wb = [], {}

    def read(name, url, source, used):
        b = open(os.path.join(src, name), "rb").read()
        recs.append({"source": source, "url": url, "file": name, "retrieved": retrieved, "bytes": len(b),
                     "sha256": hashlib.sha256(b).hexdigest(), "usedBy": [used]})
        return json.loads(b)

    for k, (code, name, _) in WB.SERIES.items():
        raw_wb[k] = read(f"wb_{code}.json", WB.url(k), f"World Bank WDI API, {name} ({code})", "data/history/national.json")
    whs = read("whc_india.json", WH.url(), "UNESCO open data API, World Heritage List (whc001), India", "data/history/heritage.json")
    wp = {k: read(f, WP.format(page=p), f"Wikipedia (MediaWiki parse API): {p.replace('_', ' ')}", "data/history/institutes.json")["parse"]
          for k, (p, f, _) in WP_FILES.items()}

    nat, her, ins = WB.build(raw_wb), WH.build(whs), institutes(wp["iit"], wp["iim"])
    errs = WB.validate(nat, None) + WH.validate(her, None)
    if errs:
        sys.exit("; ".join(errs))
    at = retrieved + "T00:00:00+00:00"
    out = os.path.join(ROOT, "data", "history")
    os.makedirs(out, exist_ok=True)
    for name, feed, data in (("national", "worldbank-history", nat), ("heritage", "unesco-whs", her), ("institutes", None, ins)):
        with open(os.path.join(out, name + ".json"), "w", encoding="utf-8") as f:
            json.dump({**({"feed": feed} if feed else {}), "fetchedAt": at, "data": data}, f, indent=1, ensure_ascii=False)
            f.write("\n")
    with open(os.path.join(ROOT, "data", "provenance", "chip-history.json"), "w", encoding="utf-8") as f:
        json.dump({"_doc": "Raw responses behind data/history/*.json (data/gen/build_chip_history.py). national.json and heritage.json "
                           "are refreshed monthly from the same URLs (refresh/fetchers/worldbank_history.py, unesco_whs.py).", "entries": recs},
                  f, indent=1, ensure_ascii=False)
        f.write("\n")

    # indicators: India-wide heritage total (unique properties), and IIM Guwahati (Assam)
    p = os.path.join(ROOT, "data", "indicators.json")
    doc = json.load(open(p, encoding="utf-8"))
    ind = {i["id"]: i for i in doc["indicators"]}
    ind["unesco_whs_count"]["nationalTotal"] = her["total"]
    states = {r["state"] for r in ins["iim"]}
    if "Assam" in states and ind["iim_count"]["values"].get("AS") == 0:
        ind["iim_count"]["values"]["AS"] = 1
        ind["iim_count"]["description"] = ("Indian Institutes of Management located in the state (22 in total, incl. IIM Mumbai, ex-NITIE, "
                                          "from 2023, and IIM Guwahati, set up by the IIM (Amendment) Act 2025).")
        ind["iim_count"]["vintage"] = "2025"
    with open(p, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")

    upsert_source([WB.source_entry(nat), WH.source_entry(her), {
        "dataset": "IITs and IIMs by founding year (history/institutes.json)", "source": ins["source"],
        "vintage": f"{len(ins['iit'])} IITs and {len(ins['iim'])} IIMs, revisions {', '.join(str(v['revid']) for v in ins['revisions'].values())} (Dec 2026)",
        "url": ins["revisions"]["iit"]["url"], "license": "CC BY-SA 4.0"}])
    print(WB.summary(nat)); print(WH.summary(her)); print(f"{len(ins['iit'])} IITs, {len(ins['iim'])} IIMs")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else datetime.date.today().isoformat())
