# AI hardware through Malaysia (Semiconductors tab).
#
# No trade code says "AI", so this module follows the products AI hardware travels in,
# stage by stage, and uses three techniques to sharpen the proxies:
#   - growth over a 2021 baseline (before the AI build-out),
#   - unit values (AI servers and accelerators cost far more per unit than ordinary ones),
#   - mirror data (what partners report importing from Malaysia against what Malaysia
#     reports exporting to them), plus a before/after test around Malaysia's July 2025
#     permit requirement for US-origin high-performance AI chips.
#
# Input: the monthly Comtrade cache (fetch_comtrade_monthly.py). Output:
# data/analysis/ai_hardware.json with derived statistics only (indices, shares, ratios,
# unit values); trade values themselves are not published.
import glob, json, os
from datetime import date
import numpy as np
import pandas as pd

ROOT = os.path.join(os.path.dirname(__file__), "..")
CACHE = os.environ.get("COMTRADE_CACHE", os.path.join(ROOT, ".cache", "comtrade_m"))
OUT = os.path.join(ROOT, "data", "analysis", "ai_hardware.json")

NAME = {0: "World", 490: "Taiwan", 156: "China", 344: "Hong Kong", 702: "Singapore", 842: "United States",
        392: "Japan", 410: "Korea", 704: "Vietnam", 764: "Thailand", 608: "Philippines", 276: "Germany",
        528: "Netherlands", 372: "Ireland", 484: "Mexico", 699: "India"}
STAGES = [("logic", "Processors and accelerators", ["854231"], "HS 854231: CPUs, GPUs, AI accelerators and microcontrollers, shipped as chips"),
          ("hbm", "Memory, incl. high-bandwidth memory", ["854232"], "HS 854232"),
          ("boards", "Accelerator boards and computer parts", ["847330"], "HS 847330: GPU and accelerator modules are often declared here"),
          ("servers", "Servers and processing units", ["847150", "847180"], "HS 847150 and 847180"),
          ("network", "Data-centre networking", ["851762"], "HS 851762: switches and routers"),
          ("power", "Power conversion", ["8504"], "HS 8504: transformers, converters, UPS"),
          ("cooling", "Cooling", ["8415"], "HS 8415: air-conditioning and chillers")]
BASE = 2021
PERMIT = "2025-07"


def load():
    M, R = [], []
    for f in sorted(glob.glob(f"{CACHE}/*.json")):
        d = json.load(open(f))
        if d.get("v", 1) < 2:
            continue
        p = pd.Period(f"{d['period'][:4]}-{d['period'][4:]}", "M")
        M += [(p, *(r + [None] * (7 - len(r)))[:7]) for r in d["mys"]]
        R += [(p, *(r + [None] * (7 - len(r)))[:7]) for r in d.get("mirror", [])]
    cols = ["period", "rep", "flow", "partner", "cmd", "value", "qty", "kg"]
    return pd.DataFrame(M, columns=cols), pd.DataFrame(R, columns=cols)


def r3(v, d=3):
    return None if v is None or not np.isfinite(v) else round(float(v), d)


