"""Election history (data/elhist.json): every Lok Sabha general election 1951-2024 and every state assembly
election from the first assemblies (1951-52) to the latest polls, from the Election Commission of India's
statistical reports.

Source: ECI statistical reports, restructured into CSV by github.com/sameerumralkar/india-lok-sabha-results
(MIT; pinned to one commit so the inputs never change under us). Checks done here, on our side:
  - Lok Sabha 2024 winners, seat by seat, against data/elections.json (a separate scrape of ECI's 2024 results site)
  - Lok Sabha 2024 winners: all 543 must be found in elections.json (by name, or by seat number with a similar
    spelling) and agree on the party
  - every Lok Sabha constituency with a valid-vote figure: candidate votes add up to it (with or without NOTA);
    the constituencies with no figure (26) are counted and reported, not checked
The run stops on any 2024 mismatch or missing seat, or on any constituency that does not reconcile.

Map use: Lok Sabha 2009, 2014 and 2019 were fought on the same 2008 delimitation as 2024, so those seats are drawn
on the 2024 constituency outlines (matched by name). Assam and Jammu & Kashmir were redrawn in 2022-23, so their
seats before 2024 are shown at state level. Older elections and all assembly elections are shown at state level,
on today's state shapes; states that existed then under another name or extent (Bombay, Hyderabad, PEPSU, Madras,
undivided Bihar...) are drawn over the states that now cover them.

Run: python3 pipeline/build_elhist.py   (downloads ~22 MB once into pipeline/cache/layers/elhist/)
"""
import difflib, csv, collections, io, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layer_common import load_json, write_json, log, state_id, upsert_source  # noqa: E402
from layer_fetch import get  # noqa: E402

REPO = "sameerumralkar/india-lok-sabha-results"
COMMIT = "b757b70c199fcdc8b79aef36585600688421dd1d"
SRC = "Election Commission of India statistical reports, restructured by github.com/" + REPO + " (MIT)"
FILES = ["candidates.csv", "constituencies.csv", "election_summary.csv", "parties.csv",
         "ae_party_trends.csv", "ae_summary.csv", "ae_load_report.csv"]
USED_BY = "data/elhist.json"


def fetch(name):
    url = f"https://raw.githubusercontent.com/{REPO}/{COMMIT}/data/{name}"
    return get(url, f"elhist/{name}", SRC, USED_BY)


def rows(name):
    with open(fetch(name), encoding="utf-8", newline="") as f:
        yield from csv.DictReader(f)


won = lambda r: r.get("won") in ("1", "True", "true")
f2 = lambda v: round(float(v), 2) if v not in ("", None) else None

# ---- historical units -> today's states: [state, first election year, last election year] (inclusive) ----
# The first listed state is the unit's main successor. Year limits stop a parent state's later elections from
# covering a state carved out of it (e.g. Bihar 2010 must not colour Jharkhand).
UNITS = {
    "Ajmer": [["RJ", 1951, 1951]], "Bhopal": [["MP", 1951, 1951]], "Bilaspur": [["HP", 1951, 1951]],
    "Bombay": [["MH", 1951, 1957], ["GJ", 1951, 1957]], "Coorg": [["KA", 1951, 1951]],
    "Hyderabad": [["TG", 1951, 1951]], "Kutch": [["GJ", 1951, 1951]], "Madhya Bharat": [["MP", 1951, 1951]],
    "Madras": [["TN", 1951, 1951], ["AP", 1951, 1951]], "Mysore": [["KA", 1951, 1951]],
    "PEPSU": [["PB", 1951, 1954]], "Saurashtra": [["GJ", 1951, 1951]], "Travancore-Cochin": [["KL", 1951, 1954]],
    "Vindhya Pradesh": [["MP", 1951, 1951]],
    "Andhra Pradesh": [["AP", 1951, 9999], ["TG", 1951, 2014]],
    "Bihar": [["BR", 1951, 9999], ["JH", 1951, 2000]],
    "Madhya Pradesh": [["MP", 1951, 9999], ["CT", 1951, 2000]],
    "Uttar Pradesh": [["UP", 1951, 9999], ["UT", 1951, 2000]],
    "Punjab": [["PB", 1951, 9999], ["HR", 1951, 1965]],
    "Assam": [["AS", 1951, 9999], ["ML", 1951, 1971], ["MZ", 1951, 1971], ["NL", 1951, 1963]],
    "Jammu & Kashmir": [["JK", 1951, 9999], ["LA", 1951, 2019]],
    "Goa, Daman & Diu": [["GA", 1951, 1986], ["DH", 1951, 1986]],
    "Dadra & Nagar Haveli": [["DH", 1951, 2019]], "Daman & Diu": [["DH", 1951, 2019]],
    "Dadra & Nagar Haveli and Daman & Diu": [["DH", 2020, 9999]],
}


