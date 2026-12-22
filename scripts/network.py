# Social network analysis of the semiconductor trade web, with Malaysia in focus,
# under two classifications:
#   HS  - the four stages of the semiconductor chain (equipment and wafers, chips,
#         boards and components, computers and phones), plus their sum;
#   BEC - Broad Economic Categories Rev.4, all goods by end use: parts and components
#         (42 + 53, the standard measure of production-network trade), capital goods,
#         consumption goods, industrial supplies.
#
# Nodes are ~50 economies; directed edges are bilateral flows (exporter -> importer),
# importer-reported where available, otherwise exporter-reported (always for Taiwan).
# For each layer and year:
#   - network: density and reciprocity of links above 0.01% of the layer's total, weighted
#     clustering, concentration of export and import strength (HHI), communities and modularity;
#   - nodes: export and import strength shares, PageRank (import and export side), HITS hub
#     and authority scores, weighted betweenness (distance = 1/weight), weighted clustering,
#     community (Louvain), k-core of the backbone;
#   - backbone: edges kept by the disparity filter (Serrano, Boguna and Vespignani 2009, alpha 0.05).
# Input: the annual Comtrade cache (fetch_comtrade_annual.py). Output: data/analysis/network.json
# with derived statistics only (shares, scores, ranks; edge weights as shares of the layer total).
import glob, json, os
from datetime import date
import numpy as np
import pandas as pd
import networkx as nx

ROOT = os.path.join(os.path.dirname(__file__), "..")
ACACHE = os.environ.get("COMTRADE_A_CACHE", os.path.join(ROOT, ".cache", "comtrade_a"))
OUT = os.path.join(ROOT, "data", "analysis", "network.json")

from fetch_comtrade_annual import COUNTRIES  # noqa: E402
from gravity import NAMES  # noqa: E402

HS_LAYERS = {"hs_equip": ("Equipment and wafers", ["8486", "381800"]), "hs_chips": ("Chips", ["8541", "8542"]),
             "hs_comp": ("Boards and components", ["8534", "8473"]), "hs_final": ("Computers and phones", ["8471", "8517"]),
             "hs_all": ("Whole semiconductor chain", ["8486", "381800", "8541", "8542", "8534", "8473", "8471", "8517"])}
BEC_LAYERS = {"bec_parts": ("Parts and components (BEC 42, 53)", ["42", "53"]),
              "bec_capital": ("Capital goods (BEC 41, 521)", ["41", "521"]),
              "bec_consumption": ("Consumption goods (BEC 112, 122, 522, 61–63)", ["112", "122", "522", "61", "62", "63"]),
              "bec_supplies": ("Industrial supplies (BEC 111, 121, 21, 22)", ["111", "121", "21", "22"]),
              "bec_all": ("All goods (BEC total)", ["111", "112", "121", "122", "21", "22", "31", "321", "322", "41", "42", "51", "521", "522", "53", "61", "62", "63", "7"])}
REGION = {**{c: "Southeast Asia" for c in ["MYS", "SGP", "THA", "IDN", "PHL", "VNM", "KHM"]},
          **{c: "East Asia" for c in ["CHN", "HKG", "TWN", "JPN", "KOR"]}, "IND": "South Asia",
          **{c: "Americas" for c in ["USA", "CAN", "MEX", "BRA", "CRI", "CHL", "ARG"]},
          **{c: "Europe" for c in ["DEU", "FRA", "ITA", "NLD", "BEL", "IRL", "GBR", "ESP", "POL", "CZE", "HUN", "AUT", "CHE", "SWE", "FIN", "DNK", "SVK", "ROU", "MLT", "NOR", "PRT", "RUS"]},
          **{c: "Middle East and Africa" for c in ["ISR", "TUR", "ARE", "SAU", "MAR", "ZAF"]}, "AUS": "Oceania", "NZL": "Oceania"}
THRESH = 1e-4          # link exists if flow >= 0.01% of the layer's total that year
ALPHA = 0.05           # disparity filter significance
FOCUS = ["MYS", "SGP", "THA", "VNM", "PHL", "IDN", "CHN", "TWN", "KOR", "JPN", "USA", "MEX", "IND", "DEU", "NLD", "HKG"]


def load(suffix):
    rows = []
    for f in glob.glob(f"{ACACHE}/*.json"):
        is_bec = f.endswith("_bec.json")
        if is_bec != (suffix == "_bec"):
            continue
        d = json.load(open(f))
        rows += [(d["iso"], *r) for r in d["rows"]]
    df = pd.DataFrame(rows, columns=["rep", "year", "flow", "partner", "cmd", "value"])
    df["partner"] = df.partner.map(COUNTRIES)
    return df.dropna(subset=["partner"])


