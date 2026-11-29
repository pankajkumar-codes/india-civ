"""Download helper for the data-layer builds (build_<layer>.py).

Every raw input is cached under pipeline/cache/layers/ and recorded in data/provenance/layers.json as
{source, url, retrieved (ISO date), sha256, bytes, usedBy: [...]}, keyed by the cache-relative path.
A cached file is reused (no network) unless --refresh is passed to the calling script.

CLI:  python3 pipeline/layer_fetch.py <url> <cache-relative-path> "<source>" <usedBy>
"""
import datetime, hashlib, json, os, sys, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, "cache", "layers")
PROV = os.path.join(ROOT, "data", "provenance", "layers.json")
UA = "india-civ-pipeline/1.0"
REFRESH = "--refresh" in sys.argv


def _load_prov():
    try:
        with open(PROV) as f:
            return json.load(f)
    except Exception:
        return {"_doc": "Raw inputs of the data layers (pipeline/build_*.py). Key = path under pipeline/cache/layers/.", "files": {}}


def record(rel, url, source, used_by, path=None):
    path = path or os.path.join(CACHE, rel)
    with open(path, "rb") as f:
        b = f.read()
    prov = _load_prov()
    files = prov.setdefault("files", {})
    old = files.get(rel, {})
    sha = hashlib.sha256(b).hexdigest()
    ub = sorted(set(old.get("usedBy", [])) | ({used_by} if isinstance(used_by, str) else set(used_by)))
    retrieved = old.get("retrieved") if old.get("sha256") == sha else datetime.date.today().isoformat()
    files[rel] = {"source": source, "url": url, "retrieved": retrieved or datetime.date.today().isoformat(),
                  "sha256": sha, "bytes": len(b), "usedBy": ub}
    prov["files"] = dict(sorted(files.items()))
    os.makedirs(os.path.dirname(PROV), exist_ok=True)
    with open(PROV, "w") as f:
        json.dump(prov, f, indent=1, ensure_ascii=False)
        f.write("\n")


def get(url, rel, source, used_by, refresh=None):
    """Download url to pipeline/cache/layers/<rel> (if missing) and record provenance. Returns the local path."""
    path = os.path.join(CACHE, rel)
    if refresh is None:
        refresh = REFRESH
    if refresh or not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        last = None
        for i in range(3):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=90) as r:
                    data = r.read()
                tmp = path + ".part"
                with open(tmp, "wb") as f:
                    f.write(data)
                os.replace(tmp, path)
                last = None
                break
            except Exception as e:  # noqa: BLE001
                last = e
                time.sleep(2 ** i)
        if last:
            raise RuntimeError(f"download failed: {url}: {last}")
        print(f"  fetched {rel} ({os.path.getsize(path):,} B)", file=sys.stderr)
    record(rel, url, source, used_by, path)
    return path


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if x != "--refresh"]
    print(get(a[0], a[1], a[2], a[3]))
