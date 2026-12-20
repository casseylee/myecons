"""Fetch every indicator whose source is WDI from the World Bank API, for Malaysia and the
comparator economies listed in data/indicators.json. Writes data/wdi_series.csv
(long format geo,indicator,freq,period,value). Failed indicators keep their old values."""
import json
import time
import urllib.request
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
URL = "https://api.worldbank.org/v2/country/{c}/indicator/{i}?format=json&per_page=20000&date=1950:2030"


def fetch(code, countries):
    url = URL.format(c=";".join(countries), i=code)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=90) as r:
                js = json.load(r)
            rows = js[1] or []
            return [(x["countryiso3code"], code, "A", x["date"], x["value"])
                    for x in rows if x["value"] is not None]
        except Exception as e:  # noqa: BLE001
            print(f"  attempt {attempt + 1} for {code} failed: {e}")
            time.sleep(5 * (attempt + 1))
    return None


def main():
    cfg = json.loads((DATA / "indicators.json").read_text())
    countries = cfg["comparators"]
    path = DATA / "wdi_series.csv"
    old = pd.read_csv(path, dtype={"period": str}) if path.exists() else pd.DataFrame(
        columns=["geo", "indicator", "freq", "period", "value"])
    parts, failed = [], []
    for s in cfg["indicators"]:
        if s["source"] != "WDI":
            continue
        rows = fetch(s["id"], countries)
        if rows is None:
            failed.append(s["id"])
            parts.append(old[old["indicator"] == s["id"]])
            continue
        print(f"{s['id']}: {len(rows)} values")
        parts.append(pd.DataFrame(rows, columns=["geo", "indicator", "freq", "period", "value"]))
    out = pd.concat(parts, ignore_index=True)
    out.to_csv(path, index=False)
    print(f"Wrote {len(out)} rows; failed: {failed}")


if __name__ == "__main__":
    main()
