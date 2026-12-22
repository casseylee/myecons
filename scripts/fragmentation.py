# Is the semiconductor trade network fragmenting along geopolitical lines?
#
# Three definitions of blocs, applied to the annual chip-chain trade panel (~50 economies):
#   UN  - UN General Assembly voting (unga_blocs.py, 2020 onwards): "Western" (score >= 0.25: the US,
#         Israel and allies; Taiwan by assumption) against "Global South" (score < 0.25, incl. China).
#   TECH - technology alignment, December 2026: Pax Silica (signatories, EU members through the EU,
#         Taiwan as participant), WAICO (incl. China and Hong Kong), and economies in neither.
#   USCN - the US against China and Hong Kong only.
# Membership is fixed at its latest state and applied to all years ("ex-post blocs"): the question is
# whether economies that ended up on opposite sides trade progressively less with each other.
#
# Tests, for each stage and the whole chain:
#   1. Shares: share of trade among the panel that crosses bloc lines, by year.
#   2. Gravity event study (the test used by Gopinath and others, 2025): PPML of
#      X_eit = exp(sum_y b_y Between_ei 1[t=y] + FE_et + FE_it + FE_ei), base year 2017, SEs by pair.
#      b_y < 0 means between-bloc trade fell relative to within-bloc trade after allowing for each
#      economy's overall trade in that year and each pair's normal level.
#   3. Pooled: Between x (2019-21) and Between x (2022 on), against 2010-18.
#   4. Connectors: for Southeast Asian economies and Mexico, the share of chip-chain inputs bought
#      from China and Hong Kong, and the share of chip-chain output sold to Pax Silica economies.
# Output: data/analysis/fragmentation.json (estimates and shares only).
import json, os
from datetime import date
import numpy as np
import pandas as pd
import pyfixest as pf

from gravity import load_panel, NAMES, STAGES

ROOT = os.path.join(os.path.dirname(__file__), "..")
BLOCS = os.path.join(ROOT, "data", "analysis", "unga_blocs.json")
OUT = os.path.join(ROOT, "data", "analysis", "fragmentation.json")
BASE = 2017
INPUTS = ["equip", "chips", "comp"]
OUTPUTS = ["chips", "comp", "final"]
CONNECTORS = ["MYS", "VNM", "THA", "SGP", "PHL", "IDN", "MEX", "IND"]


def bloc_maps():
    b = json.load(open(BLOCS))
    per = list(b["periods"])[-1]
    rows = b["periods"][per]
    un = {}
    for c, r in rows.items():
        un[c] = "Western" if (r.get("p") is not None and r["p"] >= 0.25) or c == "TWN" else "Global South"
    g = b["groupings"]
    tech = {c: ("Pax Silica" if v.get("pax_silica") else "WAICO" if v.get("waico") else "Neither") for c, v in g.items()}
    uscn = {c: ("United States" if c == "USA" else "China and Hong Kong" if c in ("CHN", "HKG") else "Others") for c in g}
    return {"UN": un, "TECH": tech, "USCN": uscn}, per, b


def pair_types(p, m, name):
    e, i = p.exp.map(m), p.imp.map(m)
    if name == "UN":
        return {"between": (e != i).astype(int)}
    if name == "USCN":
        return {"between": (((e == "United States") & (i == "China and Hong Kong")) | ((i == "United States") & (e == "China and Hong Kong"))).astype(int)}
    s = lambda a, b: (((e == a) & (i == b)) | ((e == b) & (i == a))).astype(int)
    return {"pax_waico": s("Pax Silica", "WAICO"), "pax_neither": s("Pax Silica", "Neither"), "waico_neither": s("WAICO", "Neither")}


def r(v, d=4):
    return None if v is None or not np.isfinite(v) else round(float(v), d)


