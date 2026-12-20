"""MyEcons nowcast of quarterly real GDP growth from DOSM monthly data (bridge equation).

GDP is published about six weeks after the quarter ends; industrial production and trade come monthly with a
shorter lag. The bridge equation (Baffigi, Golinelli and Parigi 2004) regresses year-on-year real GDP growth on
the quarterly averages of year-on-year growth in industrial production and gross exports. For a quarter whose GDP
is not yet out, the monthly indicators are averaged over the months available.

Estimated by OLS on quarters since 2016, excluding 2020-Q2 to 2021-Q4 (pandemic swings and rebounds would dominate
the fit). Accuracy: pseudo out-of-sample, re-estimating each quarter from 2018-Q1 on data up to the previous
quarter; the 70% and 90% bands use the root mean squared error of those forecasts. Inputs come from data/series.csv;
output is data/analysis/nowcast.json. An indicative model estimate, not an official forecast.
"""
import json
from datetime import date
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
EXCL = {f"{y}-Q{q}" for y in (2020, 2021) for q in range(1, 5)} - {"2020-Q1"}
X_IDS = {"ipi_yoy_m": "Industrial production", "exports_yoy_m": "Gross exports"}


def qlab(p):
    y, m = int(p[:4]), int(p[5:7])
    return f"{y}-Q{(m - 1) // 3 + 1}"


def main():
    s = pd.read_csv(ROOT / "data" / "series.csv", dtype={"period": str})
    s = s[s.geo == "MYS"]
    gdp = s[s.indicator == "gdp_real_q_yoy"].set_index("period")["value"].sort_index()
    xm = {k: s[s.indicator == k].set_index("period")["value"].sort_index() for k in X_IDS}
    xm = {k: v[v.index >= "2015-01"] for k, v in xm.items()}
    # quarterly averages and month counts
    q = {}
    for k, v in xm.items():
        df = pd.DataFrame({"v": v.values, "q": [qlab(p) for p in v.index]})
        q[k] = df.groupby("q").v.agg(["mean", "count"])
    quarters = sorted(set(q["ipi_yoy_m"].index) & set(q["exports_yoy_m"].index))
    X = pd.DataFrame({k: q[k]["mean"].reindex(quarters) for k in X_IDS})
    cnt = pd.DataFrame({k: q[k]["count"].reindex(quarters) for k in X_IDS}).min(axis=1)

    def fit(train):
        tr = [t for t in train if t in gdp.index and t not in EXCL and cnt[t] == 3]
        A = np.column_stack([np.ones(len(tr)), X.loc[tr].values])
        b, *_ = np.linalg.lstsq(A, gdp.loc[tr].values, rcond=None)
        res = gdp.loc[tr].values - A @ b
        r2 = 1 - res @ res / ((gdp.loc[tr] - gdp.loc[tr].mean()) @ (gdp.loc[tr] - gdp.loc[tr].mean()))
        return b, len(tr), float(r2)

    pred = lambda b, t: float(b[0] + X.loc[t].values @ b[1:])  # noqa: E731
    # pseudo out-of-sample
    oos = []
    for t in quarters:
        if t < "2018-Q1" or t not in gdp.index or t in EXCL or cnt[t] < 3:
            continue
        b, n, _ = fit([u for u in quarters if u < t])
        oos.append({"q": t, "actual": round(float(gdp[t]), 2), "forecast": round(pred(b, t), 2)})
    err = np.array([o["actual"] - o["forecast"] for o in oos])
    rmse = float(np.sqrt(np.mean(err ** 2))) if len(err) else None
    naive = [abs(float(gdp[o["q"]]) - float(gdp[gdp.index < o["q"]].iloc[-1])) for o in oos]
    b, n, r2 = fit(quarters)
    pending = [t for t in quarters if t not in gdp.index and t > gdp.index.max()]
    now = []
    for t in pending:
        v = pred(b, t)
        now.append({"q": t, "estimate": round(v, 2), "months": int(cnt[t]),
                    "band70": [round(v - 1.04 * rmse, 2), round(v + 1.04 * rmse, 2)], "band90": [round(v - 1.645 * rmse, 2), round(v + 1.645 * rmse, 2)],
                    "inputs": {X_IDS[k]: round(float(X.loc[t, k]), 2) for k in X_IDS}})
    fitted = [{"q": t, "fitted": round(pred(b, t), 2), "actual": round(float(gdp[t]), 2) if t in gdp.index else None} for t in quarters if t >= "2016-Q1"]
    out = {"generated": date.today().isoformat(), "method": "Bridge equation; see scripts/nowcast.py header.",
           "coef": {"const": round(float(b[0]), 3), **{X_IDS[k]: round(float(c), 3) for k, c in zip(X_IDS, b[1:])}},
           "n": n, "r2": round(r2, 3), "rmse_oos": round(rmse, 2) if rmse else None, "mae_naive": round(float(np.mean(naive)), 2) if naive else None,
           "mae_oos": round(float(np.mean(np.abs(err))), 2) if len(err) else None, "last_gdp": gdp.index.max(), "nowcast": now, "oos": oos, "fitted": fitted}
    (ROOT / "data" / "analysis").mkdir(exist_ok=True)
    (ROOT / "data" / "analysis" / "nowcast.json").write_text(json.dumps(out, indent=1))
    print(f"last GDP {gdp.index.max()}; nowcast {now}; OOS RMSE {out['rmse_oos']} (naive MAE {out['mae_naive']}, model MAE {out['mae_oos']}); R2 {out['r2']}")


if __name__ == "__main__":
    main()
