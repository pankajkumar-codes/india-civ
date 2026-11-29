"""Lok Sabha 2024 results per constituency, with each map hex assigned to a parliamentary constituency (PC).

Run:  python3 pipeline/build_lok_sabha.py [--refresh]

Inputs (cached in pipeline/cache/layers/ls2024/, recorded in data/provenance/layers.json)
  - eci_2024_candidates.csv: candidate-wise results of all 543 PCs (state, PC code, rank, candidate, party, EVM, postal,
    total votes, % of votes) as published on results.eci.gov.in on 4 June 2024, scraped by the arjunswaj/elections
    project (GitHub). Columns: row, PC code (S01 + PC no.), state, PC, rank, candidate, party, EVM, postal, total, %.
  - india_pc_2019_simplified.geojson: DataMeet PC boundaries (2008 delimitation, in force 2009-2024 except Assam and
    J&K), simplified by Arun Ganesh, CC0.

Method
  - Winner = most votes (NOTA excluded); vote share = winner's votes / all valid votes incl. NOTA; margin = winner -
    runner-up votes (also as % of votes). Surat (Gujarat) was won unopposed: no votes, flagged.
  - Each 2024 result is matched to a 2019-boundary polygon by name within its state (J&K and Ladakh pooled),
    falling back to PC number. Assam (2023 delimitation) and J&K (2022 delimitation) changed boundaries and names;
    only polygons whose name matches a 2024 PC are used there (approximate: old boundary, new result), the rest of
    those hexes are left without a constituency.
  - Hex assignment: a hex takes the PC whose polygon contains its centre; India hexes left over (coast, polygon
    gaps) take the nearest PC polygon of the same state; a PC with no hex takes the nearest hex whose owner keeps
    at least one.

Output: data/elections.json (see src/core/types.ts ElectionsFile)
"""
import csv, difflib, json, os, sys
from collections import Counter, defaultdict

import numpy as np
import shapely
from shapely.geometry import shape

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import layer_fetch as F  # noqa: E402
from layer_common import state_id, norm, world_grid, rle, write_json, upsert_source, log  # noqa: E402
from geo import project  # noqa: E402

RAW = "https://raw." + "githubusercontent.com/"
CSV_URL = RAW + "arjunswaj/elections/main/election_results.csv"
PC_URL = RAW + "datameet/maps/master/parliamentary-constituencies/india_pc_2019_simplified.geojson"
DELIM_CHANGED = {"AS", "JK"}  # boundaries redrawn before 2024

# Short names for parties that won at least one seat (labels only; full names come from the results file)
ABBR = {
    "Bharatiya Janata Party": "BJP", "Indian National Congress": "INC", "Samajwadi Party": "SP",
    "All India Trinamool Congress": "AITC", "Dravida Munnetra Kazhagam": "DMK", "Telugu Desam": "TDP",
    "Janata Dal  (United)": "JD(U)", "Janata Dal (United)": "JD(U)", "Shiv Sena (Uddhav Balasaheb Thackrey)": "SS(UBT)",
    "Nationalist Congress Party – Sharadchandra Pawar": "NCP(SP)", "Shiv Sena": "SHS", "Lok Janshakti Party(Ram Vilas)": "LJP(RV)",
    "Yuvajana Sramika Rythu Congress Party": "YSRCP", "Rashtriya Janata Dal": "RJD", "Communist Party of India  (Marxist)": "CPI(M)",
    "Communist Party of India (Marxist)": "CPI(M)", "Indian Union Muslim League": "IUML", "Aam Aadmi Party": "AAP",
    "Jharkhand Mukti Morcha": "JMM", "Janasena Party": "JSP", "Communist Party of India  (Marxist-Leninist)  (Liberation)": "CPI(ML)L",
    "Janata Dal  (Secular)": "JD(S)", "Viduthalai Chiruthaigal Katchi": "VCK", "Communist Party of India": "CPI",
    "Rashtriya Lok Dal": "RLD", "Jammu & Kashmir National Conference": "JKNC", "United People’s Party, Liberal": "UPPL",
    "Asom Gana Parishad": "AGP", "Hindustani Awam Morcha (Secular)": "HAM(S)", "Kerala Congress": "KEC",
    "Revolutionary Socialist Party": "RSP", "Nationalist Congress Party": "NCP", "Voice of the People Party": "VOTPP",
    "Zoram People’s Movement": "ZPM", "Shiromani Akali Dal": "SAD", "Rashtriya Loktantrik Party": "RLTP",
    "Bharat Adivasi Party": "BAP", "Sikkim Krantikari Morcha": "SKM", "Marumalarchi Dravida Munnetra Kazhagam": "MDMK",
    "Aazad Samaj Party (Kanshi Ram)": "ASP(KR)", "Apna Dal (Soneylal)": "AD(S)", "AJSU Party": "AJSU",
    "All India Majlis-E-Ittehadul Muslimeen": "AIMIM", "Independent": "IND",
}
# Neutral categorical colours, assigned by seat count; the two largest parties get their customary colours.
CUSTOM = {"BJP": "#f2862e", "INC": "#2f8fce"}
PALETTE = ["#2e9e6a", "#c94f7c", "#d6b52c", "#8e5cc2", "#d4553b", "#3fb6b2", "#9a6b3c", "#6f8f2e", "#e08bb0", "#4b6cc2",
           "#b0b33a", "#7f7f7f"]
