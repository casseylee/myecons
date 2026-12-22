# Gravity analysis of the semiconductor trade network, with Malaysia in focus.
#
# Data: annual bilateral UN Comtrade trade among ~50 economies, 2010 onwards, for four
# stages of the chain (fetch_comtrade_annual.py), CEPII GeoDist distances and ties,
# and hand-coded trade agreements and policy events. Malaysia's monthly trade
# (fetch_comtrade_monthly.py) feeds a monthly event study.
#
# Estimation: PPML (Santos Silva & Tenreyro 2006) with high-dimensional fixed effects
# (pyfixest), following Yotov, Piermartini, Monteiro & Larch (2016), An Advanced Guide to
# Trade Policy Analysis: The Structural Gravity Model (WTO/UNCTAD).
#   A. Covariates: X_eit = exp(b ln dist + ties + agreements + FE_et + FE_it), SEs clustered by pair.
#   B. Structural: X_eit = exp(policies + FE_et + FE_it + FE_ei), SEs clustered by pair.
#   C. Malaysia's links against the gravity benchmark: actual / predicted from A, latest 3 years.
#   D. Hubs: exporter-year fixed effects from A (supply capacity net of geography), as shares of the sample.
#   E. Monthly event study of Malaysia's exports and imports by partner group.
# Output: data/analysis/gravity.json (estimates only; no trade values).
import glob, io, json, os, urllib.request, zipfile
from datetime import date
import numpy as np
import pandas as pd
import pyfixest as pf

ROOT = os.path.join(os.path.dirname(__file__), "..")
ACACHE = os.environ.get("COMTRADE_A_CACHE", os.path.join(ROOT, ".cache", "comtrade_a"))
MCACHE = os.environ.get("COMTRADE_CACHE", os.path.join(ROOT, ".cache", "comtrade_m"))
GEO = os.path.join(ROOT, "data", "gravity", "geodist.csv")
OUT = os.path.join(ROOT, "data", "analysis", "gravity.json")

from fetch_comtrade_annual import COUNTRIES  # noqa: E402
ISO = COUNTRIES
NAMES = {"MYS": "Malaysia", "SGP": "Singapore", "THA": "Thailand", "IDN": "Indonesia", "PHL": "Philippines", "VNM": "Vietnam",
         "KHM": "Cambodia", "CHN": "China", "HKG": "Hong Kong", "TWN": "Taiwan", "JPN": "Japan", "KOR": "Korea", "IND": "India",
         "USA": "United States", "CAN": "Canada", "MEX": "Mexico", "BRA": "Brazil", "CRI": "Costa Rica", "CHL": "Chile", "ARG": "Argentina",
         "DEU": "Germany", "FRA": "France", "ITA": "Italy", "NLD": "Netherlands", "BEL": "Belgium", "IRL": "Ireland", "GBR": "United Kingdom",
         "ESP": "Spain", "POL": "Poland", "CZE": "Czechia", "HUN": "Hungary", "AUT": "Austria", "CHE": "Switzerland", "SWE": "Sweden",
         "FIN": "Finland", "DNK": "Denmark", "SVK": "Slovakia", "ROU": "Romania", "MLT": "Malta", "NOR": "Norway", "PRT": "Portugal",
         "ISR": "Israel", "TUR": "Turkey", "ARE": "UAE", "SAU": "Saudi Arabia", "MAR": "Morocco", "ZAF": "South Africa",
         "AUS": "Australia", "NZL": "New Zealand", "RUS": "Russia"}
STAGES = {"equip": ("Equipment and wafers", ["8486", "381800"]), "chips": ("Chips", ["8541", "8542"]),
          "comp": ("Boards and components", ["8534", "8473"]), "final": ("Computers and phones", ["8471", "8517"])}
MSTAGES = {"equip": ["381800", "8486"], "chips": ["8541", "8542"], "comp": ["8534", "8473"], "final": ["8471", "8517"]}

