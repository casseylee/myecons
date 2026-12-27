"""MyEcons analysis on DOSM sub-national data: are Malaysia's states and districts converging?

Reads data/dosm_series.csv (written by fetch_opendosm.py) and data/local_state_series.csv
(fetch_local.py, for state population) and writes
  data/analysis_series.csv     derived series (geo,indicator,freq,period,value), merged into series.csv
  data/analysis/states.json    convergence tests, district dispersion and decomposition, for the site

Methods
  sigma convergence  dispersion of state median household income across states in each survey year:
                     standard deviation of log income, coefficient of variation and richest/poorest ratio,
                     for all states and FTs available and for a constant set of 13 states (no FTs)
  beta convergence   OLS of average annual growth of median income on the log of initial income
                     (Barro and Sala-i-Martin 1992); speed lambda = -ln(1 + b*T)/T, half-life = ln 2 / lambda.
                     Incomes are nominal; a common national deflator would shift growth equally for all
                     states and leave b unchanged.
  districts          within-state coefficient of variation of district median incomes, and a Theil (T)
                     decomposition of inequality across districts into between-state and within-state parts
                     (districts unweighted: household counts by district are not published with the survey)
  state output       real GDP per head by state (state GDP / state population) and its dispersion;
                     sector shares of state GDP.
"""
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
D = ROOT / "data"
NOT_STATE = {"Supra", "Malaysia"}
FT = {"W.P. Kuala Lumpur", "W.P. Labuan", "W.P. Putrajaya"}
ROWS = []


def add(ind, period, value, geo="MYS", dec=4):
    if value is not None and np.isfinite(value):
        ROWS.append((geo, ind, "A", str(period), round(float(value), dec)))