OTHER_COLOR = "#a89f91"


def vint(x):
    x = (x or "").strip()
    return int(x) if x.isdigit() else 0


def load_results():
    path = F.get(CSV_URL, "ls2024/eci_2024_candidates.csv", "ECI General Election 2024 results (results.eci.gov.in), candidate-wise, scraped by arjunswaj/elections", "lok_sabha")
    by_pc = defaultdict(list)
    with open(path, encoding="utf-8") as f:
        for r in csv.reader(f):
            if len(r) < 11:
                continue
            by_pc[r[1]].append(r)
    pcs = []
    for code, rows in by_pc.items():
        st = state_id(rows[0][2])
        assert st, rows[0][2]
        cands = [(vint(r[9]), r[5].strip(), r[6].strip()) for r in rows if r[6].strip() != "None of the Above"]
        nota = sum(vint(r[9]) for r in rows if r[6].strip() == "None of the Above")
        cands.sort(key=lambda x: -x[0])
        total = sum(c[0] for c in cands) + nota
        w = cands[0]
        ru = cands[1] if len(cands) > 1 else None
        unopposed = len(cands) == 1 or total == 0
        name = rows[0][3].strip()
        pcs.append({"code": code, "state": "LA" if norm(name) == "ladakh" else st, "no": int(code[3:]), "name": name.title(),
                    "winner": w[1].replace("( Uncontested )", "").strip().title(), "party": w[2],
                    "votes": w[0], "total": total, "share": round(100 * w[0] / total, 1) if total else None,
                    "margin": (w[0] - ru[0]) if ru and not unopposed else None,
                    "marginPct": round(100 * (w[0] - ru[0]) / total, 1) if ru and total else None,
                    "runner": ru[2] if ru and not unopposed else None, "unopposed": unopposed})
    assert len(pcs) == 543, len(pcs)
    return sorted(pcs, key=lambda p: (p["state"], p["no"]))


def polyonly(g):
    """polygonal part of a (possibly invalid or mixed) geometry"""
    parts = [x for x in getattr(g, "geoms", [g]) if x.geom_type in ("Polygon", "MultiPolygon")]
    g = shapely.union_all([shapely.make_valid(x) for x in parts]) if parts else g
    if g.geom_type == "GeometryCollection":
        g = shapely.union_all([x for x in g.geoms if x.geom_type in ("Polygon", "MultiPolygon")])
    return g


def load_polygons():
    path = F.get(PC_URL, "ls2024/india_pc_2019_simplified.geojson", "DataMeet maps: parliamentary constituency boundaries 2019, simplified (Arun Ganesh, CC0)", "lok_sabha")
    with open(path) as f:
        feats = json.load(f)["features"]
    out = []
    for ft in feats:
        p = ft["properties"]
        st = state_id(p["st_name"])
        if norm(p["pc_name"]) == "ladakh":
            st = "LA"
        out.append({"state": st, "no": p["pc_no"], "name": p["pc_name"], "geom": polyonly(shape(ft["geometry"]))})
    return out


