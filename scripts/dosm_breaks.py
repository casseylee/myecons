"""Structural-break tests on MyEcons's own DOSM monthly and quarterly series.

Method adapted from SEASC's high-frequency break tests (casseylee/scsea-dashboard, scripts/hf_breaks.py), applied
here to DOSM data at their native frequency (monthly where published, so breaks are dated to the month):
1. Seasonal adjustment of log levels with robust STL when a Kruskal-Wallis test finds stable seasonality (1%).
2. Tested variable: period-on-period % change (100 x change in log), or the level for rates (unemployment,
   participation).
3. One-off shocks (e.g. the 2020 lockdowns) are removed first: observations more than 4 robust SDs from the
   centred rolling median, at most 5% of observations.
4. Bai-Perron multiple breaks in the mean by global least squares, sequential supF(l+1|l) with Newey-West
   variances against Bai-Perron 5% critical values; minimum regime 24 months or 8 quarters; 95% intervals (Bai 1997).
5. End-of-sample test (after Andrews 2003): do the latest 3 and 6 months (2 and 4 quarters) depart from the
   current regime?
Reads data/series.csv; writes data/analysis/dosm_breaks.json. Flags for analysts, not findings.
"""
import json, math, os, warnings
from datetime import date

import numpy as np
import pandas as pd
from scipy import stats
from statsmodels.tsa.seasonal import STL

warnings.filterwarnings("ignore")
ROOT = os.path.join(os.path.dirname(__file__), "..")
MIN_SEG = 24
MAX_BREAKS = 5
SEQ_CV = [9.63, 11.14, 12.16, 12.83, 13.45]
CI_Q = 11.03
SEAS_P = 0.01
OUT_Z = 4.0
OUT_WIN = 9
OUT_MAX = 0.05

# id in series.csv -> (label, tested as, unit shown)
SERIES = {
    "gdp_real_q": ("Real GDP", "growth", "q/q % change, seasonally adjusted"),
    "ipi_m": ("Industrial production", "growth", "m/m % change, seasonally adjusted"),
    "exports_m": ("Gross exports", "growth", "m/m % change, seasonally adjusted"),
    "imports_m": ("Gross imports", "growth", "m/m % change, seasonally adjusted"),
    "cpi_m": ("Consumer prices", "growth", "m/m % change, seasonally adjusted"),
    "u_rate_m": ("Unemployment rate", "level", "% of labour force"),
    "p_rate_m": ("Labour force participation rate", "level", "% of working-age population"),
}

def pidx(p):
    """Period string -> (freq, integer index)."""
    y = int(p[:4])
    if "Q" in p:
        return "Q", y * 4 + int(p[-1]) - 1
    return "M", y * 12 + int(p[5:7]) - 1


def plab(freq, i):
    return f"{i // 4}-Q{i % 4 + 1}" if freq == "Q" else f"{i // 12}-{i % 12 + 1:02d}"


def contiguous(idx, vals, max_gap=2):
    """Longest run with gaps of at most max_gap periods, linearly interpolated."""
    order = np.argsort(idx)
    idx, vals = np.asarray(idx)[order], np.asarray(vals, float)[order]
    runs, s = [], 0
    for k in range(1, len(idx) + 1):
        if k == len(idx) or idx[k] - idx[k - 1] > max_gap + 1:
            runs.append((s, k)); s = k
    a, b = max(runs, key=lambda r: idx[r[1] - 1] - idx[r[0]])
    full = np.arange(idx[a], idx[b - 1] + 1)
    return full, np.interp(full, idx[a:b], vals[a:b])


# ------------------------------------------------------------------ seasonality
def kw_seasonal(x, period, start):
    """Kruskal-Wallis p-value for differences in the period-on-period change by season."""
    d = np.diff(x)
    seas = (np.arange(1, len(x)) + start) % period
    groups = [d[seas == s] for s in range(period) if (seas == s).sum() >= 3]
    if len(groups) < period:
        return None
    try:
        return float(stats.kruskal(*groups).pvalue)
    except ValueError:
        return None


def adjust(x, period, start):
    """Return (adjusted series, info)."""
    p0 = kw_seasonal(x, period, start)
    info = {"kw_p_raw": None if p0 is None else round(p0, 4), "adjusted": False}
    if p0 is None or p0 >= SEAS_P or len(x) < 3 * period:
        return x, info
    # STL seasonal window: 7 years by default; if seasonality is left over, try slower-moving patterns (shorter windows can absorb shocks such as COVID-19 into the seasonal factor)
    for win in (7, 11, 15):
        xa = x - STL(x, period=period, seasonal=win, robust=True).fit().seasonal
        p1 = kw_seasonal(xa, period, start)
        if p1 is None or p1 >= SEAS_P:
            break
    info.update(adjusted=True, stl_window=win, kw_p_adj=None if p1 is None else round(p1, 4),
                residual_seasonality=bool(p1 is not None and p1 < SEAS_P))
    return xa, info


