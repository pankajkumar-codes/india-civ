"""data.gov.in OGD API. Needs DATA_GOV_IN_API_KEY (GitHub secret). Each resource: {"name": "<resource-id>"}."""
import os
from .common import get_json

BASE = "https://api.data.gov.in/resource/{rid}?api-key={key}&format=json&limit=1000"

def fetch(params):
    key = os.environ.get("DATA_GOV_IN_API_KEY")
    if not key:
        raise RuntimeError("DATA_GOV_IN_API_KEY not set")
    out = {}
    for name, rid in params.get("resources", {}).items():
        d = get_json(BASE.format(rid=rid, key=key))
        out[name] = {"records": d.get("records", []), "updated": d.get("updated_date"), "title": d.get("title")}
    return out

def validate(new, old):
    errs = [f"{n}: no records" for n, v in new.items() if not v["records"]]
    for n, v in new.items():
        if old and n in old and len(v["records"]) < 0.8 * len(old[n]["records"]):
            errs.append(f"{n}: record count dropped {len(old[n]['records'])} -> {len(v['records'])}")
    return errs