def unit_states(unit):
    if unit in UNITS:
        return UNITS[unit]
    sid = state_id(unit)
    if not sid:
        raise SystemExit(f"unknown state/unit: {unit!r}")
    return [[sid, 1951, 9999]]


# ---- parties: names from ECI's party lists, colours: today's map colours where the party is in 2024, else by family ----
el = load_json("elections.json")
ALIAS_2024 = {"United People’s Party Liberal": "UPPL", "CPI(ML)L": "CPI(ML)(L)", "CPI(M)": "CPM", "SS(UBT)": "SHSUBT", "NCP(SP)": "NCPSP", "LJP(RV)": "LJPRV", "JKNC": "JKN", "HAM(S)": "HAMS",
              "ASP(KR)": "ASPKR", "AD(S)": "ADAL", "AJSU": "AJSUP", "BAP": "BHRTADVSIP"}
COL_2024 = {ALIAS_2024.get(p[0], p[0]): p[2] for p in el["parties"] if p[2] != "#a89f91"}
FAMILY_COL = {"Congress": "#2f8fce", "BJS / BJP": "#f2862e", "Left": "#c0392b", "Janata parivar": "#3f9e4d",
              "Independents": "#8c8c8c", "DMK": "#d6b52c", "AIADMK": "#4f9a5c", "TDP": "#e6c229", "SP": "#2e9e6a",
              "AITC": "#c94f7c", "BSP": "#3a5fcd", "PSP": "#d97b8c", "SWA": "#5d8aa8", "BJD": "#59a14f", "Shiv Sena": "#e08bb0",
              "SAD": "#1f3f8f", "NCP": "#21a6a0", "INC(I)": "#2f8fce", "SSP": "#e36f4f", "JKN": "#c63d3d", "AAP": "#3bb0d6",
              "IUML": "#2e8b57", "YSRCP": "#2b6cb0", "TRS / BRS": "#e377c2", "NCO": "#6fa8dc", "JMM": "#327a3a", "AGP": "#7fc97f",
              "PWP": "#b22222", "SDF": "#f0a500", "INC(U)": "#7fb3e0", "NPF": "#8c6d31", "MNF": "#1b9e77", "MAG": "#d95f02",
              "TVK": "#d4a017", "INLD": "#00796b", "KMPP": "#bc80bd", "KEC": "#66a61e"}
OVERRIDE = {"INC": "#2f8fce", "BJP": "#f2862e", "BJS": "#e3a35a", "CPM": "#c0392b", "CPI": "#e06666", "IND": "#8c8c8c",
            "JNP": "#3f9e4d", "JD": "#2f7d3a", "BLD": "#58a55c", "JD(U)": "#d4553b", "RJD": "#4c8c2b", "JD(S)": "#7aab3b",
            "LKD": "#5b9e5b", "BKD": "#6db36d", "SP": "#2e9e6a", "SHS": "#e08bb0", "SHSUBT": "#3fb6b2"}
_FALLBACK = ["#8e6c8a", "#6b8e23", "#b07aa1", "#9c755f", "#4e79a7", "#a0cbe8", "#86bcb6", "#d4a6c8", "#b6992d", "#79706e",
             "#8cd17d", "#f1ce63", "#499894", "#d37295", "#fabfd2", "#bab0ac"]

party_name, party_family = {}, {}
names_by_year = collections.defaultdict(dict)  # code -> {year: name}; ECI reuses some codes for different parties over time
for r in rows("parties.csv"):
    nm = " ".join((r["name"] or "").split())
    names_by_year[r["party"]].setdefault(int(r["year"]), nm if len(nm) > 3 else r["party"])  # 1962 has a placeholder "Abc"
    party_family.setdefault(r["party"], r["family"] or r["party"])
NAME_2024 = {ALIAS_2024.get(c, c): n for c, n, *_ in el["parties"]}
pn = lambda s: re.sub(r"[^a-z]", "", s.lower())


def same(a, b):
    m = difflib.SequenceMatcher(None, pn(a), pn(b))
    return m.ratio() >= 0.7 or m.find_longest_match(0, len(pn(a)), 0, len(pn(b))).size >= 10  # "Muslim League" / "Indian Union Muslim League"