# ------------------------------------------------------------------ one-off shocks
def one_offs(y):
    """Additive outliers in growth: quarters far from the centred rolling median. Returns (cleaned y, list).
    A one-off shock is a "level shift" if, a year on, the cumulative deviation from the local median still
    has the same sign and is at least half the initial deviation (the lost or gained level was not made up);
    otherwise "reversed"."""
    n, w = len(y), OUT_WIN // 2
    med = np.array([np.median(y[max(0, i - w): i + w + 1]) for i in range(n)])
    dev = y - med
    sd = 1.4826 * np.median(np.abs(dev - np.median(dev)))
    if sd <= 0:
        return y.copy(), []
    z = dev / sd
    cand = [i for i in np.argsort(-np.abs(z)) if abs(z[i]) > OUT_Z][: max(1, int(OUT_MAX * n))]
    yc, out = y.copy(), []
    for i in cand:
        yc[i] = med[i]
    # consecutive flagged quarters form one episode (e.g. the COVID-19 fall and rebound in 2020-Q2 and Q3)
    eps, cur = [], []
    for i in sorted(cand):
        if cur and i != cur[-1] + 1:
            eps.append(cur); cur = []
        cur.append(i)
    if cur:
        eps.append(cur)
    for e in eps:
        a, b = e[0], e[-1]
        size = float(dev[a: b + 1].sum())
        peak = max(e, key=lambda i: abs(z[i]))
        cum = float(np.sum(y[a: b + 5] - med[a: b + 5])) if b + 4 < n else None
        kind = None if cum is None else ("level shift" if cum * size > 0 and abs(cum) >= 0.5 * abs(size) else "reversed")
        out.append({"i": int(a), "j": int(b), "size": round(size, 2), "z": round(float(z[peak]), 1),
                    "cum4": None if cum is None else round(cum, 2), "kind": kind})
    return yc, out


# ------------------------------------------------------------------ Bai-Perron in the mean
def nw_lrv(e):
    e = np.asarray(e) - np.mean(e)
    n = len(e)
    L = int(math.floor(4 * (n / 100) ** (2 / 9)))
    v = float(e @ e) / n
    for l in range(1, L + 1):
        v += 2 * (1 - l / (L + 1)) * float(e[l:] @ e[:-l]) / n
    return max(v, 1e-12)


def seg_ssr(c1, c2, i, j):
    n = j - i
    s = c1[j] - c1[i]
    return (c2[j] - c2[i]) - s * s / n


def dp_breaks(y, mmax, h):
    n = len(y)
    c1 = np.concatenate([[0], np.cumsum(y)]); c2 = np.concatenate([[0], np.cumsum(y * y)])
    V = [np.full(n + 1, np.inf)]
    for j in range(h, n + 1):
        V[0][j] = seg_ssr(c1, c2, 0, j)
    P = [None]
    sol = {0: []}
    for m in range(1, mmax + 1):
        Vm, Pm = np.full(n + 1, np.inf), np.zeros(n + 1, int)
        for j in range((m + 1) * h, n + 1):
            best, bk = np.inf, -1
            for k in range(m * h, j - h + 1):
                v = V[m - 1][k] + seg_ssr(c1, c2, k, j)
                if v < best:
                    best, bk = v, k
            Vm[j], Pm[j] = best, bk
        V.append(Vm); P.append(Pm)
        if not np.isfinite(Vm[n]):
            break
        bks, j = [], n
        for mm in range(m, 0, -1):
            j = P[mm][j]; bks.append(j)
        sol[m] = sorted(bks)
    return sol


def supf_segment(y, h):
    """HAC supF for one break in the mean of y; returns (stat, position)."""
    n = len(y)
    best, pos = 0.0, None
    for k in range(h, n - h + 1):
        a, b = y[:k], y[k:]
        e = np.concatenate([a - a.mean(), b - b.mean()])
        w = nw_lrv(e)
        f = (a.mean() - b.mean()) ** 2 / (w * (1 / len(a) + 1 / len(b)))
        if f > best:
            best, pos = f, k
    return best, pos