def main():
    M, R = load()
    if M.empty or not M.cmd.isin(["847150", "847330"]).any():
        print("No AI-hardware codes in the cache yet; keeping previous output"); return
    idx = pd.period_range(M.period.min(), M.period.max(), freq="M")
    last = M.period.max()
    lo12 = last - 11

    def ser(flow, codes, partner=0, field="value", df=None):
        df = M if df is None else df
        sub = df[(df.flow == flow) & df.cmd.isin(codes) & (df.partner == partner)]
        return sub.groupby("period")[field].sum(min_count=1).reindex(idx)

    def rest(flow, codes, excl):
        w = ser(flow, codes, 0)
        for p in excl:
            w = w - ser(flow, codes, p).fillna(0)
        return w

    def yr(s, y):
        v = s[(s.index.year == y)]
        return v.sum() if v.notna().sum() >= 10 else np.nan

    def l12(s):
        v = s[s.index >= lo12]
        return v.sum() if v.notna().sum() >= 10 else np.nan

    out = {"updated": date.today().isoformat(), "span": [str(M.period.min()), str(last)], "latest12": [str(lo12), str(last)],
           "base_year": BASE, "permit": PERMIT, "stages": [{"id": k, "name": n, "codes": c, "note": t} for k, n, c, t in STAGES]}

    # a. 12-month sums indexed to the base year, and multiples
    idxs, mult = [], []
    for k, n, codes, _ in STAGES:
        for fl, fn in (("M", "imports"), ("X", "exports")):
            s = ser(fl, codes)
            r12 = s.rolling(12, min_periods=10).sum() * 12 / s.rolling(12, min_periods=10).count()
            b = yr(s, BASE)
            if not np.isfinite(b) or b <= 0:
                continue
            ix = (100 * r12 / b).dropna()
            ix = ix[ix.index >= pd.Period(f"{BASE - 5}-12", "M")]
            idxs.append({"stage": k, "flow": fn, "points": [[str(p), r3(v, 1)] for p, v in ix.items()]})
            mult.append({"stage": k, "flow": fn, "multiple": r3(l12(s) / b, 2)})
    out["index"] = idxs
    out["multiples"] = mult


    # c. partner shares, base year against latest 12 months
    shares = []
    for k in ("logic", "boards", "servers", "hbm"):
        codes = next(c for i, _, c, _ in STAGES if i == k)
        for fl, fn in (("M", "imports"), ("X", "exports")):
            w0, w1 = yr(ser(fl, codes), BASE), l12(ser(fl, codes))
            if not (np.isfinite(w0) and np.isfinite(w1)) or w0 <= 0 or w1 <= 0:
                continue
            rows = []
            for p in NAME:
                if p == 0:
                    continue
                s = ser(fl, codes, p)
                a, b = yr(s, BASE), l12(s)
                a = 0 if not np.isfinite(a) else a; b = 0 if not np.isfinite(b) else b
                rows.append({"partner": NAME[p], "base": r3(100 * a / w0, 1), "latest": r3(100 * b / w1, 1)})
            rows = sorted(rows, key=lambda r: -(r["latest"] or 0))
            top = rows[:7]
            top.append({"partner": "All others", "base": r3(100 - sum(r["base"] or 0 for r in top), 1), "latest": r3(100 - sum(r["latest"] or 0 for r in top), 1)})
            shares.append({"stage": k, "flow": fn, "rows": top})
    out["shares"] = shares

    # d. unit values (US$ per unit, 12-month)
    uv = []
    def unitv(name, flow, codes, partner):
        v, q = ser(flow, codes, partner), ser(flow, codes, partner, "qty")
        ok = v.notna() & q.notna() & (q > 0)
        vv, qq = v.where(ok), q.where(ok)
        u = (vv.rolling(12, min_periods=9).sum() / qq.rolling(12, min_periods=9).sum()).dropna()
        b = vv[vv.index.year == BASE].sum() / qq[qq.index.year == BASE].sum() if ok[ok.index.year == BASE].sum() >= 9 else np.nan
        if len(u) >= 24:
            d = 0 if u.mean() > 100 else 2
            uv.append({"name": name, "points": [[str(p), r3(x, d)] for p, x in u.items()], "base": r3(b, d), "latest": r3(u.iloc[-1], d)})
    for nm, fl, p in [("Server exports to the US", "X", 842), ("Server exports to China", "X", 156), ("Server exports to Singapore", "X", 702),
                      ("Server exports, all destinations", "X", 0), ("Server imports from Taiwan", "M", 490), ("Server imports, all sources", "M", 0)]:
        unitv(nm, fl, ["847150"], p)
    uv_chip = []
    keep = uv; uv = uv_chip
    for nm, fl, p in [("Processor exports to the US", "X", 842), ("Processor exports, all destinations", "X", 0),
                      ("Processor imports from Taiwan", "M", 490), ("Processor imports, all sources", "M", 0)]:
        unitv(nm, fl, ["854231"], p)
    uv = keep
    out["unit_values"] = {"servers": uv, "processors": uv_chip}

    # e. pass-through or stay: net imports as % of two-way trade (12-month sums)
    stay = []
    for k in ("servers", "boards", "logic", "network", "power", "cooling"):
        codes = next(c for i, _, c, _ in STAGES if i == k)
        m12 = ser("M", codes).rolling(12, min_periods=10).sum(); x12 = ser("X", codes).rolling(12, min_periods=10).sum()
        r = (100 * (m12 - x12) / (m12 + x12)).dropna()
        r = r[r.index >= pd.Period(f"{BASE - 5}-12", "M")]
        if len(r):
            stay.append({"stage": k, "points": [[str(p), r3(v, 1)] for p, v in r.items()], "latest": r3(r.iloc[-1], 1),
                         "base": r3(r[r.index == pd.Period(f"{BASE}-12", "M")].mean(), 1)})
    out["retained"] = stay

    # f. mirror ratios: partner-reported imports from Malaysia / Malaysia-reported exports to partner
    mir = {"partners": [], "stages": ["logic", "hbm", "boards", "servers"], "latest": [], "annual": []}
    if not R.empty:
        reps = sorted(R.rep.unique(), key=lambda r: list(NAME).index(r) if r in NAME else 99)
        mir["partners"] = [NAME.get(r, str(r)) for r in reps]
        cov = {}
        for r in reps:
            pr = R[R.rep == r]
            cov[NAME.get(r, str(r))] = [str(pr.period.min()), str(pr.period.max()), int(pr.period.nunique())]
        print("mirror coverage:", cov)
        mir["coverage"] = cov
        for r in reps:
            row = []
            rl = R[R.rep == r].period.max(); rl0 = rl - 11
            for k in mir["stages"]:
                codes = next(c for i, _, c, _ in STAGES if i == k)
                pm = R[(R.rep == r) & R.cmd.isin(codes)].groupby("period").value.sum().reindex(idx)
                mx = ser("X", codes, int(r))
                wa = pm[(pm.index >= rl0) & (pm.index <= rl)]; wb = mx[(mx.index >= rl0) & (mx.index <= rl)]
                a = wa.sum() if wa.notna().sum() >= 8 else np.nan
                b = wb.sum() if wb.notna().sum() >= 8 else np.nan
                row.append(r3(a / b, 2) if np.isfinite(a) and np.isfinite(b) and b > 0 else None)
                if k in ("servers", "logic"):
                    pts = []
                    for y in range(2015, last.year + 1):
                        a, b = yr(pm, y), yr(mx, y)
                        if np.isfinite(a) and np.isfinite(b) and b > 0:
                            pts.append([y, r3(a / b, 2)])
                    if pts:
                        mir["annual"].append({"partner": NAME.get(r, str(r)), "stage": k, "points": pts})
            mir["latest"].append(row)
    out["mirror"] = mir

    # g. July 2025 permit: before/after, China + Hong Kong against all other destinations
    pre0, pre1 = pd.Period("2024-07", "M"), pd.Period("2025-06", "M")
    post0 = pd.Period("2025-08", "M"); post1 = min(last, post0 + 11)
    ev = []
    lines = []
    for k in ("servers", "logic", "boards"):
        codes = next(c for i, _, c, _ in STAGES if i == k)
        ch = ser("X", codes, 156).fillna(0) + ser("X", codes, 344).fillna(0)
        ot = rest("X", codes, [156, 344])
        def chg(s):
            a = s[(s.index >= pre0) & (s.index <= pre1)]; b = s[(s.index >= post0) & (s.index <= post1)]
            if a.notna().sum() < 9 or b.notna().sum() < 3 or a.mean() <= 0 or b.mean() <= 0:
                return None
            return float(np.log(b.mean() / a.mean()))
        c1, c2 = chg(ch), chg(ot)
        mirror_cn = None
        if not R.empty:
            pm = R[(R.rep == 156) & R.cmd.isin(codes)].groupby("period").value.sum().reindex(idx)
            mirror_cn = chg(pm)
        if c1 is not None and c2 is not None:
            ev.append({"stage": k, "china_hk": r3(100 * (np.exp(c1) - 1), 1), "others": r3(100 * (np.exp(c2) - 1), 1),
                       "diff_logpts": r3(100 * (c1 - c2), 1), "china_reported": r3(100 * (np.exp(mirror_cn) - 1), 1) if mirror_cn is not None else None,
                       "pre": [str(pre0), str(pre1)], "post": [str(post0), str(post1)]})
        for nm, s in (("China and Hong Kong", ch), ("All other destinations", ot)):
            base = s[(s.index >= pre0) & (s.index <= pre1)].mean()
            if base and base > 0:
                v = (100 * s.rolling(3, min_periods=2).mean() / base)
                v = v[v.index >= pd.Period("2023-01", "M")].dropna()
                lines.append({"stage": k, "name": nm, "points": [[str(p), r3(x, 1)] for p, x in v.items()]})
    out["permit_test"] = {"results": ev, "lines": lines}

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), indent=1, allow_nan=False)
    print("multiples:", [(m["stage"], m["flow"], m["multiple"]) for m in mult])
    print("unit values:", [(u["name"], u["base"], u["latest"]) for u in out["unit_values"]["servers"] + out["unit_values"]["processors"]])
    print("retained:", [(r["stage"], r["base"], r["latest"]) for r in stay])
    print("mirror:", mir["partners"], mir["latest"])
    print("permit:", ev)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