# dominant name per code (2024 ECI name where the code is in elections.json, else the most-used spelling, latest on ties)
for c, ys in names_by_year.items():
    cnt = collections.Counter()
    for y, n in ys.items():
        cnt[n] += 1 + y / 10000
    party_name[c] = NAME_2024.get(c) or cnt.most_common(1)[0][0]


def ident(code, year):
    """Party key for a code in a given year: the code itself, or code~firstyear when ECI used it for another party."""
    ys = names_by_year.get(code)
    if not ys or code in ("INC", "IND", "CNSPJP"):  # one party whatever the spelling ("Congress", "Janata" short forms)
        return code
    y0 = min(ys, key=lambda y: (abs(y - int(year)), -y))
    if same(ys[y0], party_name[code]):
        return code
    first = min(y for y, n in ys.items() if same(n, ys[y0]))
    k = f"{code}~{first}"
    party_name.setdefault(k, ys[y0]); party_family.setdefault(k, k)
    return k
for r in rows("ae_party_trends.csv"):
    party_family.setdefault(r["party"], r["family"] or r["party"])


def colour(p):
    if p in OVERRIDE:
        return OVERRIDE[p]
    if p in COL_2024:
        return COL_2024[p]
    fam = party_family.get(p, p)
    if fam in FAMILY_COL:
        return FAMILY_COL[fam]
    return _FALLBACK[sum(map(ord, p)) % len(_FALLBACK)]


PIDX = {}
PARTIES = []


def pid(code, year):
    p = ident(code, year)
    if p not in PIDX:
        PIDX[p] = len(PARTIES)
        base = p.split("~")[0]
        PARTIES.append([base, party_name.get(p, p), colour(p) if p == base else _FALLBACK[sum(map(ord, p)) % len(_FALLBACK)],
                        party_family.get(p, p) if p == base else base])
    return PIDX[p]


# ---------------------------------------------------------------- Lok Sabha
log("Lok Sabha ...")
cons = {}
for r in rows("constituencies.csv"):
    cons[(r["year"], r["state"], r["pc_no"])] = r
cands = collections.defaultdict(list)
for r in rows("candidates.csv"):
    cands[(r["year"], r["state"], r["pc_no"])].append(r)

# reconciliation (our own check)
bad = novv = 0
for k, c in cons.items():
    cs = [x for x in cands[k] if x["party"] != "NOTA" and x["candidate"].upper() != "NOTA"]
    nota = sum(int(float(x["votes"] or 0)) for x in cands[k] if x not in cs)
    tot = sum(int(float(x["votes"] or 0)) for x in cs)
    vv = int(float(c["valid_votes"] or 0))
    if not vv:
        novv += 1
    elif tot != vv and tot + nota != vv:
        bad += 1
log(f"  {len(cons)} constituencies, {bad} do not reconcile, {novv} have no valid-vote figure to check against")
if bad:
    raise SystemExit("Lok Sabha reconciliation failed")

# seat-by-seat 2024 check against data/elections.json
norm = lambda s: re.sub(r"[^a-z]", "", s.lower().replace("&", "and"))
ours = {(p[0], norm(p[2])): el["parties"][p[4]][0] for p in el["pcs"]}
by_no_2024 = {(p[0], p[1]): p for p in el["pcs"]}


def same_seat_2024(st, no, name):
    """the elections.json seat with this number, if its name is a spelling of the same place (Joynagar / Jaynagar)"""
    p = by_no_2024.get((st, no))
    bare_ = lambda t: norm(re.sub(r"\((sc|st)\)", "", t, flags=re.I))
    return el["parties"][p[4]][0] if p and difflib.SequenceMatcher(None, bare_(name), bare_(p[2])).ratio() >= 0.6 else None



diff = miss24 = n24 = 0
for k, cs in cands.items():
    if k[0] != "2024":
        continue
    st = unit_states(k[1])[0][0]
    for x in cs:
        if won(x):
            n24 += 1
            o = ours.get((st, norm(x["pc_name"]))) or same_seat_2024(st, int(k[2]), x["pc_name"])
            if o is None:
                miss24 += 1; log("  2024 seat not in elections.json:", k, x["pc_name"])
            elif ALIAS_2024.get(o, o) != x["party"]:
                diff += 1; log("  2024 differs:", k, x["party"], o)
log(f"  2024 check: {n24} winners, {n24 - miss24} found in elections.json, {diff} differ")
if diff or miss24 or n24 != 543:
    raise SystemExit("2024 results disagree with elections.json")

