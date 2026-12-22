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


# Membership of the two rival AI and technology-supply-chain groupings (as of December 2026).
# Pax Silica: US State Department initiative, declaration signed from 12 Dec 2025 (state.gov/pax-silica);
# the EU signed as a bloc in June 2026; Taiwan endorsed the principles as a non-signatory participant.
# WAICO: World AI Cooperation Organization, founding agreement signed in Shanghai on 16 July 2026 by
# 29 countries (nine more signed later and are not all named in public sources).
PAX_SILICA = {"USA": "2025-12", "AUS": "2025-12", "JPN": "2025-12", "KOR": "2025-12", "GBR": "2025-12", "SGP": "2025-12", "ISR": "2025-12",
              "NLD": "2025-12", "QAT": "2026-01", "ARE": "2026", "IND": "2026-02", "SWE": "2026", "FIN": "2026", "PHL": "2026-04", "NOR": "2026",
              "ITA": "2026", "GRC": "2026", "ARG": "2026-06", "CHL": "2026-06", "CRI": "2026-06", "SLV": "2026-06", "DEU": "2026-06",
              "KAZ": "2026-06", "PAN": "2026-06", "PRY": "2026", "EU": "2026-06"}
WAICO = ["DZA", "BLR", "BRA", "KHM", "CMR", "CHN", "COG", "CUB", "ETH", "IDN", "KAZ", "KEN", "KGZ", "LAO", "LSO", "MYS", "MOZ", "MMR",
         "NIC", "OMN", "PAK", "RUS", "SEN", "SRB", "ZAF", "TJK", "UZB", "ZMB"]
EU_MEMBERS = ["DEU", "FRA", "ITA", "NLD", "BEL", "IRL", "ESP", "POL", "CZE", "HUN", "AUT", "SWE", "FIN", "DNK", "SVK", "ROU", "MLT", "PRT"]


def groupings():
    g = {}
    for c in list(COW) + ["TWN", "HKG"]:
        pax = "signatory" if c in PAX_SILICA else "via the EU" if c in EU_MEMBERS else "participant" if c == "TWN" else None
        g[c] = {"pax_silica": pax, "pax_since": PAX_SILICA.get(c) or (PAX_SILICA["EU"] if c in EU_MEMBERS else None),
                "waico": c in WAICO or c == "HKG"}
    return g


def get(url, timeout=900, tries=3):
    import time
    for attempt in range(tries):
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


REC = "https://digitallibrary.un.org/record/4060887"
VOTE = {"Y": 1.0, "YES": 1.0, "N": -1.0, "NO": -1.0, "A": 0.0, "ABSTAIN": 0.0, "ABSTENTION": 0.0}


def undl_agreement():
    """Agreement scores computed from the UN Digital Library's roll-call voting file
    (all recorded General Assembly votes): 1 = same vote, 0.5 = one abstains, 0 = opposite."""
    import gzip, tempfile
    ua = {"User-Agent": "Mozilla/5.0 (compatible; myecons-bot)"}
    try:
        html = urllib.request.urlopen(urllib.request.Request(REC, headers=ua), timeout=120).read().decode("utf-8", "ignore")
    except Exception as e:
        print("UN Digital Library page not reached:", e); html = ""
    links = sorted(set(re.findall(r'(?:https://digitallibrary\.un\.org)?/record/4060887/files/[^"\'?#\s<>]+\.csv', html)))
    print("record page:", len(html), "bytes;", len(links), "csv links")
    # the page lists the file with JavaScript; fall back to the latest known release (Oct 2026)
    url = ("https://digitallibrary.un.org" + links[-1]) if links and links[-1].startswith("/") else (links[-1] if links else REC + "/files/2026_10_15_votes_ga.csv")
    print("UNGA voting file:", url)
    try:
        resp = urllib.request.urlopen(urllib.request.Request(url, headers={**ua, "Accept": "text/csv,*/*"}), timeout=900)
        fd, tmp = tempfile.mkstemp(suffix=".csv")
        with os.fdopen(fd, "wb") as fh:
            while True:
                b = resp.read(1 << 20)
                if not b:
                    break
                fh.write(b)
    except Exception as e:
        print("download failed:", e); return None, None
    head = open(tmp, "rb").read(300)
    if head[:2] == b"\x1f\x8b":
        with gzip.open(tmp, "rb") as g, open(tmp + ".u", "wb") as o:
            o.write(g.read())
        tmp = tmp + ".u"
    if os.path.getsize(tmp) < 1_000_000 or b"<html" in open(tmp, "rb").read(300).lower():
        print("not a csv"); return None, None
    fh = open(tmp, encoding="utf-8-sig", errors="ignore", newline="")
    rd = csv.DictReader(fh)
    cols = {c.lower(): c for c in (rd.fieldnames or [])}
    print("columns:", rd.fieldnames)
    pick = lambda *names: next((cols[n] for n in names if n in cols), None)
    c_iso, c_vote, c_date, c_res = pick("ms_code", "iso3", "country_code"), pick("ms_vote", "vote"), pick("date", "vote_date"), pick("undl_id", "resolution", "rcid")
    if not all([c_iso, c_vote, c_date, c_res]):
        print("unexpected columns"); return None, None
    want = set(COW)
    votes = defaultdict(dict)
    for r in rd:
        iso = (r[c_iso] or "").strip().upper()
        if iso not in want:
            continue
        v = VOTE.get((r[c_vote] or "").strip().upper())
        m = re.search(r"(19|20)\d\d", r[c_date] or "")
        if v is None or not m or int(m.group(0)) < 2010:
            continue
        votes[(int(m.group(0)), r[c_res])][iso] = v
    agree = defaultdict(list)
    for (y, _), d in votes.items():
        ks = sorted(d)
        for i, a in enumerate(ks):
            for b in ks[i + 1:]:
                agree[(a, b, y)].append(1 - abs(d[a] - d[b]) / 2)
    agree = {k: [float(np.mean(v))] for k, v in agree.items() if len(v) >= 5}
    years = sorted({k[2] for k in agree})
    print("UN DL agreement years", years[0], years[-1], len(agree), "dyad-years")
    return agree, "UN Digital Library, General Assembly voting data (" + url.rsplit("/", 1)[-1] + ")"