def sim(a, b):
    a, b = norm(a), norm(b)
    if a == b:
        return 1.5
    if a.startswith(b) or b.startswith(a):
        return 0.92
    return difflib.SequenceMatcher(None, a, b).ratio()


def match(pcs, polys):
    pool = lambda s: "JK" if s in ("JK", "LA") else s  # noqa: E731
    res_by = defaultdict(list)
    for i, p in enumerate(pcs):
        res_by[pool(p["state"])].append(i)
    poly_res = {}
    for st in sorted({pool(q["state"]) for q in polys}):
        qs = [j for j, q in enumerate(polys) if pool(q["state"]) == st]
        cand = []
        for j in qs:
            for i in res_by.get(st, []):
                s = sim(polys[j]["name"], pcs[i]["name"])
                if st not in DELIM_CHANGED and polys[j]["no"] == pcs[i]["no"] and polys[j]["state"] == pcs[i]["state"]:
                    s = max(s, 0.55) + 0.1
                cand.append((s, j, i))
        used_j, used_i = set(), set()
        for s, j, i in sorted(cand, reverse=True):
            if j in used_j or i in used_i or s < (0.78 if st in DELIM_CHANGED else 0.6):
                continue
            poly_res[j] = i; used_j.add(j); used_i.add(i)
    return poly_res