EU = ["DEU", "FRA", "ITA", "NLD", "BEL", "IRL", "ESP", "POL", "CZE", "HUN", "AUT", "SWE", "FIN", "DNK", "SVK", "ROU", "MLT", "PRT"]
ASEAN = ["MYS", "SGP", "THA", "IDN", "PHL", "VNM", "KHM"]
RCEP = {"AUS": 2022, "NZL": 2022, "CHN": 2022, "JPN": 2022, "KOR": 2022, "SGP": 2022, "THA": 2022, "VNM": 2022, "KHM": 2022,
        "MYS": 2022, "IDN": 2023, "PHL": 2023}
CPTPP = {"AUS": 2019, "CAN": 2019, "JPN": 2019, "MEX": 2019, "NZL": 2019, "SGP": 2019, "VNM": 2019, "CHL": 2023, "MYS": 2023, "GBR": 2025}
# Other agreements entering into force from 2010 among sample economies (side A, side B, first full year)
NEW_RTA = [(ASEAN, ["AUS", "NZL"], 2010), (ASEAN, ["IND"], 2011), (["IND"], ["KOR"], 2010), (["IND"], ["JPN"], 2011), (["IND"], ["MYS"], 2011),
           (EU + ["GBR"], ["KOR"], 2011), (["USA"], ["KOR"], 2012), (["KOR"], ["TUR"], 2013), (["CHN"], ["CHE"], 2014), (["AUS"], ["KOR"], 2015),
           (["AUS"], ["JPN"], 2015), (["CHN"], ["KOR"], 2016), (["CHN"], ["AUS"], 2016), (["CAN"], ["KOR"], 2015), (["KOR"], ["VNM"], 2016),
           (["KOR"], ["NZL"], 2016), (["MYS"], ["TUR"], 2015), (EU + ["GBR"], ["CAN"], 2018), (EU + ["GBR"], ["JPN"], 2019),
           (EU + ["GBR"], ["SGP"], 2020), (EU + ["GBR"], ["VNM"], 2021), (["HKG"], ASEAN, 2020), (["KOR"], ["ISR"], 2023),
           (["ARE"], ["IND"], 2022), (["AUS"], ["IND"], 2023), (["AUS", "NZL"], ["GBR"], 2023), (["KOR"], ["IDN"], 2023),
           (EU, ["NZL"], 2024), (["KOR"], ["PHL"], 2025), (["ARE"], ["ISR"], 2023), (["ARE"], ["TUR"], 2024)]
CONNECTORS = ["MYS", "VNM", "THA", "TWN", "MEX", "IND", "SGP", "PHL", "KOR"]


def geodist():
    if not os.path.exists(GEO):
        print("downloading CEPII GeoDist")
        raw = urllib.request.urlopen(urllib.request.Request("https://www.cepii.fr/distance/dist_cepii.dta", headers={"User-Agent": "myecons-bot"}), timeout=120).read()
        g = pd.read_stata(io.BytesIO(raw))
        g["iso_o"] = g.iso_o.replace({"ROM": "ROU"}); g["iso_d"] = g.iso_d.replace({"ROM": "ROU"})
        keep = set(ISO.values())
        g = g[g.iso_o.isin(keep) & g.iso_d.isin(keep)][["iso_o", "iso_d", "contig", "comlang_off", "colony", "dist", "distw"]]
        os.makedirs(os.path.dirname(GEO), exist_ok=True)
        g.to_csv(GEO, index=False)
    return pd.read_csv(GEO)


