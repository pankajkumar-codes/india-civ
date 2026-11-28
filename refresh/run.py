"""Owner-only data refresh with last-known-good fallback.

For each enabled feed in refresh/registry.json:
  fetch -> validate (schema, plausible ranges, no regressions vs previous) -> write target.
On any failure the previous file is kept untouched. Every run records per-feed status in
data/refresh-status.json (lastChecked, lastUpdated, status, message) which the app shows.
Exit code is 0 even when a source fails, so status still gets committed.
"""
import importlib, json, os, sys, datetime, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "refresh"))
STATUS = ROOT / "data" / "refresh-status.json"

def now():
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()

def load(p, default):
    try:
        return json.loads(p.read_text())
    except Exception:
        return default

def main(only=None):
    reg = load(ROOT / "refresh" / "registry.json", {"feeds": []})
    status = load(STATUS, {})
    changed = []
    for feed in reg["feeds"]:
        fid = feed["id"]
        if only and fid not in only:
            continue
        st = status.get(fid, {})
        st.update({"dataset": feed["dataset"], "lastChecked": now()})
        if not feed.get("enabled"):
            st.update({"status": "disabled", "message": feed.get("_note", "disabled")})
            status[fid] = st
            continue
        target = ROOT / feed["target"]
        old = load(target, None)
        old_data = old.get("data") if isinstance(old, dict) else None
        try:
            mod = importlib.import_module(f"fetchers.{feed['fetcher']}")
            new = mod.fetch(feed.get("params", {}))
            errs = mod.validate(new, old_data)
            if errs:
                raise ValueError("; ".join(errs))
            if new != old_data:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(json.dumps({"feed": fid, "fetchedAt": now(), "data": new}, indent=1, ensure_ascii=False))
                st["lastUpdated"] = now()
                changed.append(fid)
                st.update({"status": "updated", "message": f"{len(new)} items"})
            else:
                st.update({"status": "unchanged", "message": "source has no new data"})
        except Exception as e:
            st.update({"status": "failed", "message": f"{type(e).__name__}: {e}"[:300] + " (kept last good data)"})
        status[fid] = st
        print(f"[{st['status']:>9}] {fid}: {st['message']}")
    STATUS.write_text(json.dumps(status, indent=1, ensure_ascii=False))
    print("changed:", changed or "none")

if __name__ == "__main__":
    main(set(sys.argv[1:]) or None)