def flows(df, codes):
    """Bilateral flows exporter -> importer for a set of codes: importer-reported where the importer
    reported that year, otherwise exporter-reported."""
    d = df[df.cmd.isin(codes)]
    m = d[d.flow == "M"].groupby(["rep", "partner", "year"]).value.sum().rename("v_m").reset_index().rename(columns={"rep": "imp", "partner": "exp"})
    x = d[d.flow == "X"].groupby(["rep", "partner", "year"]).value.sum().rename("v_x").reset_index().rename(columns={"rep": "exp", "partner": "imp"})
    rep = set(map(tuple, df[df.flow == "M"][["rep", "year"]].drop_duplicates().values))
    f = m.merge(x, how="outer", on=["exp", "imp", "year"])
    use_m = np.array([(i, y) in rep for i, y in zip(f.imp, f.year)])
    f["value"] = np.where(use_m, f.v_m.fillna(0), f.v_x)
    f = f[(f.exp != f.imp) & f.value.notna() & (f.value > 0)]
    return f[["exp", "imp", "year", "value"]]


def disparity(G):
    keep = set()
    for n in G:
        for kind, edges in (("out", G.out_edges(n, data="weight")), ("in", G.in_edges(n, data="weight"))):
            edges = list(edges)
            k = len(edges)
            if k <= 1:
                keep |= {(u, v) for u, v, _ in edges}
                continue
            s = sum(w for _, _, w in edges)
            for u, v, w in edges:
                if (1 - w / s) ** (k - 1) < ALPHA:
                    keep.add((u, v))
    return keep


def hhi(vals):
    v = np.array([x for x in vals if x > 0], float)
    if v.sum() == 0:
        return np.nan
    p = v / v.sum()
    return float((p ** 2).sum())


def r(v, d=4):
    return None if v is None or not np.isfinite(v) else round(float(v), d)


def analyse(f, year):
    d = f[f.year == year]
    tot = d.value.sum()
    if tot <= 0 or d.exp.nunique() < 20:
        return None
    G = nx.DiGraph()
    G.add_nodes_from(set(COUNTRIES.values()))
    for e, i, v in d[["exp", "imp", "value"]].itertuples(index=False):
        G.add_edge(e, i, weight=v / tot)
    n = G.number_of_nodes()
    B = nx.DiGraph([(u, v) for u, v, w in G.edges(data="weight") if w >= THRESH])
    B.add_nodes_from(G)
    U = nx.Graph()
    for u, v, w in G.edges(data="weight"):
        U.add_edge(u, v, weight=U[u][v]["weight"] + w if U.has_edge(u, v) else w)
    outs = dict(G.out_degree(weight="weight")); ins = dict(G.in_degree(weight="weight"))
    pr_imp = nx.pagerank(G, weight="weight", max_iter=500)
    pr_exp = nx.pagerank(G.reverse(copy=True), weight="weight", max_iter=500)
    try:
        hubs, auth = nx.hits(G, max_iter=1000, normalized=True)
    except Exception:
        hubs, auth = {k: np.nan for k in G}, {k: np.nan for k in G}
    H = nx.DiGraph()
    for u, v, w in G.edges(data="weight"):
        H.add_edge(u, v, dist=1 / w)
    H.add_nodes_from(G)
    btw = nx.betweenness_centrality(H, weight="dist", normalized=True)
    clus = nx.clustering(U, weight="weight")
    comms = nx.community.louvain_communities(U, weight="weight", seed=1, resolution=1.0)
    comms = sorted(comms, key=lambda c: -sum(outs[x] + ins[x] for x in c))
    cid = {x: i for i, c in enumerate(comms) for x in c}
    mod = nx.community.modularity(U, comms, weight="weight")
    bb = disparity(G)
    BB = nx.Graph([(u, v) for u, v in bb]); BB.add_nodes_from(G)
    core = nx.core_number(BB)
    net = {"density": r(B.number_of_edges() / (n * (n - 1))), "reciprocity": r(nx.reciprocity(B)),
           "clustering": r(np.mean(list(clus.values()))), "hhi_exp": r(hhi(outs.values())), "hhi_imp": r(hhi(ins.values())),
           "communities": len(comms), "modularity": r(mod), "backbone_edges": len(bb)}
    nodes = {k: {"out": r(outs.get(k, 0), 5), "in": r(ins.get(k, 0), 5), "pr_imp": r(pr_imp.get(k)), "pr_exp": r(pr_exp.get(k)),
                 "hub": r(hubs.get(k)), "auth": r(auth.get(k)), "btw": r(btw.get(k)), "clus": r(clus.get(k, 0)),
                 "comm": cid.get(k), "core": core.get(k)} for k in G}
    edges = sorted([(u, v, G[u][v]["weight"]) for u, v in bb], key=lambda e: -e[2])
    return net, nodes, [[u, v, round(w, 5)] for u, v, w in edges[:120]], [sorted(c) for c in comms]


