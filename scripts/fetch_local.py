"""Fetch state, district and parliamentary-constituency data from the bulk files behind
OpenDOSM and data.gov.my.

Handles every catalogue row (data/indicators.json) that has a "url". The bulk files are used
instead of the API because the API cuts large datasets short. Row options:
  geo_col   state | district | parlimen: the level the row describes
  filter    column -> value or list of values to keep
  agg       "sum" adds up the rows left after filtering (e.g. area over crop species)
  max       values above this are treated as errors in the source file and dropped
Rows with "derived" are computed here from the others (see DERIVED).

Writes (long format geo,indicator,freq,period,value):
  data/local_state_series.csv      merged into series.csv by build_series.py
  data/local_district_series.csv   geo "State|District"; loaded by the site when needed
  data/local_parlimen_series.csv   geo "State|P.001 Name"; loaded by the site when needed

Crime districts are police districts and school districts are, from 2023, District Education
Offices. Both can cover a different area from the administrative district of the same name.
An indicator that fails keeps its previous values.
"""
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import pandas as pd

from place_names import clean_districts, is_supra

DATA = Path(__file__).resolve().parent.parent / "data"
COLS = ["geo", "indicator", "freq", "period", "value"]
LEVELS = ["state", "district", "parlimen"]
ALL = {"All", "All Districts"}  # state totals inside district files


def download(url, folder):
    path = Path(folder) / url.rsplit("/", 1)[-1]
    for attempt in range(3):
        r = subprocess.run(["curl", "-sSfL", "--compressed", "--max-time", "180", "-o", str(path), url], capture_output=True, text=True)
        if r.returncode == 0:
            return pd.read_csv(path)
        print(f"  attempt {attempt + 1} for {url} failed: {r.stderr.strip()}")
        time.sleep(5 * (attempt + 1))
    return None


def drop_bad_lfs_rows(df):
    """Remove employment counts that contradict the unemployment rate in the same row.

    In the district labour force file the 2020 rows for Sabah have no labour force total, and
    from Nabawan on the employment column repeats other districts' numbers. Where the total is
    missing, employment is kept only if it agrees with the published rate, allowing for rounding.
    """
    if not {"lf", "lf_employed", "lf_unemployed", "u_rate"} <= set(df.columns):
        return df
    df = df.copy()
    e, u = df["lf_employed"], df["lf_unemployed"]
    lo, hi = (u - .06) / (u + e) * 100 - .06, (u + .06) / (u + e) * 100 + .06
    bad = df["lf"].isna() & e.notna() & ~df["u_rate"].between(lo, hi)
    if bad.any():
        print(f"  dropped {int(bad.sum())} employment values that contradict the unemployment rate")
        df.loc[bad, "lf_employed"] = float("nan")
    return df


def fix_citizenship_columns(df):
    """From 2021 the constituency population file puts citizen / noncitizen in the age column
    instead of the ethnicity column, as it does for 2020. Move them back."""
    if not {"parlimen", "age", "ethnicity"} <= set(df.columns):
        return df
    df = df.copy()
    swapped = df["age"].isin(["citizen", "noncitizen"])
    df.loc[swapped, "ethnicity"] = df.loc[swapped, "age"]
    df.loc[swapped, "age"] = "overall"
    return df


def extract(df, s):
    d = df
    for k, v in (s.get("filter") or {}).items():
        d = d[d[k].astype(str).isin([str(x) for x in (v if isinstance(v, list) else [v])])]
    level = s["geo_col"]
    if level == "state":
        d = d.assign(geo=d["state"].astype(str).replace("Malaysia", "MYS"))
    elif level == "district":
        d = d[~d["district"].isin(ALL) & ~is_supra(d) & (d["state"] != "Malaysia")]
        d = clean_districts(d)
        d["geo"] = d["state"] + "|" + d["district"]
    else:
        d = d.assign(geo=d["state"].astype(str) + "|" + d["parlimen"].astype(str))
    d = d[["geo", "date", s["value"]]].rename(columns={s["value"]: "value"})
    d["value"] = pd.to_numeric(d["value"], errors="coerce") * s.get("scale", 1)
    d["period"] = d["date"].astype(str).str[:4]
    d = d.dropna(subset=["value"])
    if "max" in s:
        d = d[d["value"] <= s["max"]]
    # The renamed police district appears under both names in the same year, so respelled rows add up.
    if s.get("agg") == "sum":
        d = d.groupby(["geo", "period"], as_index=False)["value"].sum()
    elif d.duplicated(["geo", "period"]).any():
        raise ValueError("several values for one place and year; the filter is too loose")
    if s.get("drop_zero"):
        d = d[d["value"] != 0]
    if d.empty:
        raise ValueError("no rows after filtering")
    return d[["geo", "period", "value"]]


