"""Digital inclusion by state: NFHS-5 internet use (women, men), women's own mobile phone and bank account.

Run:  python3 pipeline/build_digital.py [--refresh]

Input (pipeline/cache/layers/digital/, recorded in data/provenance/layers.json)
  NFHS-5-States.csv: NFHS-5 (2019-21) state fact sheets as CSV, compiled from rchiips.org PDFs by
  pratapvardhan/NFHS-5 on GitHub (CC BY 4.0). Indicators (fact-sheet numbering): 18 women who have ever used the
  internet, 19 men who have ever used the internet, 122 women having a bank or savings account they themselves use,
  123 women having a mobile phone they themselves use. Total (urban + rural) column.

Not included (unfetchable from the build environment, Nov 2026): TRAI state/circle internet subscribers per 100
(TRAI PDFs only), NFHS-6 (2023-24) fact sheets (released May 2026; no machine-readable copy reachable).
Output: "digital" section of data/layers.json: s[stateId] = [women internet %, men internet %, women bank %, women mobile %]
"""
import csv, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import layer_fetch as F  # noqa: E402
from layer_common import state_id, upsert_source, log  # noqa: E402
from layers_file import put_section  # noqa: E402

URL = "https://raw." + "githubusercontent.com/pratapvardhan/NFHS-5/master/NFHS-5-States.csv"
IND = {"18.": 0, "19.": 1, "122.": 2, "123.": 3}
CHECK = {"18.": "Women who have ever used the internet", "19.": "Men who have ever used the internet",
         "122.": "Women having a bank or savings account", "123.": "Women having a mobile phone"}


def main():
    p = F.get(URL, "digital/NFHS-5-States.csv", "NFHS-5 (2019-21) state fact sheets, CSV by pratapvardhan/NFHS-5 (CC BY 4.0)", "digital")
    s, india, miss = {}, None, set()
    with open(p, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            num = r["indicator"].split(" ", 1)[0]
            if num not in IND or CHECK[num] not in r["indicator"]:
                continue
            try:
                v = float(r["nfhs5_total"])
            except ValueError:
                continue
            if r["state"] == "India":
                india = india or [None] * 4
                india[IND[num]] = v
                continue
            st = state_id(r["state"])
            if not st:
                miss.add(r["state"]); continue
            s.setdefault(st, [None] * 4)[IND[num]] = v
    log(f"digital: {len(s)} states/UTs; unmatched {sorted(miss)}; India {india}")
    put_section("digital", {"vintage": "NFHS-5 (2019-21)", "fields": ["womenInternet", "menInternet", "womenBank", "womenMobile"], "s": dict(sorted(s.items())), "india": india})
    upsert_source([{"dataset": "Digital inclusion by state (layers.json digital)", "source": "MoHFW/IIPS National Family Health Survey NFHS-5 state fact sheets (rchiips.org), CSV compiled by pratapvardhan/NFHS-5",
                    "vintage": "NFHS-5, 2019-21 (this men-and-women comparison layer is not yet on NFHS-6; the advisor indicators for women's internet use and bank accounts use NFHS-6, 2023-24)",
                    "url": "https://github.com/pratapvardhan/NFHS-5", "license": "CC BY 4.0 (compilation); NFHS: Government of India"}])


if __name__ == "__main__":
    main()
