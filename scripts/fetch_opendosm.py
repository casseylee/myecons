"""Fetch every indicator whose source is DOSM from the OpenDOSM / data.gov.my API
(catalogue rows with a "url" are handled by fetch_local.py instead).

Writes:
  data/dosm_series.csv   long format geo,indicator,freq,period,value
  data/geo.json          states and districts seen in the data
  data/dosm_schema.json  columns, row counts, date ranges and category values of every
                         dataset fetched, so the catalogue can be checked and extended

A dataset or indicator that fails is logged and skipped; the previous values for it are
kept, so one broken dataset never empties the site.
"""
import json
import sys
import time
import urllib.request
from pathlib import Path

import pandas as pd

from place_names import clean_districts, clean_geo

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
API = "https://api.data.gov.my/data-catalogue?id={id}"
# Datasets kept whole in data/dosm_raw/ for MyEcons analysis scripts (not shown directly as indicators).
RAW = ["hh_income", "hies_malaysia_percentile", "hies_state_percentile", "hies_state", "hh_income_parlimen", "hh_income_dun",
       "lfs_qtr_state", "lfs_qtr", "population_state"]
# Rows that are not states: "Supra" is DOSM's extra-regional category in state GDP
# (offshore activity not assigned to a state). Their data are kept but not listed as states.
NOT_STATES = {"Supra", "Malaysia"}


def get_dataset(ds_id):
    url = API.format(id=ds_id)
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "myecons-observatory"})
            with urllib.request.urlopen(req, timeout=120) as r:
                rows = json.load(r)
            if isinstance(rows, dict):
                raise ValueError(f"API returned an object, not rows: {str(rows)[:200]}")
            return pd.DataFrame(rows)
        except Exception as e:  # noqa: BLE001
            print(f"  attempt {attempt + 1} for {ds_id} failed: {e}")
            time.sleep(5 * (attempt + 1))
    return None


def period_of(dates, freq):
    d = pd.to_datetime(dates)
    if freq == "A":
        return d.dt.year.astype(str)
    if freq == "Q":
        return d.dt.year.astype(str) + "-Q" + d.dt.quarter.astype(str)
    return d.dt.strftime("%Y-%m")


def yoy(df, freq):
    lag = {"A": 1, "Q": 4, "M": 12}[freq]
    df = df.sort_values(["geo", "date"]).copy()
    df["value"] = df.groupby("geo")["value"].transform(lambda s: (s / s.shift(lag) - 1) * 100)
    return df.dropna(subset=["value"])


def schema_of(df):
    out = {"rows": int(len(df)), "columns": list(df.columns)}
    if "date" in df:
        out["date_min"], out["date_max"] = str(df["date"].min()), str(df["date"].max())
    cats = {}
    for c in df.columns:
        if c != "date" and not pd.api.types.is_numeric_dtype(df[c]):
            vals = sorted(map(str, df[c].dropna().unique()))
            cats[c] = vals[:60] + (["..."] if len(vals) > 60 else [])
    out["categories"] = cats
    return out


def main():
    cat = json.loads((DATA / "indicators.json").read_text())["indicators"]
    specs = [s for s in cat if s["source"] == "DOSM" and not s.get("url")]  # rows with a url: fetch_local.py
    old_path = DATA / "dosm_series.csv"
    old = pd.read_csv(old_path, dtype={"period": str}) if old_path.exists() else pd.DataFrame(
        columns=["geo", "indicator", "freq", "period", "value"])

    cache, schema, parts, failed = {}, {}, [], []
    states, districts = set(), {}
    for s in specs:
        ds = s["dataset"]
        if ds not in cache:
            print(f"Fetching {ds}")
            cache[ds] = get_dataset(ds)
            if cache[ds] is not None:
                schema[ds] = schema_of(cache[ds])
                print(f"  {len(cache[ds])} rows, columns {list(cache[ds].columns)}")
        df = cache[ds]
        try:
            if df is None:
                raise RuntimeError("dataset not fetched")
            d = df.copy()
            for k, v in (s.get("filter") or {}).items():
                if k not in d:
                    raise KeyError(f"filter column '{k}' not in {ds}")
                allowed = [str(x) for x in v] if isinstance(v, list) else [str(v)]  # a list = any of these
                d = d[d[k].astype(str).isin(allowed)]
            if s["value"] not in d:
                raise KeyError(f"value column '{s['value']}' not in {ds}")
            geo_col = s.get("geo_col")
            if geo_col == "district":
                d = clean_districts(d)
                d["geo"] = d["state"].astype(str) + "|" + d["district"].astype(str)
                for st, di in zip(d["state"], d["district"]):
                    districts.setdefault(str(st), set()).add(str(di))
                    states.add(str(st))
            elif geo_col == "state":
                d["geo"] = d["state"].astype(str)
                states.update(map(str, d["state"].unique()))
            else:
                d["geo"] = "MYS"
            d = d[["geo", "date", s["value"]]].rename(columns={s["value"]: "value"})
            d["value"] = pd.to_numeric(d["value"], errors="coerce") * s.get("scale", 1)
            d["date"] = pd.to_datetime(d["date"])
            d = d.dropna(subset=["value"])
            if s.get("transform") == "yoy":
                d = yoy(d, s["freq"])
            if d.empty:
                raise RuntimeError("no rows after filtering")
            d["period"] = period_of(d["date"], s["freq"])
            d["indicator"], d["freq"] = s["id"], s["freq"]
            d["value"] = d["value"].round(4)
            parts.append(d[["geo", "indicator", "freq", "period", "value"]])
            print(f"  {s['id']}: {len(d)} values")
        except Exception as e:  # noqa: BLE001
            print(f"  ! {s['id']} skipped: {e}")
            failed.append(s["id"])
            parts.append(old[old["indicator"] == s["id"]].assign(geo=lambda x: x["geo"].map(clean_geo)))

    rawdir = DATA / "dosm_raw"
    rawdir.mkdir(exist_ok=True)
    for ds in RAW:
        df = cache.get(ds)
        if df is None:
            print(f"Fetching raw {ds}")
            df = get_dataset(ds)
        if df is not None and len(df):
            df.to_csv(rawdir / f"{ds}.csv", index=False)
            schema[ds] = schema_of(df)
            print(f"  raw {ds}: {len(df)} rows, columns {list(df.columns)}")
        else:
            print(f"  ! raw {ds} not fetched")

    out = pd.concat(parts, ignore_index=True) if parts else old
    out = out.drop_duplicates(["geo", "indicator", "period"], keep="last")
    out.to_csv(old_path, index=False)
    (DATA / "dosm_schema.json").write_text(json.dumps(schema, indent=1))
    states -= NOT_STATES
    if states:
        geo = {"states": sorted(states), "districts": {k: sorted(v) for k, v in sorted(districts.items())}}
        (DATA / "geo.json").write_text(json.dumps(geo, indent=1))
    print(f"Wrote {len(out)} rows; {len(failed)} indicators failed: {failed}")
    if len(failed) == len(specs):
        sys.exit("Every DOSM indicator failed")


if __name__ == "__main__":
    main()
