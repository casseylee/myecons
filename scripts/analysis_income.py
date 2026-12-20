"""MyEcons analysis: who gains from growth? Income groups, growth incidence, constituencies, state labour markets.

Reads data/dosm_raw/*.csv (kept by fetch_opendosm.py) and writes
  data/analysis_income_series.csv   derived series, merged into series.csv
  data/analysis/income.json          group shares, growth incidence curves, constituency rankings, labour markets

Income groups use DOSM's percentile tables (100 equal groups of households): B40 = percentiles 1-40,
M40 = 41-80, T20 = 81-100. Because each percentile holds the same number of households, a group's share of
total income is the sum of its percentile means over the sum of all 100. Palma ratio = top 10% share / bottom
40% share. The growth incidence curve (Ravallion and Chen 2003) is the annualised growth of mean income in each
percentile between two survey years (nominal; a common deflator shifts the whole curve, not its shape).
"""
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
D, R = ROOT / "data", ROOT / "data" / "dosm_raw"
ROWS = []
NOT_STATE = {"Supra", "Malaysia"}


def add(ind, period, value, geo="MYS", freq="A", dec=3):
    if value is not None and np.isfinite(value):
        ROWS.append((geo, ind, freq, str(period), round(float(value), dec)))


def groups(df):
    """df: one year (and one state), columns percentile, variable, income. Returns dict of group measures."""
    m = df[df.variable == "mean"].set_index("percentile")["income"].sort_index()
    mx = df[df.variable == "maximum"].set_index("percentile")["income"]
    if len(m) < 100:
        return None
    tot = m.sum()
    b40, m40, t20, t10 = m.loc[1:40].sum(), m.loc[41:80].sum(), m.loc[81:100].sum(), m.loc[91:100].sum()
    b20 = m.loc[1:20].sum()
    return {"b40_mean": round(m.loc[1:40].mean()), "m40_mean": round(m.loc[41:80].mean()), "t20_mean": round(m.loc[81:100].mean()),
            "b40_share": round(b40 / tot * 100, 2), "m40_share": round(m40 / tot * 100, 2), "t20_share": round(t20 / tot * 100, 2),
            "t10_share": round(t10 / tot * 100, 2), "palma": round(t10 / b40, 3), "s80s20": round(t20 / b20, 2),
            "b40_max": round(float(mx.get(40, np.nan))) if 40 in mx.index else None,
            "m40_max": round(float(mx.get(80, np.nan))) if 80 in mx.index else None}


def gic(df, y0, y1):
    m = df[df.variable == "mean"].pivot(index="percentile", columns="year", values="income")
    if y0 not in m.columns or y1 not in m.columns:
        return []
    g = ((m[y1] / m[y0]) ** (1 / (y1 - y0)) - 1) * 100
    return [[int(p), round(float(v), 2)] for p, v in g.items()]