def load_panel():
    rows = []
    for f in glob.glob(f"{ACACHE}/*.json"):
        if f.endswith("_bec.json"):
            continue
        d = json.load(open(f))
        rows += [(d["iso"], *r) for r in d["rows"]]
    df = pd.DataFrame(rows, columns=["rep", "year", "flow", "partner", "cmd", "value"])
    df["partner"] = df.partner.map(ISO)
    df = df.dropna(subset=["partner"])
    st = {c: s for s, (_, cs) in STAGES.items() for c in cs}
    df["stage"] = df.cmd.map(st)
    df = df.dropna(subset=["stage"])
    imp = df[df.flow == "M"].groupby(["rep", "partner", "stage", "year"]).value.sum().reset_index()
    imp.columns = ["imp", "exp", "stage", "year", "v_m"]
    exp = df[df.flow == "X"].groupby(["rep", "partner", "stage", "year"]).value.sum().reset_index()
    exp.columns = ["exp", "imp", "stage", "year", "v_x"]
    reported = set(map(tuple, df[df.flow == "M"][["rep", "year"]].drop_duplicates().values))
    years = sorted(df.year.unique())
    isos = sorted(set(ISO.values()))
    grid = pd.MultiIndex.from_product([isos, isos, list(STAGES), years], names=["exp", "imp", "stage", "year"]).to_frame(index=False)
    grid = grid[grid.exp != grid.imp]
    p = grid.merge(imp, how="left", on=["exp", "imp", "stage", "year"]).merge(exp, how="left", on=["exp", "imp", "stage", "year"])
    rep_m = np.array([(i, y) in reported for i, y in zip(p.imp, p.year)])
    # importer-reported where the importer reported that year (missing = zero); else exporter-reported
    p["value"] = np.where(rep_m, p.v_m.fillna(0), p.v_x)
    p["source"] = np.where(rep_m, "importer", np.where(p.v_x.notna(), "exporter", "none"))
    p = p[p.value.notna()].copy()
    p["value"] = p.value / 1e6
    return p, years


def policies(p):
    y, e, i = p.year.values, p.exp.values, p.imp.values
    def both(d):
        a = np.array([d.get(x, 9999) for x in e]); b = np.array([d.get(x, 9999) for x in i])
        return (y >= np.maximum(a, b)).astype(int)
    p["rcep"] = both(RCEP); p["cptpp"] = both(CPTPP)
    rta = np.zeros(len(p), int)
    for A, B, yr in NEW_RTA:
        A, B = set(A), set(B)
        rta |= ((((np.isin(e, list(A)) & np.isin(i, list(B))) | (np.isin(e, list(B)) & np.isin(i, list(A)))) & (y >= yr))).astype(int)
    p["rta_new"] = rta
    p["brexit"] = (((e == "GBR") & np.isin(i, EU)) | (np.isin(e, EU) & (i == "GBR"))) & (y >= 2021)
    p["chn_usa"] = ((e == "CHN") & (i == "USA") & (y >= 2019)).astype(int)
    p["usa_chn"] = ((e == "USA") & (i == "CHN") & (y >= 2019)).astype(int)
    for c in CONNECTORS:
        p[f"to_usa_{c}"] = ((e == c) & (i == "USA") & (y >= 2019)).astype(int)
    for c in ["MYS", "VNM", "THA", "MEX"]:
        p[f"from_chn_{c}"] = ((e == "CHN") & (i == c) & (y >= 2019)).astype(int)
    p["export_controls"] = (np.isin(e, ["USA", "JPN", "NLD"]) & (i == "CHN") & (y >= 2023)).astype(int)
    p["mys_permit"] = ((e == "MYS") & np.isin(i, ["CHN", "HKG"]) & (y >= 2025)).astype(int)
    p["brexit"] = p.brexit.astype(int)
    return p


def tidy(fit, names):
    t = fit.tidy()
    out = {}
    for n in names:
        if n in t.index:
            r = t.loc[n]
            b, se, pv = float(r["Estimate"]), float(r["Std. Error"]), float(r["Pr(>|t|)"])
            if np.isfinite(b):
                out[n] = {"b": round(b, 4), "se": round(se, 4), "p": round(pv, 4), "pct": round(100 * (np.exp(b) - 1), 1)}
    return out


def drop_constant(df, vars_):
    return [v for v in vars_ if df[v].nunique() > 1 and df.loc[df.value > 0, v].sum() > 0]