summ = {r["year"]: r for r in rows("election_summary.csv")}
years = sorted(summ, key=int)
LS = []
by_unit_year = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0]))  # (year, unit) -> party -> [seats, votes]
valid_unit = collections.defaultdict(int)
for k, c in cons.items():
    valid_unit[(k[0], k[1])] += int(float(c["valid_votes"] or 0))
for k, cs in cands.items():
    for x in cs:
        if x["party"] == "NOTA":
            continue
        a = by_unit_year[(k[0], k[1])][x["party"]]
        a[0] += 1 if won(x) else 0
        a[1] += int(float(x["votes"] or 0))
for y in years:
    s = summ[y]
    nat = collections.defaultdict(lambda: [0, 0]); units = {}
    vt = sum(v for (yy, _), v in valid_unit.items() if yy == y)
    for (yy, unit), ps in by_unit_year.items():
        if yy != y:
            continue
        uv = valid_unit[(yy, unit)] or 1
        lst = sorted(((p, a[0], a[1]) for p, a in ps.items() if a[0] > 0 or a[1] / uv >= 0.05), key=lambda t: (-t[1], -t[2]))
        units[unit] = [[pid(p, y), sw, round(100 * v / uv, 1)] for p, sw, v in lst]
        for p, a in ps.items():
            nat[p][0] += a[0]; nat[p][1] += a[1]
    natl = sorted(((p, a[0], a[1]) for p, a in nat.items()), key=lambda t: (-t[1], -t[2]))
    natl = [[pid(p, y), sw, round(100 * v / (vt or 1), 2)] for p, sw, v in natl if sw > 0]
    LS.append({"y": int(y), "n": int(s["lok_sabha"]), "seats": int(s["seats"]), "turnout": f2(s["turnout"]), "nat": natl, "u": units})

# 2009-2019 seats on the 2024 outlines
REDRAWN = {"AS", "JK", "LA"}
pc_key = {}
for i, p in enumerate(el["pcs"]):
    pc_key.setdefault((p[0], norm(p[2])), i)
pc_no_key = {(p[0], int(p[1])): i for i, p in enumerate(el["pcs"])}
bare = lambda s: norm(re.sub(r"\((sc|st)\)", "", s, flags=re.I))
PCY = {}
for y in ("2009", "2014", "2019"):
    arr = [None] * len(el["pcs"]); hit = miss = 0
    for k, cs in cands.items():
        if k[0] != y:
            continue
        sts = [s for s, a, b in unit_states(k[1]) if a <= int(y) <= b]
        if any(s in REDRAWN for s in sts):
            continue
        ws = sorted(cs, key=lambda x: -int(float(x["votes"] or 0)))
        w = next((x for x in ws if won(x)), None)
        if not w:
            continue
        i = next((pc_key[(s, norm(w["pc_name"]))] for s in sts if (s, norm(w["pc_name"])) in pc_key), None)
        if i is None:
            # same 2008 delimitation 2009-2024: fall back to the seat number, if the names still look alike
            j = next((pc_no_key[(s, int(k[2]))] for s in sts if (s, int(k[2])) in pc_no_key), None)
            if j is not None and difflib.SequenceMatcher(None, bare(w["pc_name"]), bare(el["pcs"][j][2])).ratio() >= 0.6:
                i = j
        if i is None:
            # spelling variants (Kurnool / Kurnoolu, Tirupati / Thirupathi): closest name in the same state
            sc = sorted(((difflib.SequenceMatcher(None, bare(w["pc_name"]), bare(p[2])).ratio(), n) for n, p in enumerate(el["pcs"]) if p[0] in sts), reverse=True)
            if sc and sc[0][0] >= 0.75 and (len(sc) == 1 or sc[1][0] < sc[0][0] - 0.1):
                i = sc[0][1]
        if i is not None and arr[i] is not None:
            raise SystemExit(f"{y}: two seats matched outline {el['pcs'][i][2]}")
        if i is None:
            miss += 1; log(f"  {y}: no 2024 outline named {w['pc_name']!r} in {k[1]}"); continue
        hit += 1
        ru = next((x for x in ws if x is not w and x["party"] != "NOTA"), None)
        vv = int(float(cons[k]["valid_votes"] or 0)) or 1
        mg = round(100 * (int(float(w["votes"] or 0)) - int(float(ru["votes"] or 0))) / vv, 1) if ru else None
        arr[i] = [pid(w["party"], y), w["candidate"].title() if w["candidate"].isupper() else w["candidate"], f2(w["vote_share"]), mg]
    PCY[y] = arr
    log(f"  {y}: {hit} seats drawn on 2024 outlines, {miss} unmatched (Assam, J&K and Ladakh shown at state level)")