def ols(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    X = np.column_stack([np.ones_like(x), x])
    b, *_ = np.linalg.lstsq(X, y, rcond=None)
    res = y - X @ b
    n = len(x)
    s2 = res @ res / (n - 2)
    cov = s2 * np.linalg.inv(X.T @ X)
    r2 = 1 - (res @ res) / ((y - y.mean()) @ (y - y.mean()))
    return float(b[0]), float(b[1]), float(math.sqrt(cov[1, 1])), float(r2), n


def beta_test(wide, y0, y1, states):
    a = wide.loc[str(y0), states].astype(float)
    z = wide.loc[str(y1), states].astype(float)
    ok = a.notna() & z.notna()
    a, z = a[ok], z[ok]
    T = y1 - y0
    g = (np.log(z) - np.log(a)) / T * 100
    c, b, se, r2, n = ols(np.log(a), g)
    bfrac = b / 100
    lam = -math.log(1 + bfrac * T) / T if 1 + bfrac * T > 0 else None
    return {"from": y0, "to": y1, "n": n, "beta": round(b, 3), "se": round(se, 3), "t": round(b / se, 2), "r2": round(r2, 3),
            "speed": round(lam * 100, 2) if lam else None, "half_life": round(math.log(2) / lam, 1) if lam and lam > 0 else None,
            "points": [{"state": s, "y0": round(float(a[s])), "growth": round(float(g[s]), 3)} for s in a.index]}


def theil(v):
    v = np.asarray(v, float)
    m = v.mean()
    return float(np.mean(v / m * np.log(v / m)))


def main():
    s = pd.concat([pd.read_csv(D / f, dtype={"period": str}) for f in ("dosm_series.csv", "local_state_series.csv") if (D / f).exists()],
                  ignore_index=True).drop_duplicates(["geo", "indicator", "period"], keep="last")
    out = {"note": "MyEcons analysis of DOSM Household Income Survey and state GDP data."}

    # --- sigma and beta convergence of median household income
    inc = s[s.indicator == "hh_income_median_state"]
    inc = inc[~inc.geo.isin(NOT_STATE)]
    wide = inc.pivot(index="period", columns="geo", values="value").sort_index()
    core = [c for c in wide.columns if c not in FT]
    sig = []
    for y, row in wide.iterrows():
        for tag, cols in (("all", list(wide.columns)), ("core", core)):
            v = row[cols].dropna().astype(float)
            if len(v) < 8:
                continue
            sd = float(np.log(v).std(ddof=0)); cv = float(v.std(ddof=0) / v.mean()); mx = float(v.max() / v.min())
            sig.append({"year": int(y), "set": tag, "n": int(len(v)), "sd_log": round(sd, 4), "cv": round(cv, 4), "max_min": round(mx, 3),
                        "richest": v.idxmax(), "poorest": v.idxmin()})
            add("conv_inc_sdlog_" + tag, y, sd)
            add("conv_inc_maxmin_" + tag, y, mx, dec=3)
    out["sigma"] = sig
    years = [int(y) for y in wide.index]
    core0 = [c for c in core if pd.notna(wide.loc[str(years[0]), c])]
    tests = [beta_test(wide, years[0], years[-1], core0)]
    for y0 in (1989, 2004, 2014):
        if y0 in years:
            tests.append(beta_test(wide, y0, years[-1], [c for c in wide.columns if pd.notna(wide.loc[str(y0), c])]))
    out["beta"] = tests

    # --- poverty: gap between highest and lowest state
    pov = s[(s.indicator == "poverty_abs_state") & ~s.geo.isin(NOT_STATE)]
    for y, g in pov.groupby("period"):
        add("conv_pov_range", y, float(g.value.max() - g.value.min()), dec=2)

    # --- districts: within-state dispersion and Theil decomposition
    dist = s[s.indicator == "hh_income_median_district"].copy()
    dist["state"] = dist.geo.str.split("|").str[0]
    dd = {}
    for y, g in dist.groupby("period"):
        v = g.value.astype(float)
        T = theil(v)
        between_vals = g.groupby("state").value.transform("mean")
        Tb = theil(between_vals)
        within = {st: {"n": int(len(x)), "cv": round(float(x.value.std(ddof=0) / x.value.mean()), 4) if len(x) > 1 else None,
                       "max_min": round(float(x.value.max() / x.value.min()), 3) if len(x) > 1 else None,
                       "richest": x.loc[x.value.idxmax(), "geo"].split("|")[1], "poorest": x.loc[x.value.idxmin(), "geo"].split("|")[1]}
                  for st, x in g.groupby("state")}
        dd[y] = {"n": int(len(v)), "theil": round(T, 4), "between": round(Tb, 4), "within": round(T - Tb, 4),
                 "between_share": round(Tb / T * 100, 1), "by_state": within}
        add("conv_dist_theil", y, T); add("conv_dist_between_share", y, Tb / T * 100, dec=1)
        for st, w in within.items():
            if w["cv"] is not None:
                add("conv_dist_cv_state", y, w["cv"], geo=st)
    out["districts"] = dd

    # --- state output: GDP per head, dispersion, sector shares
    gdp = s[(s.indicator == "gdp_state_real") & ~s.geo.isin(NOT_STATE)].pivot(index="period", columns="geo", values="value")
    pop = s[(s.indicator == "pop_state") & ~s.geo.isin(NOT_STATE)].pivot(index="period", columns="geo", values="value")
    if not gdp.empty and not pop.empty:
        cols = [c for c in gdp.columns if c in pop.columns]
        yrs = [y for y in gdp.index if y in pop.index]
        # Before 2023 DOSM counts Putrajaya's output under Kuala Lumpur, so count its people there too.
        KL, PJ = "W.P. Kuala Lumpur", "W.P. Putrajaya"
        if KL in cols and PJ in pop:
            joint = [y for y in yrs if PJ not in gdp or pd.isna(gdp.loc[y, PJ])]
            pop.loc[joint, KL] += pop.loc[joint, PJ].fillna(0)
        pc = gdp.loc[yrs, cols] * 1e6 / (pop.loc[yrs, cols] * 1e3)  # RM per person, 2015 prices
        for y, row in pc.iterrows():
            for st, v in row.dropna().items():
                add("gdppc_state_real", y, v, geo=st, dec=0)
            v = row.dropna()
            if len(v) >= 8:
                add("conv_gdppc_sdlog", y, float(np.log(v).std(ddof=0)))
        # State population estimates were not revised back when they were reset to the 2020 census (Selangor
        # steps up 7.5% that year), so growth per head is only comparable from 2020.
        yrs = [y for y in yrs if int(y) >= 2020]
        if len(yrs) >= 3:
            out["gdppc_beta"] = beta_test(pc, int(yrs[0]), int(yrs[-1]), [c for c in cols if pc[c].notna().all()])
    for k in ["agr", "min", "mfg", "con", "srv"]:
        part = s[(s.indicator == f"gdp_state_real_{k}") & ~s.geo.isin(NOT_STATE)].pivot(index="period", columns="geo", values="value")
        if part.empty or gdp.empty:
            continue
        sh = part / gdp.reindex(index=part.index, columns=part.columns) * 100
        for y, row in sh.iterrows():
            for st, v in row.dropna().items():
                add(f"share_state_{k}", y, v, geo=st, dec=2)

    pd.DataFrame(ROWS, columns=["geo", "indicator", "freq", "period", "value"]).to_csv(D / "analysis_series.csv", index=False)
    (D / "analysis").mkdir(exist_ok=True)
    (D / "analysis" / "states.json").write_text(json.dumps(out, indent=1))
    b = tests[0]
    print(f"beta {b['from']}-{b['to']}: {b['beta']} (t={b['t']}), half-life {b['half_life']} years; {len(ROWS)} rows")


if __name__ == "__main__":
    main()