def main():
    out = {}
    # ---- national income groups and growth incidence
    p = pd.read_csv(R / "hies_malaysia_percentile.csv")
    p["year"] = pd.to_datetime(p.date).dt.year
    nat = {}
    for y, g in p.groupby("year"):
        r = groups(g)
        if r:
            nat[int(y)] = r
            for k in ["b40_share", "m40_share", "t20_share", "t10_share", "palma", "s80s20", "b40_mean", "m40_mean", "t20_mean", "b40_max", "m40_max"]:
                if r[k] is not None:
                    add(f"inc_{k}", y, r[k])
    yrs = sorted(nat)
    out["national"] = nat
    out["gic"] = {f"{a}-{b}": gic(p, a, b) for a, b in [(yrs[0], yrs[-1]), (yrs[-2], yrs[-1])] if a != b}
    # bottom-vs-top growth summary
    if out["gic"]:
        k = f"{yrs[0]}-{yrs[-1]}"
        gg = dict(out["gic"][k])
        out["gic_summary"] = {"period": k, "b40": round(float(np.mean([gg[i] for i in range(1, 41)])), 2),
                              "m40": round(float(np.mean([gg[i] for i in range(41, 81)])), 2), "t20": round(float(np.mean([gg[i] for i in range(81, 101)])), 2)}

    # ---- states: group shares and thresholds
    sp = pd.read_csv(R / "hies_state_percentile.csv")
    sp["year"] = pd.to_datetime(sp.date).dt.year
    st = {}
    for (s, y), g in sp.groupby(["state", "year"]):
        r = groups(g)
        if r:
            st.setdefault(s, {})[int(y)] = r
            add("inc_b40_share_state", y, r["b40_share"], geo=s)
            add("inc_palma_state", y, r["palma"], geo=s)
            if r["b40_max"]:
                add("inc_b40_max_state", y, r["b40_max"], geo=s, dec=0)
    out["states"] = st

    # ---- constituencies (parliament and state seats)
    for name, col in [("hh_income_parlimen", "parlimen"), ("hh_income_dun", "dun")]:
        f = R / f"{name}.csv"
        if not f.exists():
            continue
        c = pd.read_csv(f)
        c["year"] = pd.to_datetime(c.date).dt.year
        ly = int(c.year.max())
        cur = c[c.year == ly].sort_values("income_median")
        first = c[c.year == c.year.min()].set_index(col)["income_median"]
        g = cur.set_index(col)["income_median"]
        growth = ((g / first.reindex(g.index)) ** (1 / (ly - int(c.year.min()))) - 1) * 100
        rows = [{"seat": k, "state": s, "median": int(v), "mean": int(m), "growth": None if pd.isna(growth.get(k)) else round(float(growth[k]), 2)}
                for k, s, v, m in zip(cur[col], cur.state, cur.income_median, cur.income_mean)]
        med = cur.income_median
        out[col] = {"year": ly, "base_year": int(c.year.min()), "n": len(rows), "p10": int(med.quantile(.1)), "p50": int(med.median()), "p90": int(med.quantile(.9)),
                    "ratio_max_min": round(float(med.max() / med.min()), 2), "seats": rows}
        add(f"seat_{col}_p90p10", ly, med.quantile(.9) / med.quantile(.1))

    # ---- state labour markets (quarterly LFS)
    lf = pd.read_csv(R / "lfs_qtr_state.csv")
    lf["date"] = pd.to_datetime(lf.date)
    lf["q"] = lf.date.dt.year.astype(str) + "-Q" + lf.date.dt.quarter.astype(str)
    lab = {}
    for s, g in lf.groupby("state"):
        g = g.sort_values("date")
        for _, r in g.iterrows():
            add("lfs_u_state_q", r.q, r.u_rate, geo=s, freq="Q", dec=2)
            add("lfs_p_state_q", r.q, r.p_rate, geo=s, freq="Q", dec=2)
            if r.lf_employed and r.lf_outside is not None:
                add("lfs_emp_state_q", r.q, r.lf_employed, geo=s, freq="Q", dec=1)
        pre = g[g.date.dt.year == 2019]
        last4 = g.tail(4)
        lab[s] = {"u_2019": round(float(pre.u_rate.mean()), 2) if len(pre) else None, "u_last4": round(float(last4.u_rate.mean()), 2),
                  "p_2019": round(float(pre.p_rate.mean()), 2) if len(pre) else None, "p_last4": round(float(last4.p_rate.mean()), 2),
                  "emp_growth": round(float((last4.lf_employed.mean() / pre.lf_employed.mean() - 1) * 100), 2) if len(pre) else None,
                  "last": g.q.iloc[-1]}
    for q, g in lf.groupby("q"):
        add("lfs_u_dispersion_q", q, float(g.u_rate.std(ddof=0)), freq="Q")
        add("lfs_u_range_q", q, float(g.u_rate.max() - g.u_rate.min()), freq="Q", dec=2)
    out["labour"] = lab

    pd.DataFrame(ROWS, columns=["geo", "indicator", "freq", "period", "value"]).to_csv(D / "analysis_income_series.csv", index=False)
    (D / "analysis").mkdir(exist_ok=True)
    (D / "analysis" / "income.json").write_text(json.dumps(out, indent=1))
    n = nat[yrs[-1]]
    print(f"{yrs[-1]}: B40 {n['b40_share']}% M40 {n['m40_share']}% T20 {n['t20_share']}% Palma {n['palma']}; GIC {out.get('gic_summary')}; {len(ROWS)} rows")


if __name__ == "__main__":
    main()