def main():
    if not os.path.exists(BLOCS):
        print("No bloc file; run unga_blocs.py first"); return
    maps, per, braw = bloc_maps()
    p, years = load_panel()
    if p.empty:
        print("No annual data; keeping previous output"); return
    last = max(y for y in years if (p[p.year == y].source == "importer").mean() > 0.5)
    p = p[p.year <= last].copy()
    p["pair"] = p.exp + "_" + p.imp
    p["exp_year"] = p.exp + "_" + p.year.astype(str)
    p["imp_year"] = p.imp + "_" + p.year.astype(str)
    stages = dict(STAGES)
    allp = p.groupby(["exp", "imp", "year", "pair", "exp_year", "imp_year"], as_index=False).value.sum()
    allp["stage"] = "all"
    data = {**{s: p[p.stage == s] for s in stages}, "all": allp}
    stage_names = {**{k: v[0] for k, v in stages.items()}, "all": "Whole semiconductor chain"}
    out = {"updated": date.today().isoformat(), "years": [int(years[0]), int(last)], "base": BASE, "stages": stage_names, "names": NAMES,
           "un_period": per, "un_source": braw["source"], "blocs": {k: v for k, v in maps.items()},
           "definitions": {"UN": "UN General Assembly voting, " + per + ": Western (alignment score of at least 0.25 on a 0 = China, 1 = US scale; Taiwan by assumption) against Global South.",
                           "TECH": "Technology alignment, December 2026: Pax Silica (US-led; signatories, EU members through the EU, Taiwan as participant), WAICO (China-led; incl. Hong Kong), and economies in neither.",
                           "USCN": "The United States against China and Hong Kong."},
           "shares": {}, "event": {}, "pooled": {}, "connectors": {}}
    for dname, m in maps.items():
        out["shares"][dname], out["event"][dname], out["pooled"][dname] = {}, {}, {}
        for s, d in data.items():
            d = d.copy()
            pt = pair_types(d, m, dname)
            # 1. shares of panel trade by pair type
            tot = d.groupby("year").value.sum()
            sh = {}
            for k, v in pt.items():
                x = d[v.values == 1].groupby("year").value.sum().reindex(tot.index).fillna(0)
                sh[k] = [[int(y), r(100 * x[y] / tot[y], 3)] for y in tot.index]
            out["shares"][dname][s] = sh
            # 2. event study
            d = d[d.groupby("pair").value.transform("sum") > 0]
            terms, keys = [], []
            for k, v in pt.items():
                v = v.loc[d.index]
                for y in sorted(d.year.unique()):
                    if y == BASE:
                        continue
                    nm = f"{k}_{y}"
                    d[nm] = (v.values * (d.year.values == y)).astype(int)
                    if d[nm].sum() > 0:
                        terms.append(nm); keys.append((k, int(y)))
            try:
                fit = pf.fepois(f"value ~ {' + '.join(terms)} | exp_year + imp_year + pair", data=d, vcov={"CRV1": "pair"})
                t = fit.tidy()
                ev = {}
                for nm, (k, y) in zip(terms, keys):
                    if nm in t.index and np.isfinite(t.loc[nm, "Estimate"]):
                        ev.setdefault(k, []).append([y, r(t.loc[nm, "Estimate"]), r(t.loc[nm, "Std. Error"])])
                for k in ev:
                    ev[k].append([BASE, 0.0, 0.0]); ev[k].sort()
                out["event"][dname][s] = ev
            except Exception as e:
                print(dname, s, "event study failed:", e)
            # 3. pooled
            pterms = []
            for k, v in pt.items():
                v = v.loc[d.index].values
                for lab, lo, hi in (("2019_21", 2019, 2021), ("2022_on", 2022, 9999)):
                    nm = f"{k}_x_{lab}"
                    d[nm] = (v * ((d.year.values >= lo) & (d.year.values <= hi))).astype(int)
                    if d[nm].sum() > 0:
                        pterms.append(nm)
            try:
                fit = pf.fepois(f"value ~ {' + '.join(pterms)} | exp_year + imp_year + pair", data=d, vcov={"CRV1": "pair"})
                t = fit.tidy()
                out["pooled"][dname][s] = {nm: {"b": r(t.loc[nm, "Estimate"]), "se": r(t.loc[nm, "Std. Error"]), "p": r(t.loc[nm, "Pr(>|t|)"]),
                                                "pct": r(100 * (np.exp(t.loc[nm, "Estimate"]) - 1), 1)} for nm in pterms if nm in t.index}
                print(dname, s, {k: (v["pct"], v["p"]) for k, v in out["pooled"][dname][s].items()})
            except Exception as e:
                print(dname, s, "pooled failed:", e)
    # 4. connectors
    tech = maps["TECH"]
    for c in CONNECTORS:
        imp = p[(p.imp == c) & p.stage.isin(INPUTS)].groupby(["year", "exp"]).value.sum().unstack(fill_value=0)
        exp = p[(p.exp == c) & p.stage.isin(OUTPUTS)].groupby(["year", "imp"]).value.sum().unstack(fill_value=0)
        if imp.empty or exp.empty:
            continue
        cn = imp[[x for x in ("CHN", "HKG") if x in imp.columns]].sum(axis=1) / imp.sum(axis=1)
        pax = exp[[x for x in exp.columns if tech.get(x) == "Pax Silica"]].sum(axis=1) / exp.sum(axis=1)
        us = exp[[x for x in ("USA",) if x in exp.columns]].sum(axis=1) / exp.sum(axis=1)
        out["connectors"][c] = {"name": NAMES[c], "tech": tech.get(c), "un": maps["UN"].get(c),
                                "inputs_from_china": [[int(y), r(100 * v, 1)] for y, v in cn.items()],
                                "outputs_to_pax": [[int(y), r(100 * v, 1)] for y, v in pax.items()],
                                "outputs_to_us": [[int(y), r(100 * v, 1)] for y, v in us.items()]}
        print("connector", c, "inputs from China", out["connectors"][c]["inputs_from_china"][-1], "to Pax", out["connectors"][c]["outputs_to_pax"][-1])
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), separators=(",", ":"), allow_nan=False)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
