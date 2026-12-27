"""Merge the source files into data/series.csv, the single file the site reads, and write
data/meta.json (last refresh, counts per source and the latest period of every indicator).

Inputs (any may be missing): data/dosm_series.csv, data/local_state_series.csv, data/wdi_series.csv,
data/manual_series.csv (hand-entered or other sources; kept on every rebuild)."""
import json
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

DATA = Path(__file__).resolve().parent.parent / "data"
COLS = ["geo", "indicator", "freq", "period", "value"]


def main():
    parts = []
    for name in ["dosm_series.csv", "local_state_series.csv", "wdi_series.csv", "bnm_series.csv", "analysis_series.csv", "analysis_income_series.csv", "manual_series.csv"]:
        p = DATA / name
        if p.exists():
            df = pd.read_csv(p, dtype={"period": str})
            if not df.empty:
                parts.append(df[COLS])
    df = pd.concat(parts, ignore_index=True) if parts else pd.DataFrame(columns=COLS)
    df = df.drop_duplicates(["geo", "indicator", "period"], keep="last")
    df = df.sort_values(["indicator", "geo", "period"])
    df.to_csv(DATA / "series.csv", index=False)

    latest = {}
    for ind, g in df.groupby("indicator"):
        latest[ind] = str(g["period"].max())
    # District and constituency files are loaded by the site when needed, so they stay separate.
    for name in ["local_district_series.csv", "local_parlimen_series.csv"]:
        p = DATA / name
        if p.exists():
            latest.update(pd.read_csv(p, dtype={"period": str}).groupby("indicator")["period"].max().to_dict())
    meta = {
        "last_refresh": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "rows": int(len(df)),
        "indicators_with_data": int(df["indicator"].nunique()),
        "latest_period": latest,
    }
    (DATA / "meta.json").write_text(json.dumps(meta, indent=1))
    print(f"series.csv: {len(df)} rows, {meta['indicators_with_data']} indicators")


if __name__ == "__main__":
    main()
