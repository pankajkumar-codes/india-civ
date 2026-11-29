"""data/layers.json: one file holding the static district/state data layers, one section per build script
(pm25, crops, motherTongue, groundwater, digital). Each build replaces only its own section."""
import json, os

P = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "layers.json")
ORDER = ["pm25", "crops", "motherTongue", "groundwater", "digital", "migration"]


def put_section(key, value):
    try:
        with open(P, encoding="utf-8") as f:
            cur = json.load(f)
    except Exception:
        cur = {}
    cur[key] = value
    cur["_doc"] = "Static data layers (pipeline/build_pm25.py, build_crops.py, build_mother_tongue.py, ...). d = per district id, s = per state id. Sources and vintages: data/sources.json; raw inputs: data/provenance/layers.json."
    out = {"_doc": cur.pop("_doc")}
    for k in ORDER + sorted(cur):
        if k in cur and k not in out:
            out[k] = cur[k]
    with open(P, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"layers.json[{key}] written; file {os.path.getsize(P):,} B")