def main():
    pcs = load_results()
    polys = load_polygons()
    pr = match(pcs, polys)
    unmatched_poly = [f"{q['state']}:{q['name']}" for j, q in enumerate(polys) if j not in pr]
    matched_res = set(pr.values())
    no_poly = [f"{pcs[i]['state']}:{pcs[i]['name']}" for i in range(len(pcs)) if i not in matched_res]
    renamed = [f"{polys[j]['name']}->{pcs[i]['name']}" for j, i in pr.items() if norm(polys[j]["name"]) != norm(pcs[i]["name"])]
    log(f"polygons matched to 2024 results: {len(pr)}/{len(polys)}; renamed pairs: {renamed}")
    log(f"polygons without a 2024 result (boundary changed): {unmatched_poly}")
    log(f"2024 PCs without a polygon: {no_poly}")

    G = world_grid()
    sids = G["states"]
    india = np.nonzero(G["state"] > 0)[0]
    cell_state = np.array([sids[s - 1] if s else "" for s in G["state"]], dtype=object)
    pool = lambda s: "JK" if s in ("JK", "LA") else s  # noqa: E731
    pc = np.zeros(G["n"], np.uint16)  # 1-based index into pcs
    lon, lat = G["lon"], G["lat"]
    for j, i in pr.items():
        g = polys[j]["geom"]
        x0, y0, x1, y1 = g.bounds
        sel = india[(lon[india] >= x0) & (lon[india] <= x1) & (lat[india] >= y0) & (lat[india] <= y1)]
        sel = sel[pc[sel] == 0]
        if sel.size == 0:
            continue
        inside = shapely.contains_xy(g, lon[sel], lat[sel])
        pc[sel[inside]] = i + 1
    log(f"hexes inside a matched PC polygon: {(pc[india] > 0).sum()} of {india.size}")
    # leftovers: nearest matched polygon of the same state (within ~25 km); unmatched-polygon areas stay 0
    all_geoms = [polys[j]["geom"] for j in range(len(polys))]
    by_state = defaultdict(list)
    for j in range(len(polys)):
        by_state[pool(polys[j]["state"])].append(j)
    todo = india[pc[india] == 0]
    for st in sorted({pool(cell_state[c]) for c in todo}):
        cells = np.array([c for c in todo if pool(cell_state[c]) == st])
        js = by_state.get(st, [])
        if not js or cells.size == 0:
            continue
        pts = shapely.points(lon[cells], lat[cells])
        d = np.stack([shapely.distance(all_geoms[j], pts) for j in js])
        best, bd = d.argmin(0), d.min(0)
        for c, b, dd in zip(cells, best, bd):
            j = js[b]
            if j in pr and dd < 0.25:
                pc[c] = pr[j] + 1
    # PCs with no hex: borrow the nearest hex whose owner keeps >= 1
    counts = Counter(pc[pc > 0].tolist())
    protected, point_only = set(), []
    for j, i in sorted(pr.items(), key=lambda t: polys[t[0]]["geom"].area):
        if counts[i + 1]:
            continue
        rp = polys[j]["geom"].representative_point()
        x, y = project(rp.x, rp.y)
        d2 = (G["cx"][india] - x) ** 2 + (G["cy"][india] - y) ** 2
        done = False
        for c in india[np.argsort(d2)][:12]:
            if (G["cx"][c] - x) ** 2 + (G["cy"][c] - y) ** 2 > (3.5 * G["meta"]["hexR"]) ** 2:
                break
            owner = int(pc[c])
            if c in protected or (owner and counts[owner] <= 1):
                continue
            if owner:
                counts[owner] -= 1
            pc[c] = i + 1; counts[i + 1] = 1; protected.add(int(c)); done = True
            break
        if not done:
            point_only.append(pcs[i]["name"])
    left = Counter(cell_state[c] for c in india if pc[c] == 0)
    log(f"PCs force-assigned a hex: {len(protected)}; PCs with no hex: {point_only}; India hexes without a PC: {dict(left)}")

    # parties: by seats won
    seats = Counter(p["party"] for p in pcs)
    plist = [name for name, _ in sorted(seats.items(), key=lambda t: (-t[1], t[0]))]
    runner_only = sorted({p["runner"] for p in pcs if p["runner"] and p["runner"] not in seats})
    parties, pi = [], {}
    k = 0
    for name in plist + runner_only:
        ab = ABBR.get(name, name)
        if name in seats:
            col = CUSTOM.get(ab) or (PALETTE[k] if k < len(PALETTE) else OTHER_COLOR)
            if ab not in CUSTOM:
                k += 1
        else:
            col = OTHER_COLOR
        pi[name] = len(parties)
        parties.append([ab, name, col, seats.get(name, 0)])
    out_pcs = []
    for p in pcs:
        out_pcs.append([p["state"], p["no"], p["name"], p["winner"], pi[p["party"]], p["share"], p["margin"], p["marginPct"],
                        pi[p["runner"]] if p["runner"] else None, p["total"], 1 if p["unopposed"] else 0])
    approx_pcs = sorted({i for j, i in pr.items() if pool(polys[j]["state"]) in DELIM_CHANGED})
    out = {
        "_doc": "Lok Sabha 2024 (ECI results, declared 4 Jun 2024). pcs[i] = [state, pcNo, name, winner, partyIdx, winnerVoteSharePct, marginVotes, marginPct, runnerUpPartyIdx, totalVotes, unopposed]; parties[k] = [short, name, colour, seatsWon]; cells = run-length pairs [pcIndex+1 (0 = none), count] over the India hexes of world.json in cell order; approx = pc indexes drawn with pre-delimitation (2019) boundaries.",
        "parties": parties, "pcs": out_pcs, "cells": rle(pc[india]), "approx": approx_pcs,
        "noPolygon": sorted(i for i in range(len(pcs)) if i not in matched_res),
    }
    write_json("elections.json", out)
    upsert_source([
        {"dataset": "Lok Sabha 2024 results (elections.json)", "source": "Election Commission of India, General Election 2024 results (results.eci.gov.in), candidate-wise votes as scraped by the arjunswaj/elections project on GitHub",
         "vintage": "Declared 4 June 2024 (18th Lok Sabha); 543 constituencies", "url": "https://github.com/arjunswaj/elections", "license": "ECI public results (Government of India); no licence stated for the scrape"},
        {"dataset": "Lok Sabha constituency boundaries (per-hex constituency)", "source": "DataMeet maps, parliamentary constituencies 2019 (2008 delimitation), simplified by Arun Ganesh; matched to 2024 results by name",
         "vintage": "Boundaries in force 2009-2024; Assam (2023) and J&K (2022) were redrawn, so hexes there use the old outlines where the name survives and are blank otherwise",
         "url": "https://github.com/datameet/maps/tree/master/parliamentary-constituencies", "license": "CC0 1.0 (simplified set); DataMeet: CC BY-SA 2.5 India"},
    ])
    tot = Counter()
    for p in pcs:
        tot[ABBR.get(p["party"], p["party"])] += 1
    log("seats:", dict(tot.most_common(12)))


if __name__ == "__main__":
    main()
