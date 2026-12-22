# Annual bilateral UN Comtrade trade in semiconductor-chain products among ~50 economies,
# for the gravity module on the Semiconductors tab.
#
# Each reporter's imports (M) and exports (X) by partner are fetched for the products of the
# four chain stages. Raw values stay in a local cache folder (restored and saved by the
# workflow's actions/cache step) and are never committed; only estimates are published.
# A reporter is fetched in full the first time; after that only the last 3 years are
# fetched again, to pick up late reports and revisions. Needs COMTRADE_API_KEY.
import json, os, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import date

CACHE = os.environ.get("COMTRADE_A_CACHE", os.path.join(os.path.dirname(__file__), "..", ".cache", "comtrade_a"))
os.makedirs(CACHE, exist_ok=True)
KEY = os.environ.get("COMTRADE_API_KEY", "").strip()
FIRST = 2010
VERSION = 1

# Comtrade numeric code -> ISO3. Taiwan (490, "Other Asia, nes") does not report to
# Comtrade, so it appears only as a partner; its flows come from the other side's reports.
COUNTRIES = {458: "MYS", 702: "SGP", 764: "THA", 360: "IDN", 608: "PHL", 704: "VNM", 116: "KHM",
             156: "CHN", 344: "HKG", 490: "TWN", 392: "JPN", 410: "KOR", 699: "IND",
             842: "USA", 124: "CAN", 484: "MEX", 76: "BRA", 188: "CRI", 152: "CHL", 32: "ARG",
             276: "DEU", 251: "FRA", 381: "ITA", 528: "NLD", 56: "BEL", 372: "IRL", 826: "GBR", 724: "ESP",
             616: "POL", 203: "CZE", 348: "HUN", 40: "AUT", 757: "CHE", 752: "SWE", 246: "FIN", 208: "DNK",
             703: "SVK", 642: "ROU", 470: "MLT", 579: "NOR", 620: "PRT",
             376: "ISR", 792: "TUR", 784: "ARE", 682: "SAU", 504: "MAR", 710: "ZAF",
             36: "AUS", 554: "NZL", 643: "RUS"}
CODES = ["8486", "381800", "8541", "8542", "8534", "8473", "8471", "8517"]
# BEC Rev.4 (Broad Economic Categories) at its most detailed level, for the network module:
# all goods by end use, from which parts and components (42, 53), capital goods (41, 521),
# consumption goods and industrial supplies are built.
BEC_CODES = ["111", "112", "121", "122", "21", "22", "31", "321", "322", "41", "42", "51", "521", "522", "53", "61", "62", "63", "7"]


def get(params, periods, cl="HS"):
    q = {"partner2Code": 0, "customsCode": "C00", "motCode": 0, "includeDesc": "false", **params, "period": ",".join(map(str, periods))}
    url = f"https://comtradeapi.un.org/data/v1/get/C/A/{cl}?" + urllib.parse.urlencode(q)
    hdr = {"User-Agent": "myecons-bot", "Ocp-Apim-Subscription-Key": KEY}
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=hdr), timeout=180) as r:
                js = json.loads(r.read())
            time.sleep(1.5)
            if js.get("error"):
                print("  API error:", str(js["error"])[:200])
            return js.get("data") or []
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                sys.exit("Comtrade refused the key; check the COMTRADE_API_KEY secret.")
            wait = 65 if e.code == 429 else 10 * (attempt + 1)
            print(f"  HTTP {e.code}; retry in {wait}s"); time.sleep(wait)
        except Exception as e:
            print(f"  {type(e).__name__}: {e}; retry"); time.sleep(10 * (attempt + 1))
    return None


def main():
    if not KEY:
        sys.exit("COMTRADE_API_KEY is not set; the annual gravity data needs it.")
    this = date.today().year
    years = list(range(FIRST, this))
    partners = ",".join(str(c) for c in COUNTRIES)
    calls = 0
    for cl, codes, suffix in (("HS", CODES, ""), ("B4", BEC_CODES, "_bec")):
        for code, iso in COUNTRIES.items():
            if code == 490:
                continue
            f = f"{CACHE}/{iso}{suffix}.json"
            old = json.load(open(f)) if os.path.exists(f) else None
            if old and old.get("v") == VERSION:
                todo = [y for y in years if y >= this - 3 or str(y) not in old.get("years_seen", [])]
                rows = [r for r in old["rows"] if r[0] not in todo]
                seen = [y for y in old.get("years_seen", []) if int(y) not in todo]
            else:
                todo, rows, seen = years, [], []
            if not todo:
                continue
            got = []
            for i in range(0, len(todo), 12):
                ps = todo[i:i + 12]
                d = get({"reporterCode": code, "flowCode": "M,X", "partnerCode": partners, "cmdCode": ",".join(codes)}, ps, cl)
                calls += 1
                if d is None:
                    print(f"{iso} {cl}: failed for {ps[0]}-{ps[-1]}"); continue
                got += [[int(r["refYear"]), r["flowCode"], int(r["partnerCode"]), str(r["cmdCode"]), r.get("primaryValue") or 0]
                        for r in d if r.get("flowCode") in ("M", "X")]
            yrs = sorted({r[0] for r in got})
            rows += got
            seen = sorted(set(seen) | {str(y) for y in yrs})
            json.dump({"v": VERSION, "iso": iso, "cl": cl, "years_seen": seen, "rows": rows}, open(f, "w"))
            print(f"{iso} {cl}: {len(got)} rows, years {yrs[0] if yrs else '-'}-{yrs[-1] if yrs else '-'}")
    print(f"done with {calls} calls")


if __name__ == "__main__":
    main()