def bai_perron(y, h=MIN_SEG, mmax=MAX_BREAKS):
    n = len(y)
    mmax = min(mmax, n // h - 1)
    if mmax < 1:
        return [], []
    sol = dp_breaks(y, mmax, h)
    seq, chosen = [], 0
    for l in range(0, mmax):
        bounds = [0] + sol.get(l, []) + [n]
        stat = 0.0
        for a, b in zip(bounds[:-1], bounds[1:]):
            if b - a >= 2 * h:
                stat = max(stat, supf_segment(y[a:b], h)[0])
        seq.append(round(stat, 2))
        if stat > SEQ_CV[l] and (l + 1) in sol:
            chosen = l + 1
        else:
            break
    return sol.get(chosen, []), seq


def regimes(y, bks):
    bounds = [0] + list(bks) + [len(y)]
    return [(a, b, float(np.mean(y[a:b]))) for a, b in zip(bounds[:-1], bounds[1:])]


def ci(y, bks):
    out = []
    reg = regimes(y, bks)
    for j, k in enumerate(bks):
        a, _, m1 = reg[j]; _, b, m2 = reg[j + 1]
        e = np.concatenate([y[a:k] - m1, y[k:b] - m2])
        half = int(math.ceil(CI_Q * nw_lrv(e) / max((m2 - m1) ** 2, 1e-12)))
        out.append((max(a + 1, k - half), min(b - 1, k + half)))
    return out


def end_test(y, m, h=MIN_SEG):
    """Deviation of the last m obs from the current regime vs all earlier m-windows."""
    n = len(y)
    if n - m < 3 * h:
        return None
    base = y[: n - m]
    bks, _ = bai_perron(base, h)
    reg = regimes(base, bks)
    mu = reg[-1][2]
    e = np.concatenate([base[a:b] - mm for a, b, mm in reg])
    s = float(np.sum(y[n - m:] - mu))
    ref = np.array([abs(e[j:j + m].sum()) for j in range(0, n - 2 * m + 1)])
    p = (1 + int((ref >= abs(s)).sum())) / (1 + len(ref))
    return {"m": m, "dev": round(s / m, 3), "regime_mean": round(mu, 3), "p": round(p, 3)}


# ------------------------------------------------------------------ main

def run(sid, label, how, unit, rows):
    freq = rows.freq.iloc[0]
    per = 12 if freq == "M" else 4
    h = MIN_SEG if freq == "M" else 8
    idx = [pidx(p)[1] for p in rows.period]
    full, v = contiguous(idx, rows.value.astype(float).values)
    start = int(full[0])
    if how == "growth":
        x = np.log(v)
        xa, sa = adjust(x, per, start % per)
        y = np.diff(xa) * 100
        full = full[1:]
    else:
        xa, sa = adjust(v, per, start % per)
        y = xa
    if len(y) < 3 * h:
        return None
    yc, outs = one_offs(y) if how == "growth" else (y.copy(), [])
    bks, seq = bai_perron(yc, h)
    reg = regimes(yc, bks)
    cis = ci(yc, bks)
    ends = [e for e in (end_test(yc, m, h) for m in ((3, 6) if freq == "M" else (2, 4))) if e]
    lab = lambda i: plab(freq, int(full[i]))
    return {"id": sid, "label": label, "unit": unit, "freq": freq, "tested": how, "first": lab(0), "last": lab(len(full) - 1), "n": int(len(y)),
            "seasonal": sa, "seq_supf": seq,
            "breaks": [{"date": lab(k), "ci": [lab(a), lab(b)], "before": round(reg[j][2], 3), "after": round(reg[j + 1][2], 3)} for j, (k, (a, b)) in enumerate(zip(bks, cis))],
            "regimes": [{"from": lab(a), "to": lab(b - 1), "mean": round(m, 3)} for a, b, m in reg],
            "one_offs": [{"date": lab(o["i"]), "end": lab(o["j"]), "z": o["z"], "kind": o["kind"]} for o in outs],
            "end": ends,
            "series": [[lab(i), round(float(y[i]), 3)] for i in range(len(y))]}


def main():
    s = pd.read_csv(os.path.join(ROOT, "data", "series.csv"), dtype={"period": str})
    s = s[s.geo == "MYS"]
    out = []
    for sid, (label, how, unit) in SERIES.items():
        rows = s[s.indicator == sid].sort_values("period")
        if len(rows) < (40 if rows.freq.iloc[0] == "Q" else 60) if len(rows) else True:
            print("skip", sid, len(rows)); continue
        r = run(sid, label, how, unit, rows)
        if r:
            out.append(r)
            print(sid, r["first"], r["last"], "breaks:", [b["date"] for b in r["breaks"]], "end:", [(e["m"], e["p"]) for e in r["end"]])
    os.makedirs(os.path.join(ROOT, "data", "analysis"), exist_ok=True)
    json.dump({"generated": date.today().isoformat(), "method": "Adapted from SEASC hf_breaks.py; see script header.",
               "min_seg": {"M": MIN_SEG, "Q": 8}, "series": out},
              open(os.path.join(ROOT, "data", "analysis", "dosm_breaks.json"), "w"), separators=(",", ":"), allow_nan=False)


if __name__ == "__main__":
    main()
