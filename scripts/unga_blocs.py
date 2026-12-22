# Geopolitical blocs for the ~50 economies in the semiconductor trade panel, from voting in
# the UN General Assembly.
#
# Source: Bailey, Strezhnev and Voeten, United Nations General Assembly Voting Data
# (Harvard Dataverse, doi:10.7910/DVN/LEJUQZ): ideal-point estimates and dyadic agreement
# scores by year. Used only if the dataset carries a CC0 waiver (as SEASC does).
#
# Method
#  - Ideal points place each country on one dimension of foreign-policy preferences
#    (roughly, alignment with the US-led liberal order); they are comparable across years.
#  - Relative position p = (IP_i - IP_China) / (IP_US - IP_China), averaged over each period:
#    p = 0 votes like China, p = 1 like the United States.
#  - Blocs: "US-aligned" if p >= 2/3, "China-aligned" if p <= 1/3, "Non-aligned" in between.
#    A cross-check clusters the agreement matrix (average linkage, 3 clusters).
#  - Taiwan and Hong Kong do not vote: Hong Kong is placed with China; Taiwan is placed with the
#    US-aligned group by assumption (flagged in the output).
# Output: data/analysis/unga_blocs.json
import csv, io, json, os, re, sys, urllib.request
from collections import defaultdict
from datetime import date
import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "data", "analysis", "unga_blocs.json")
COW = {"MYS": 820, "SGP": 830, "THA": 800, "IDN": 850, "PHL": 840, "VNM": 816, "KHM": 811, "CHN": 710, "JPN": 740, "KOR": 732,
       "IND": 750, "USA": 2, "CAN": 20, "MEX": 70, "BRA": 140, "CRI": 94, "CHL": 155, "ARG": 160, "DEU": 255, "FRA": 220, "ITA": 325,
       "NLD": 210, "BEL": 211, "IRL": 205, "GBR": 200, "ESP": 230, "POL": 290, "CZE": 316, "HUN": 310, "AUT": 305, "CHE": 225,
       "SWE": 380, "FIN": 375, "DNK": 390, "SVK": 317, "ROU": 360, "MLT": 338, "NOR": 385, "PRT": 235, "ISR": 666, "TUR": 640,
       "ARE": 696, "SAU": 670, "MAR": 600, "ZAF": 560, "AUS": 900, "NZL": 920, "RUS": 365}
ISO_OF = {v: k for k, v in COW.items()}
PERIODS = [("2010–14", 2010, 2014), ("2015–19", 2015, 2019), ("2020 on", 2020, 2100)]
API = "https://dataverse.harvard.edu/api"
UA = {"User-Agent": "myecons-bot"}


def get(url, timeout=900):
    import time
    for attempt in range(6):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()
        except Exception as e:
            print(f"  {e}; retry {attempt + 1}"); time.sleep(20 * (attempt + 1))
    sys.exit("Dataverse not reachable.")


def fetch(fid):
    raw = get(f"{API}/access/datafile/{fid}?format=original")
    if raw[:2] == b"\x1f\x8b":
        import gzip; raw = gzip.decompress(raw)
    txt = raw.decode("utf-8", "ignore")
    dl = "\t" if txt.split("\n", 1)[0].count("\t") > txt.split("\n", 1)[0].count(",") else ","
    rd = csv.DictReader(io.StringIO(txt), delimiter=dl)
    return rd, {c.lower().strip('"'): c for c in rd.fieldnames}