def layout(f):
    """One layout for all layers and years: force-directed on the latest whole-chain trade,
    so the same economy sits in the same place in every view."""
    y = f.year.max()
    d = f[f.year == y]
    U = nx.Graph()
    U.add_nodes_from(set(COUNTRIES.values()))
    tot = d.value.sum()
    for e, i, v in d[["exp", "imp", "value"]].itertuples(index=False):
        w = v / tot
        U.add_edge(e, i, weight=U[e][i]["weight"] + w if U.has_edge(e, i) else w)
    pos = nx.spring_layout(U, weight="weight", seed=7, k=0.6, iterations=300)
    # spread the dense core: radial square-root transform around the trade-weighted centre
    st = {k: sum(w for _, _, w in U.edges(k, data="weight")) for k in U}
    cx = sum(pos[k][0] * st[k] for k in U) / sum(st.values()); cy = sum(pos[k][1] * st[k] for k in U) / sum(st.values())
    rmax = max(np.hypot(p[0] - cx, p[1] - cy) for p in pos.values())
    for k, p in pos.items():
        dx, dy = p[0] - cx, p[1] - cy; rr = np.hypot(dx, dy)
        if rr > 0:
            f = np.sqrt(rr / rmax) * rmax / rr
            pos[k] = (cx + dx * f, cy + dy * f)
    xs = np.array([p[0] for p in pos.values()]); ys = np.array([p[1] for p in pos.values()])
    return {k: [round(float((p[0] - xs.min()) / (xs.max() - xs.min())), 4), round(float((p[1] - ys.min()) / (ys.max() - ys.min())), 4)] for k, p in pos.items()}


def main():
    hs, bec = load(""), load("_bec")
    if hs.empty:
        print("No annual Comtrade data; keeping previous output"); return
    out = {"updated": date.today().isoformat(), "names": NAMES, "region": REGION, "focus": FOCUS, "threshold": THRESH, "alpha": ALPHA,
           "layers": {}, "classification": {}, "net": {}, "nodes": {}, "edges": {}, "communities": {}}
    f_all = flows(hs, HS_LAYERS["hs_all"][1])
    out["layout"] = layout(f_all)
    for cl, layers, df in (("HS", HS_LAYERS, hs), ("BEC", BEC_LAYERS, bec)):
        if df.empty:
            print(f"No {cl} data"); continue
        for key, (name, codes) in layers.items():
            f = flows(df, codes)
            if f.empty:
                continue
            years = sorted(f.year.unique())
            # drop the latest year if too few importers have reported it
            rep_share = df[df.flow == "M"].groupby("year").rep.nunique()
            years = [y for y in years if rep_share.get(y, 0) >= 0.7 * rep_share.max()]
            out["layers"][key] = name; out["classification"][key] = cl
            out["net"][key], out["nodes"][key], out["edges"][key], out["communities"][key] = {}, {}, {}, {}
            for y in years:
                res = analyse(f, y)
                if res is None:
                    continue
                net, nodes, edges, comms = res
                out["net"][key][int(y)] = net
                out["nodes"][key][int(y)] = nodes
                out["communities"][key][int(y)] = comms
                if y in (years[0], 2015, 2019, 2022) or y == years[-1]:
                    out["edges"][key][int(y)] = edges
            ly = max(out["nodes"][key]) if out["nodes"][key] else None
            if ly:
                m = out["nodes"][key][ly]["MYS"]
                rank = sorted(out["nodes"][key][ly], key=lambda k: -(out["nodes"][key][ly][k]["pr_exp"] or 0)).index("MYS") + 1
                print(f"{key} {years[0]}-{ly}: MYS out {m['out']}, PR_exp rank {rank}, hub {m['hub']}, btw {m['btw']}, comm {[c for c in out['communities'][key][ly] if 'MYS' in c][0][:8]}")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), separators=(",", ":"), allow_nan=False)
    print("wrote", OUT, os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main()