def main():
    p, years = load_panel()
    if p.empty:
        print("No annual Comtrade data; keeping previous output"); return
    g = geodist()
    p = p.merge(g, how="left", left_on=["exp", "imp"], right_on=["iso_o", "iso_d"])
    p["ldist"] = np.log(p.distw.fillna(p.dist))
    p = policies(p)
    p["pair"] = p.exp + "_" + p.imp
    p["exp_year"] = p.exp + "_" + p.year.astype(str)
    p["imp_year"] = p.imp + "_" + p.year.astype(str)
    print(f"panel: {len(p)} obs, {p.exp.nunique()} economies, {years[0]}-{years[-1]}; sources {p.source.value_counts().to_dict()}")
    last = max(y for y in years if (p[p.year == y].source == "importer").mean() > 0.5)  # latest year most importers have reported
    p = p[p.year <= last]
    out = {"updated": date.today().isoformat(), "years": [int(years[0]), int(last)], "economies": int(p.exp.nunique()),
           "stages": {k: v[0] for k, v in STAGES.items()}, "names": NAMES,
           "method": "PPML with high-dimensional fixed effects (pyfixest); standard errors clustered by country pair. Flows are importer-reported where available, otherwise exporter-reported (always for imports into Taiwan, which does not report to Comtrade). Distances and ties from CEPII GeoDist (Mayer and Zignago 2011)."}

    A_VARS = ["ldist", "contig", "comlang_off", "colony", "rcep", "cptpp", "rta_new"]
    B_VARS = ["rcep", "cptpp", "rta_new", "brexit", "chn_usa", "usa_chn"] + [f"to_usa_{c}" for c in CONNECTORS] + \
             [f"from_chn_{c}" for c in ["MYS", "VNM", "THA", "MEX"]] + ["export_controls", "mys_permit"]
    resA, resB, excess, hubs = {}, {}, {}, {}
    for s in STAGES:
        d = p[(p.stage == s)].dropna(subset=["ldist"]).copy()
        # A: covariates
        va = drop_constant(d, A_VARS)
        fa = pf.fepois(f"value ~ {' + '.join(va)} | exp_year + imp_year", data=d, vcov={"CRV1": "pair"})
        resA[s] = {"coef": tidy(fa, va), "n": int(fa._N), "pseudo_r2": round(float(getattr(fa, "_pseudo_r2", np.nan) or np.nan), 3) if getattr(fa, "_pseudo_r2", None) is not None else None}
        # C: Malaysia against the benchmark, latest 3 years
        try:
            d["mu"] = np.asarray(fa.predict(newdata=d, type="response"), dtype=float)
        except Exception as e:
            print("predict(newdata) failed:", e)
            pr = np.asarray(fa.predict(), dtype=float)
            d["mu"] = pr if len(pr) == len(d) else np.nan
        w = d[(d.year > last - 3)]
        ex = []
        for role, col, other in (("exports", "exp", "imp"), ("imports", "imp", "exp")):
            m = w[w[col] == "MYS"].groupby(other)[["value", "mu"]].sum()
            m = m[m.mu > 0]
            m["ratio"] = m.value / m.mu
            m = m.sort_values("value", ascending=False).head(15)
            ex.append({"role": role, "rows": [{"partner": NAMES.get(k, k), "iso": k, "ratio": round(float(r.ratio), 3)} for k, r in m.iterrows()]})
        excess[s] = ex
        # B: structural with pair FE
        dd = d[d.groupby("pair").value.transform("sum") > 0]
        vb = drop_constant(dd, B_VARS)
        fb = pf.fepois(f"value ~ {' + '.join(vb)} | exp_year + imp_year + pair", data=dd, vcov={"CRV1": "pair"})
        resB[s] = {"coef": tidy(fb, vb), "n": int(fb._N)}
        # D: hubs from exporter-year fixed effects of model A (levels across exporters are not
        #    identified once pair fixed effects are added, so B is not used here)
        try:
            fe = fa.fixef()
            fe = fe[fe.variable == "exp_year"][["level", "coefficient"]].copy()
            fe[["iso", "year"]] = fe.level.str.rsplit("_", n=1, expand=True)
            fe["year"] = fe.year.astype(int)
            fe["w"] = np.exp(fe.coefficient - fe.groupby("year").coefficient.transform("max"))
            fe["share"] = 100 * fe.w / fe.groupby("year").w.transform("sum")
            focus = ["MYS", "SGP", "THA", "VNM", "PHL", "CHN", "TWN", "KOR", "JPN", "USA", "MEX", "IND", "DEU"]
            hubs[s] = [{"iso": c, "name": NAMES[c], "points": [[int(r.year), round(float(r.share), 2)] for r in fe[fe.iso == c].sort_values("year").itertuples()]} for c in focus if (fe.iso == c).any()]
        except Exception as e:
            print("fixef failed:", e)
        print(s, "A:", {k: v["b"] for k, v in resA[s]["coef"].items()})
        print(s, "B:", {k: (v["pct"], v["p"]) for k, v in resB[s]["coef"].items()})
    out["covariates"] = resA
    out["structural"] = resB
    out["excess"] = excess
    out["hubs"] = hubs

    # E: monthly event study, Malaysia's trade by partner group
    out["event"] = event_study()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), indent=1, allow_nan=False)
    print("wrote", OUT)