def main():
    agree, src = undl_agreement()
    if agree:
        return build(agree, None, src)
    main_dataverse()


def main_dataverse():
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
    return build(agree, ip, "Bailey, Strezhnev and Voeten, United Nations General Assembly Voting Data, Harvard Dataverse (doi:10.7910/DVN/LEJUQZ), " + ip_f[-1][1])


def build(agree, ip, source):
    isos = sorted(COW)
    years = sorted({k[2] for k in agree})
    A = lambda a, b, ys: [g for y in ys for g in agree.get((a, b, y), []) + agree.get((b, a, y), [])]
    out = {"updated": date.today().isoformat(), "source": source,
           "years": [years[0], years[-1]], "rule": "Position on the US–China axis from voting agreement: p = (agreement with the US − US–China agreement) ÷ [(agreement with the US − US–China agreement) + (agreement with China − US–China agreement)], over the period; the US scores 1 and China 0. US-aligned p ≥ 2/3, China-aligned p ≤ 1/3, otherwise non-aligned.",
           "assumed": {"HKG": "China-aligned (part of China; does not vote separately)", "TWN": "US-aligned (not a UN member; placed by assumption)"},
           "groupings": groupings(), "periods": {}}
    for lab, lo, hi in PERIODS:
        ys = [y for y in years if lo <= y <= hi]
        if not ys:
            continue
        uc = np.mean(A("USA", "CHN", ys))
        rows = {}
        for c in isos:
            ag_us = 1.0 if c == "USA" else (np.mean(A(c, "USA", ys)) if A(c, "USA", ys) else np.nan)
            ag_cn = 1.0 if c == "CHN" else (np.mean(A(c, "CHN", ys)) if A(c, "CHN", ys) else np.nan)
            if np.isnan(ag_us) or np.isnan(ag_cn):
                continue
            du, dc = max(ag_us - uc, 0), max(ag_cn - uc, 0)
            p = du / (du + dc) if du + dc > 0 else 0.5
            bloc = "US-aligned" if p >= 2 / 3 else "China-aligned" if p <= 1 / 3 else "Non-aligned"
            x = np.mean([ip[c][y] for y in ys if y in ip.get(c, {})]) if ip and any(y in ip.get(c, {}) for y in ys) else None
            rows[c] = {"ideal": None if x is None else round(float(x), 3), "p": round(float(p), 3), "agree_usa": round(float(ag_us), 3),
                       "agree_chn": round(float(ag_cn), 3), "bloc": bloc}
        # cross-check: average-linkage clustering of the agreement matrix
        try:
            from scipy.cluster.hierarchy import linkage, fcluster
            from scipy.spatial.distance import squareform
            ks = sorted(rows)
            M = np.ones((len(ks), len(ks)))
            for i, a in enumerate(ks):
                for j, b in enumerate(ks):
                    if i != j:
                        gs = A(a, b, ys)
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
        print(lab, "p:", {k: r["p"] for k, r in sorted(rows.items(), key=lambda x: -(x[1]["p"] or 0))})
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), indent=1)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