def ratio(T, num, den, scale=1.0, den_geo=None):
    """num / den * scale, matched on place and year. den_geo adds up places in the denominator."""
    n, d = T[num], T[den]
    if den_geo:
        d = d.assign(geo=d["geo"].replace(den_geo)).groupby(["geo", "period"], as_index=False)["value"].sum()
    m = n.merge(d, on=["geo", "period"], suffixes=("", "_d"))
    return m.assign(value=m["value"] / m["value_d"] * scale)[["geo", "period", "value"]]


def derived(T):
    out = {}
    # population is in thousands and GDP in RM million
    out["gdppc_district"] = lambda: with_putrajaya(T)
    for k in ["agr", "min", "mfg", "con", "srv"]:
        out[f"share_district_{k}"] = lambda k=k: ratio(T, f"gdp_district_{k}", "gdp_district", 100)
    for lv in ["state", "district"]:
        out[f"pop65_share_{lv}"] = lambda lv=lv: ratio(T, f"pop65_{lv}", f"pop_{lv}", 100)
        out[f"pupils_per_teacher_{lv}"] = lambda lv=lv: ratio(T, f"students_{lv}", f"teachers_{lv}")
    out["pop_noncit_share_parlimen"] = lambda: ratio(T, "pop_noncit_parlimen", "pop_parlimen", 100)
    # Police totals count Labuan under Sabah and Putrajaya under Kuala Lumpur.
    out["crime_rate_state"] = lambda: ratio(T, "crime_state", "pop_state", 100,
                                            {"W.P. Labuan": "Sabah", "W.P. Putrajaya": "W.P. Kuala Lumpur"})
    return out


def with_putrajaya(T):
    """District GDP per head. DOSM counts Putrajaya's output under Kuala Lumpur, so its people are too."""
    kl, pj = "W.P. Kuala Lumpur|W.P. Kuala Lumpur", "W.P. Putrajaya|W.P. Putrajaya"
    return ratio(T, "gdp_district", "pop_district", 1000, {pj: kl})


def main():
    specs = [s for s in json.loads((DATA / "indicators.json").read_text())["indicators"] if s.get("url") or s.get("derived")]
    old = {}
    for lv in LEVELS:
        p = DATA / f"local_{lv}_series.csv"
        old[lv] = pd.read_csv(p, dtype={"period": str}) if p.exists() else pd.DataFrame(columns=COLS)

    T, failed, files = {}, [], {}

    def keep_previous(s, why):
        print(f"  ! {s['id']} skipped: {why}")
        failed.append(s["id"])
        prev = old[s["geo_col"]]
        T[s["id"]] = prev[prev["indicator"] == s["id"]][["geo", "period", "value"]]

    with tempfile.TemporaryDirectory() as tmp:
        for s in specs:
            if not s.get("url"):
                continue
            if s["url"] not in files:
                files.clear()  # rows of one file are listed together; do not hold every file in memory
                print(f"Fetching {s['url']}")
                df = download(s["url"], tmp)
                files[s["url"]] = None if df is None else fix_citizenship_columns(drop_bad_lfs_rows(df))
            try:
                if files[s["url"]] is None:
                    raise RuntimeError("file not fetched")
                T[s["id"]] = extract(files[s["url"]], s)
                print(f"  {s['id']}: {len(T[s['id']])} values")
            except Exception as e:  # noqa: BLE001
                keep_previous(s, e)
        make = derived(T)
        for s in specs:
            if s.get("derived"):
                try:
                    T[s["id"]] = make[s["id"]]()
                    print(f"  {s['id']}: {len(T[s['id']])} values (computed)")
                except Exception as e:  # noqa: BLE001
                    keep_previous(s, e)

    if len(failed) == len(specs):
        sys.exit("Every local indicator failed; previous files kept")
    for lv in LEVELS:
        parts = [T[s["id"]].assign(indicator=s["id"], freq="A") for s in specs if s["geo_col"] == lv]
        out = pd.concat(parts, ignore_index=True)[COLS]
        out["value"] = out["value"].round(3)
        out = out.sort_values(["indicator", "geo", "period"])
        out.to_csv(DATA / f"local_{lv}_series.csv", index=False)
        print(f"local_{lv}_series.csv: {len(out)} rows, {out['indicator'].nunique()} indicators, {out['geo'].nunique()} places")
    print(f"{len(failed)} indicators failed: {failed}")


if __name__ == "__main__":
    main()
