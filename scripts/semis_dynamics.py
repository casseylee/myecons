# Supply-chain dynamics for the Semiconductors tab: what monthly co-movement in Malaysia's
# chip-chain imports and exports says about how the chain is organised across countries.
#
# Input: the monthly Comtrade cache written by fetch_comtrade_monthly.py.
# Output: data/analysis/semis_dynamics.json, derived statistics only (growth rates,
# correlations, lags, volatility ratios); no trade values are published.
#
# Method
#  - Growth: year-on-year log change of 3-month moving sums (removes seasonality, damps noise).
#  - Common cycle: world exports of chips (HS 8542) by the large monthly reporters. "Residual"
#    growth is a flow's growth minus its fitted response to the common chip cycle (same month).
#  - Lead-lag: corr(x[t], y[t+k]); a peak at k > 0 means x leads y by k months.
#  - Position: lead of each flow over world final-goods demand (computers, phones; HS 8471+8517),
#    and its volatility relative to final demand (bullwhip).
#  - Links: residual correlation between chip imports by source and chip exports by
#    destination (best lag 0-3 months), by period.
#  - Significance: 5% critical value from an effective sample size that allows for the
#    autocorrelation built in by overlapping growth rates (Bartlett-type adjustment).
import glob, json, os
from datetime import date
import numpy as np
import pandas as pd

ROOT = os.path.join(os.path.dirname(__file__), "..")
CACHE = os.environ.get("COMTRADE_CACHE", os.path.join(ROOT, ".cache", "comtrade_m"))
OUT = os.path.join(ROOT, "data", "analysis", "semis_dynamics.json")

NAME = {0: "World", 490: "Taiwan", 156: "China", 344: "Hong Kong", 702: "Singapore", 842: "United States",
        392: "Japan", 410: "Korea", 704: "Vietnam", 764: "Thailand", 608: "Philippines", 276: "Germany",
        528: "Netherlands", 372: "Ireland", 484: "Mexico", 699: "India"}
STAGE = {"equip": ["381800", "8486"], "chips": ["8541", "8542"], "comp": ["8534", "8473"], "final": ["8471", "8517"],
         "logic": ["854231"], "memory": ["854232"], "analog": ["854233"], "otheric": ["854239"]}
SRC = [490, 156, 702, 842, 392, 410, 608, 764]
DST = [156, 702, 344, 842, 490, 484, 392, 276, 704]
PERIODS = [("2011–17", "2011-01", "2017-12"), ("2018–22", "2018-01", "2022-12"), ("2023 on", "2023-01", "2100-12")]


def load():
    rows_m, rows_g = [], []
    for f in sorted(glob.glob(f"{CACHE}/*.json")):
        d = json.load(open(f))
        p = pd.Period(f"{d['period'][:4]}-{d['period'][4:]}", "M")
        rows_m += [(p, *r[:6]) for r in d["mys"]]
        rows_g += [(p, *r[:6]) for r in d["global"]]
    cols = ["period", "rep", "flow", "partner", "cmd", "value", "qty"]
    return pd.DataFrame(rows_m, columns=cols), pd.DataFrame(rows_g, columns=cols)


def growth(s):
    s = s.sort_index().asfreq("M")
    s3 = s.rolling(3, min_periods=3).sum()
    g = np.log(s3.where(s3 > 0)) - np.log(s3.where(s3 > 0).shift(12))
    return g.replace([np.inf, -np.inf], np.nan)


def series(M, G, field="value"):
    S = {}
    for st, codes in STAGE.items():
        for fl in ("M", "X"):
            sub = M[(M.flow == fl) & (M.cmd.isin(codes))]
            if sub.empty:
                continue
            piv = sub.pivot_table(index="period", columns="partner", values=field, aggfunc="sum")
            for p in piv.columns:
                S[(fl, st, int(p))] = piv[p]
        sub = G[G.cmd.isin(codes)]
        if not sub.empty:
            piv = sub.pivot_table(index="period", columns="rep", values=field, aggfunc="sum")
            for r in piv.columns:
                S[("Gr", st, int(r))] = piv[r]
    return S


def ccf(x, y, k):
    if k >= 0:
        a, b = x.iloc[:len(x) - k] if k else x, y.iloc[k:]
    else:
        a, b = x.iloc[-k:], y.iloc[:len(y) + k]
    a, b = a.values, b.values
    ok = ~(np.isnan(a) | np.isnan(b))
    if ok.sum() < 24:
        return np.nan, int(ok.sum())
    return float(np.corrcoef(a[ok], b[ok])[0, 1]), int(ok.sum())


def neff(x, y, n, J=12):
    s = 0.0
    for j in range(1, J + 1):
        rx = x.autocorr(j); ry = y.autocorr(j)
        if np.isfinite(rx) and np.isfinite(ry):
            s += rx * ry
    return max(n / (1 + 2 * s), 8)


def crit(x, y, n):
    return 1.96 / np.sqrt(neff(x, y, n))