def main():
    meta = json.loads(get(API + "/datasets/:persistentId/?persistentId=doi:10.7910/DVN/LEJUQZ", 120))
    v = meta["data"]["latestVersion"]
    lic = (v.get("license") or {}).get("name") or v.get("termsOfUse") or ""
    print("Dataverse version", v.get("versionNumber"), v.get("releaseTime"), "licence:", lic)
    if "CC0" not in lic:
        sys.exit("Licence is not CC0; not using it.")
    files = [(f["dataFile"]["id"], f["dataFile"].get("filename", "")) for f in v.get("files", [])]
    print("files:", [f[1] for f in files])
    ip_f = sorted([f for f in files if re.search(r"ideal", f[1], re.I) and not re.search(r"pdf|codebook", f[1], re.I)], key=lambda f: f[1])
    ag_f = sorted([f for f in files if re.search(r"agreement", f[1], re.I) and not re.search(r"pdf|codebook", f[1], re.I)], key=lambda f: f[1])
    if not ip_f or not ag_f:
        sys.exit("Ideal-point or agreement file not found.")

    # ideal points
    rd, cols = fetch(ip_f[-1][0])
    print("ideal points:", ip_f[-1][1], rd.fieldnames)
    cc = cols.get("ccode"); cy = cols.get("year") or cols.get("session")
    cip = next((cols[k] for k in cols if k.startswith("idealpointall")), None) or next((cols[k] for k in cols if "idealpoint" in k and "fp" not in k), None)
    ip = defaultdict(dict)
    for r in rd:
        try:
            c, y, x = int(float(r[cc])), int(float(r[cy])), float(r[cip])
        except (TypeError, ValueError):
            continue
        if y < 1946:  # session number, not year
            y = y + 1945
        if c in ISO_OF and y >= 2010:
            ip[ISO_OF[c]][y] = x
    years = sorted({y for d in ip.values() for y in d})
    print("ideal-point years", years[0], years[-1])

    # agreement scores
    rd, cols = fetch(ag_f[-1][0])
    print("agreement:", ag_f[-1][1], rd.fieldnames)
    c1, c2, cy, ca = cols.get("ccode1"), cols.get("ccode2"), cols.get("year"), cols.get("agree")
    agree = defaultdict(list)
    for r in rd:
        try:
            a, b, y, g = int(float(r[c1])), int(float(r[c2])), int(float(r[cy])), float(r[ca])
        except (TypeError, ValueError):
            continue
        if a in ISO_OF and b in ISO_OF and y >= 2010:
            agree[(ISO_OF[a], ISO_OF[b], y)].append(g)
    isos = sorted(COW)
    out = {"updated": date.today().isoformat(), "source": "Bailey, Strezhnev and Voeten, United Nations General Assembly Voting Data, Harvard Dataverse (doi:10.7910/DVN/LEJUQZ), " + ip_f[-1][1],
           "years": [years[0], years[-1]], "rule": "Relative position p = (ideal point − China's) ÷ (US's − China's), averaged over the period; US-aligned p ≥ 2/3, China-aligned p ≤ 1/3, otherwise non-aligned.",
           "assumed": {"HKG": "China-aligned (part of China; does not vote separately)", "TWN": "US-aligned (not a UN member; placed by assumption)"},
           "periods": {}}
    for lab, lo, hi in PERIODS:
        ys = [y for y in years if lo <= y <= hi]
        if not ys:
            continue
        mean_ip = {c: np.mean([ip[c][y] for y in ys if y in ip[c]]) for c in isos if any(y in ip[c] for y in ys)}
        us, cn = mean_ip["USA"], mean_ip["CHN"]
        rows = {}
        for c, x in mean_ip.items():
            p = (x - cn) / (us - cn)
            ag_us = np.mean([g for y in ys for g in agree.get((c, "USA", y), []) + agree.get(("USA", c, y), [])] or [np.nan])
            ag_cn = np.mean([g for y in ys for g in agree.get((c, "CHN", y), []) + agree.get(("CHN", c, y), [])] or [np.nan])
            bloc = "US-aligned" if p >= 2 / 3 else "China-aligned" if p <= 1 / 3 else "Non-aligned"
            rows[c] = {"ideal": round(float(x), 3), "p": round(float(p), 3), "agree_usa": None if np.isnan(ag_us) else round(float(ag_us), 3),
                       "agree_chn": None if np.isnan(ag_cn) else round(float(ag_cn), 3), "bloc": bloc}
        # cross-check: average-linkage clustering of the agreement matrix
        try:
            from scipy.cluster.hierarchy import linkage, fcluster
            from scipy.spatial.distance import squareform
            ks = sorted(rows)
            M = np.ones((len(ks), len(ks)))
            for i, a in enumerate(ks):
                for j, b in enumerate(ks):
                    if i != j:
                        gs = [g for y in ys for g in agree.get((a, b, y), []) + agree.get((b, a, y), [])]
                        M[i, j] = np.mean(gs) if gs else 0.5
            D = 1 - (M + M.T) / 2
            np.fill_diagonal(D, 0)
            cl = fcluster(linkage(squareform(D, checks=False), "average"), 3, "maxclust")
            for k, c in zip(ks, cl):
                rows[k]["cluster"] = int(c)
        except Exception as e:
            print("clustering skipped:", e)
        rows["HKG"] = {**rows["CHN"], "bloc": "China-aligned", "assumed": True}
        rows["TWN"] = {"ideal": None, "p": None, "agree_usa": None, "agree_chn": None, "bloc": "US-aligned", "assumed": True}
        out["periods"][lab] = rows
        for b in ("US-aligned", "Non-aligned", "China-aligned"):
            print(lab, b, sorted([k for k, r in rows.items() if r["bloc"] == b], key=lambda k: -(rows[k]["p"] or 0)))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), indent=1)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