def event_study():
    rows = []
    for f in sorted(glob.glob(f"{MCACHE}/*.json")):
        d = json.load(open(f))
        per = d["period"]
        rows += [(per, r[1], r[2], r[3], r[4]) for r in d["mys"]]
    if not rows:
        return None
    m = pd.DataFrame(rows, columns=["period", "flow", "partner", "cmd", "value"])
    st = {c: s for s, cs in MSTAGES.items() for c in cs}
    m["stage"] = m.cmd.map(st)
    m = m[m.stage.notna() & (m.partner != 0)]
    m = m.groupby(["period", "flow", "partner", "stage"]).value.sum().reset_index()
    m["year"] = m.period.str[:4].astype(int)
    m["value"] = m.value / 1e6
    res = {}
    groups = {"exports": {"United States": [842], "China and Hong Kong": [156, 344], "Taiwan": [490]},
              "imports": {"China": [156], "United States": [842], "Taiwan": [490]}}
    base = 2017
    for flow, fl in (("exports", "X"), ("imports", "M")):
        d = m[m.flow == fl].copy()
        full = pd.MultiIndex.from_product([d.period.unique(), d.partner.unique(), d.stage.unique()], names=["period", "partner", "stage"]).to_frame(index=False)
        d = full.merge(d.drop(columns=["flow", "year"]), how="left").fillna({"value": 0})
        d["year"] = d.period.str[:4].astype(int)
        d["ps"] = d.partner.astype(str) + "_" + d.stage
        d["sm"] = d.stage + "_" + d.period
        yrs = sorted(y for y in d.year.unique() if y != base)
        terms, keys = [], []
        for gname, codes in groups[flow].items():
            gi = d.partner.isin(codes)
            for y in yrs:
                v = f"g{len(keys)}"
                d[v] = (gi & (d.year == y)).astype(int)
                terms.append(v); keys.append((gname, y))
        fit = pf.fepois(f"value ~ {' + '.join(terms)} | ps + sm", data=d, vcov={"CRV1": "ps"})
        t = fit.tidy()
        out = {}
        for v, (gname, y) in zip(terms, keys):
            if v in t.index:
                b, se = float(t.loc[v, "Estimate"]), float(t.loc[v, "Std. Error"])
                out.setdefault(gname, []).append([int(y), round(b, 4), round(se, 4)])
        for gname in out:
            out[gname].append([base, 0.0, 0.0]); out[gname].sort()
        res[flow] = out
        print("event", flow, {k: [(y, round(100 * (np.exp(b) - 1))) for y, b, _ in v[-4:]] for k, v in out.items()})
    res["base"] = base
    res["note"] = "PPML on Malaysia's monthly trade by partner and stage, with partner-by-stage and stage-by-month fixed effects; coefficients are the group's trade in each year relative to 2017, beyond what is common to all partners in that month."
    return res


if __name__ == "__main__":
    main()