def align(*ss):
    df = pd.concat(ss, axis=1).dropna()
    return [df.iloc[:, i] for i in range(df.shape[1])]


def resid(g, c):
    a, b = align(g, c)
    if len(a) < 24:
        return g * np.nan
    beta = np.polyfit(b.values, a.values, 1)
    return (g - (beta[1] + beta[0] * c)).rename(g.name)


def r3(v):
    return None if v is None or not np.isfinite(v) else round(float(v), 3)


def window(s, lo, hi):
    return s[(s.index >= pd.Period(lo, "M")) & (s.index <= pd.Period(hi, "M"))]


def main():
    M, G = load()
    if M.empty:
        print("No cached Comtrade data; keeping previous output"); return
    S = series(M, G)
    g = {k: growth(v) for k, v in S.items() if k[0] != "Gr"}
    # World cycle: weighted mean of each reporter's own growth, over the reporters that have
    # data in both months compared (summing values would read late or missing reports as collapses).
    for st in STAGE:
        reps = {k[2]: v for k, v in S.items() if k[0] == "Gr" and k[1] == st}
        if not reps:
            continue
        gr = pd.DataFrame({r: growth(v) for r, v in reps.items()})
        w = pd.Series({r: v.sum() for r, v in reps.items()})
        ok = gr.notna()
        num = (gr.fillna(0) * w).sum(axis=1); den = (ok * w).sum(axis=1)
        gg = (num / den).where(ok.sum(axis=1) >= 3)
        g[("G", st, 0)] = gg.rename(None)
    gchip, gfinal, gequip = g.get(("G", "chips", 0)), g.get(("G", "final", 0)), g.get(("G", "equip", 0))
    first, last = str(min(M.period)), str(max(M.period))
    print(f"{len(S)} series, {first} to {last}")
    out = {"updated": date.today().isoformat(), "span": [first, last], "months": int(M.period.nunique()),
           "method": "Year-on-year log growth of 3-month moving sums; residual = growth minus fitted response to the world chip cycle (HS 8542 exports of China, Korea, Japan, US, Singapore and Germany). Correlations use all months available; 5% critical values allow for autocorrelation."}

    # A. lead-lag between Malaysia's chip imports and exports
    LAGS = list(range(-6, 7))
    pairs = [("Chip imports (all) → chip exports (all)", ("M", "chips", 0), ("X", "chips", 0)),
             ("Chip imports from Taiwan → chip exports to China", ("M", "chips", 490), ("X", "chips", 156)),
             ("Chip imports from China → chip exports to the US", ("M", "chips", 156), ("X", "chips", 842)),
             ("Equipment imports → chip exports", ("M", "equip", 0), ("X", "chips", 0))]
    ll = []
    for name, a, b in pairs:
        if a not in g or b not in g:
            continue
        x, y = g[a], g[b]
        rx, ry = resid(x, gchip), resid(y, gchip)
        raw = [ccf(*align(x, y), k)[0] for k in LAGS]
        res = [ccf(*align(rx, ry), k)[0] for k in LAGS]
        xa, ya = align(x, y); n = len(xa)
        xr, yr = align(rx, ry)
        pk = lambda v: LAGS[int(np.nanargmax(v))] if np.isfinite(np.nanmax(v)) else None
        ll.append({"name": name, "lags": LAGS, "raw": [r3(v) for v in raw], "resid": [r3(v) for v in res],
                   "peak_raw": pk(raw), "peak_resid": pk(res), "max_raw": r3(np.nanmax(raw)), "max_resid": r3(np.nanmax(res)),
                   "crit_raw": r3(crit(xa, ya, n)), "crit_resid": r3(crit(xr, yr, len(xr))) if len(xr) > 24 else None, "n": n})
    out["lead_lag"] = ll

    # B. position in the chain relative to world final demand
    POS = [("World chip-making equipment exports", ("G", "equip", 0)),
           ("Malaysia: equipment and wafer imports", ("M", "equip", 0)),
           ("Malaysia: chip imports", ("M", "chips", 0)),
           ("World chip exports", ("G", "chips", 0)),
           ("Malaysia: chip exports", ("X", "chips", 0)),
           ("Malaysia: component exports", ("X", "comp", 0)),
           ("Malaysia: final-goods exports", ("X", "final", 0)),
           ("World final-goods exports (computers, phones)", ("G", "final", 0))]
    pos = []
    if gfinal is not None:
        L = list(range(-12, 13))
        for name, key in POS:
            if key not in g:
                continue
            x, y = align(g[key], gfinal)
            cs = [ccf(x, y, k)[0] for k in L]
            j = int(np.nanargmax(cs))
            pos.append({"name": name, "lead": L[j], "corr": r3(cs[j]), "corr0": r3(ccf(x, y, 0)[0]),
                        "relvol": r3(x.std() / y.std()), "crit": r3(crit(x, y, len(x)))})
    out["position"] = pos

    # C. links: chip imports by source x chip exports by destination (residual growth)
    links = {"sources": [NAME[s] for s in SRC], "dests": [NAME[d] for d in DST], "periods": {}}
    R = {k: resid(v, gchip) for k, v in g.items() if k[1] == "chips" and k[0] in ("M", "X")}
    for lab, lo, hi in [("All years", "2000-01", "2100-12")] + PERIODS:
        C, LG, N, CR = [], [], [], []
        for s in SRC:
            rowc, rowl, rown, rowk = [], [], [], []
            for d in DST:
                a, b = R.get(("M", "chips", s)), R.get(("X", "chips", d))
                if a is None or b is None:
                    rowc.append(None); rowl.append(None); rown.append(0); rowk.append(None); continue
                x, y = align(window(a, lo, hi), window(b, lo, hi))
                best = (np.nan, None)
                for k in range(0, 4):
                    c, _ = ccf(x, y, k)
                    if np.isfinite(c) and (not np.isfinite(best[0]) or c > best[0]):
                        best = (c, k)
                rowc.append(r3(best[0])); rowl.append(best[1]); rown.append(len(x))
                rowk.append(r3(crit(x, y, len(x))) if len(x) >= 24 else None)
            C.append(rowc); LG.append(rowl); N.append(rown); CR.append(rowk)
        links["periods"][lab] = {"corr": C, "lag": LG, "n": N, "crit": CR}
    out["links"] = links

    # D. rolling 36-month correlations
    W = 36
    roll = []
    def rolling(name, x, y, k=0):
        x, y = align(x, y.shift(-k))
        rc = x.rolling(W).corr(y).dropna()
        roll.append({"name": name, "points": [[str(p), r3(v)] for p, v in rc.items() if np.isfinite(v)]})
    if gchip is not None and ("X", "chips", 0) in g:
        rolling("Malaysia's chip exports with the world chip cycle", g[("X", "chips", 0)], gchip)
    for name, a, b in pairs[1:3]:
        if a in R and b in R:
            lag = next((p["peak_resid"] for p in ll if p["name"] == name), 0) or 0
            rolling(name + " (residual)", R[a], R[b], max(0, min(lag, 3)))
    out["rolling"] = {"window": W, "series": roll}

    # E. chip types: Malaysia's exports by type against the world cycle for that type
    types = []
    for st, lab in [("logic", "Processors and controllers (logic)"), ("memory", "Memory"), ("analog", "Amplifiers (analog)"), ("otheric", "Other integrated circuits")]:
        k = ("X", st, 0)
        if k not in g or gchip is None:
            continue
        x, c = align(g[k], gchip)
        own = g.get(("G", st, 0))
        row = {"name": lab, "corr_chip": r3(ccf(x, c, 0)[0]), "relvol": r3(x.std() / c.std())}
        if own is not None:
            xo, o = align(g[k], own)
            row["corr_own"] = r3(ccf(xo, o, 0)[0])
        types.append(row)
    if ("X", "logic", 0) in g and ("X", "memory", 0) in g:
        x, y = align(g[("X", "logic", 0)], g[("X", "memory", 0)])
        out["logic_memory_corr"] = r3(ccf(x, y, 0)[0])
    out["types"] = types

    # F. robustness: quantities instead of values (integrated circuits by type, units)
    Q = series(M, G, "qty")
    qc = []
    for st in ("logic", "memory", "analog"):
        a, b = Q.get(("M", st, 0)), Q.get(("X", st, 0))
        if a is None or b is None or a.notna().sum() < 48:
            continue
        x, y = align(growth(a), growth(b))
        cs = [ccf(x, y, k)[0] for k in LAGS]
        xv, yv = align(g[("M", st, 0)], g[("X", st, 0)])
        cv = [ccf(xv, yv, k)[0] for k in LAGS]
        if np.isfinite(np.nanmax(cs)) and np.isfinite(np.nanmax(cv)):
            qc.append({"type": st, "peak_qty": LAGS[int(np.nanargmax(cs))], "max_qty": r3(np.nanmax(cs)),
                       "peak_value": LAGS[int(np.nanargmax(cv))], "max_value": r3(np.nanmax(cv))})
    out["qty_check"] = qc

    # G. growth lines for display (derived growth rates, %)
    lines = []
    for name, key in [("World chip cycle", ("G", "chips", 0)), ("Malaysia: chip imports", ("M", "chips", 0)),
                      ("Malaysia: chip exports", ("X", "chips", 0)), ("World final goods", ("G", "final", 0))]:
        if key in g:
            s = g[key].dropna()
            lines.append({"name": name, "points": [[str(p), round(100 * float(v), 1)] for p, v in s.items()]})
    out["growth"] = lines

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), indent=1, allow_nan=False)
    print("lead-lag:", [(p["name"][:30], p["peak_raw"], p["max_raw"], p["peak_resid"], p["max_resid"]) for p in ll])
    print("position:", [(p["name"][:30], p["lead"], p["relvol"]) for p in pos])
    print("wrote", OUT)


if __name__ == "__main__":
    main()
