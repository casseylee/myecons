"""Copy the Malaysian (and ASEAN-peer) results of the SEASC observatory into data/seasc/.

SEASC (seasc.org, repo casseylee/scsea-dashboard) runs the structural-break tests, turning
points, growth accounting, potential-growth scenarios and demand contributions for the 11
Southeast Asian economies. Rather than run a second copy of that code, MyEcons takes its
published outputs once a week and keeps Malaysia plus the peers it compares against.

Source: raw files on GitHub, or a local checkout if SEASC_SRC is set (for testing).
A file that fails to download keeps its previous copy.
"""
import csv
import io
import json
import os
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "seasc"
RAW = "https://raw.githubusercontent.com/casseylee/scsea-dashboard/main/data/{f}"
KEEP = ["MYS", "THA", "IDN", "PHL", "VNM", "SGP"]
# SEASC's own economies; only these are dropped when not in KEEP. Partner codes (CHN, USA, ...) stay.
SEA = {"BRN", "KHM", "IDN", "LAO", "MYS", "MMR", "PHL", "SGP", "THA", "TLS", "VNM"}
DROP = SEA - set(KEEP)

LIST = "https://api.github.com/repos/casseylee/scsea-dashboard/contents/data"
# Files whose content is not country-specific are copied whole.
WHOLE = {"indicators.json"}


def list_files():
    """Every CSV and JSON file in SEASC's data folder, so new SEASC datasets arrive by themselves."""
    src = os.environ.get("SEASC_SRC")
    if src:
        names = [p.name for p in (Path(src) / "data").iterdir()]
    else:
        req = urllib.request.Request(LIST, headers={"User-Agent": "myecons-sync", "Accept": "application/vnd.github+json"})
        with urllib.request.urlopen(req, timeout=60) as r:
            names = [x["name"] for x in json.load(r) if x["type"] == "file"]
    return sorted(n for n in names if n.endswith((".csv", ".json")) and n != "meta.json")


def read(f):
    src = os.environ.get("SEASC_SRC")
    if src:
        return (Path(src) / "data" / f).read_bytes()
    req = urllib.request.Request(RAW.format(f=f), headers={"User-Agent": "myecons-sync"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def filter_csv(raw):
    rows = list(csv.reader(io.StringIO(raw.decode("utf-8"))))
    head, body = rows[0], rows[1:]
    if "country" not in head:
        return rows
    i = head.index("country")
    return [head] + [r for r in body if r and r[i] not in DROP]


def keep_countries(obj):
    """Recursively drop dict entries keyed by other countries and list items for them."""
    if isinstance(obj, dict):
        if isinstance(obj.get("country"), str) and obj["country"] in DROP:
            return None
        out = {}
        for k, v in obj.items():
            if k in DROP:
                continue
            v2 = keep_countries(v)
            if v2 is not None or v is None:
                out[k] = v2
        return out
    if isinstance(obj, list):
        return [y for y in (keep_countries(x) for x in obj) if y is not None]
    return obj


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    done, failed = [], []
    files = list_files()
    for f in [x for x in files if x.endswith(".csv")]:
        try:
            rows = filter_csv(read(f))
            with open(OUT / f, "w", newline="") as fh:
                csv.writer(fh).writerows(rows)
            done.append(f"{f} ({len(rows) - 1} rows)")
        except Exception as e:  # noqa: BLE001
            failed.append(f"{f}: {e}")
    for f in [x for x in files if x.endswith(".json")]:
        try:
            d = json.loads(read(f))
            if f not in WHOLE:
                d = keep_countries(d)
            (OUT / f).write_text(json.dumps(d, separators=(",", ":"), allow_nan=False))
            done.append(f)
        except Exception as e:  # noqa: BLE001
            failed.append(f"{f}: {e}")
    try:
        (OUT / "seasc_meta.json").write_bytes(read("meta.json"))
    except Exception as e:  # noqa: BLE001
        failed.append(f"meta.json: {e}")
    meta = {"synced": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "source": "seasc.org (casseylee/scsea-dashboard)",
            "economies": KEEP, "files": done, "failed": failed}
    (OUT / "meta.json").write_text(json.dumps(meta, indent=1))
    print("\n".join(done))
    if failed:
        print("FAILED:\n" + "\n".join(failed))


if __name__ == "__main__":
    main()