# ---------------------------------------------------------------- state assemblies
log("State assemblies ...")
status = {(r["state"], r["year"]): r for r in rows("ae_load_report.csv")}
asum = {(r["state"], r["year"]): r for r in rows("ae_summary.csv")}
aep = collections.defaultdict(list)
for r in rows("ae_party_trends.csv"):
    aep[(r["state"], r["year"])].append(r)
# a few assembly reports spell a party's code differently from ECI's party list: same party, so one code
# (CON = Kerala 1965 Congress; NC = J&K 1962 National Conference, JKN from 1967 per lineage_eci_codes.csv;
#  KC = Kerala Congress 1965, KEC in later reports)
AE_ALIAS = {"CON": "INC", "NC": "JKN", "KC": "KEC"}
AE = collections.defaultdict(list)
for (unit, y), s in sorted(asum.items(), key=lambda t: (t[0][0], int(t[0][1]))):
    unit_states(unit)
    ps = sorted(aep[(unit, y)], key=lambda r: (-int(r["won"]), -float(r["vote_share"] or 0)))
    ps = [[pid(AE_ALIAS.get(r["party"], r["party"]), y), int(r["won"]), f2(r["vote_share"])] for r in ps if int(r["won"]) > 0 or float(r["vote_share"] or 0) >= 5][:10]
    st = status.get((unit, y), {})
    flag = "" if st.get("status", "OK") == "OK" else f"{st.get('missing_acs') or 0} seat(s) missing from ECI's report"
    to = f2(s["turnout"])
    if to is not None and to > 100:
        flag = (flag + "; " if flag else "") + "turnout not shown: ECI's report counts more voters than electors"; to = None
    AE[unit].append([int(y), int(s["seats"]), to, ps, flag])
NO_DATA = sorted(f"{s} {y}" for (s, y), r in status.items() if r["status"] == "NO DATA")
for (unit, y), r in status.items():
    if r["status"] == "NO DATA" and not any(e[0] == int(y) for e in AE[unit]):
        unit_states(unit)
        AE[unit].append([int(y), None, None, [], "no results: ECI's report for this election is a scanned document"])
        AE[unit].sort(key=lambda e: e[0])
log(f"  {sum(len(v) for v in AE.values())} assembly elections in {len(AE)} states and former states; no data (scanned PDFs): {', '.join(NO_DATA)}")

out = {
    "_doc": ("Election history. parties[i] = [code, name, colour, family]. ls[] = one per Lok Sabha election: y, n (Lok Sabha number), "
             "seats, turnout %, nat = [[party, seats, vote %]] all-India, u = {state as it was then: [[party, seats, vote %]]}. "
             "pcs[year] = per 2024 constituency outline (index into elections.json pcs): [party, winner, vote %, margin pts] or null. "
             "ae = {state as it was then: [[year, seats, turnout %, [[party, seats, vote %]], note]]}. units = {state as it was then: "
             "[[today's state, first year, last year]]}: which of today's states each historical unit is drawn on. Vote % = party votes over the valid votes in ECI's constituency table."),
    "source": SRC, "commit": COMMIT, "url": f"https://github.com/{REPO}/tree/{COMMIT}",
    "noData": NO_DATA,
    "parties": PARTIES, "units": {u: unit_states(u) for u in sorted(set(list(AE) + [u for e in LS for u in e["u"]]))},
    "ls": LS, "pcs": PCY, "ae": dict(sorted(AE.items())),
}
write_json("elhist.json", out)
upsert_source([{"dataset": "Election history: Lok Sabha 1951-2024 and state assemblies (elhist.json)",
                "source": "Election Commission of India statistical reports (eci.gov.in), constituency-wise results compiled as CSV by " + REPO + " (GitHub, MIT); checked here: candidate votes add up to valid votes in every Lok Sabha constituency that has a valid-vote figure (" + str(len(cons) - novv) + " of " + str(len(cons)) + "), and all 543 2024 winners match elections.json",
                "vintage": f"{len(LS)} Lok Sabha elections {LS[0]['y']}-{LS[-1]['y']}; {sum(len(v) for v in AE.values())} assembly elections {min(e[0] for v in AE.values() for e in v)}-{max(e[0] for v in AE.values() for e in v)}; no results where ECI's report is a scanned document ({', '.join(NO_DATA)})",
                "url": f"https://github.com/{REPO}/tree/{COMMIT}", "license": "ECI public results (Government of India); compilation MIT"}])
