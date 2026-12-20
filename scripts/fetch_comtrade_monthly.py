# Monthly UN Comtrade trade in semiconductor-chain products, for the supply-chain
# dynamics module on the Semiconductors tab.
#
#  1. Malaysia's own reports: imports by source and exports by destination, by product.
#  2. A global industry cycle: world exports of the same products by the large
#     producers that report monthly (China, Korea, Japan, US, Singapore, Germany).
#
# Raw values are kept only in a local cache folder (restored and saved by the workflow's
# actions/cache step) and are NOT committed: the site publishes derived statistics only,
# as SEASC does. One file per month, so later runs fetch only months not yet cached
# (plus the last 6 months again, to pick up revisions).
#
# Uses COMTRADE_API_KEY if set (12 months per call); otherwise the public preview
# endpoint (one month per call, max 500 rows). Each call here returns fewer than 500 rows.
import json, os, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import date

CACHE = os.environ.get("COMTRADE_CACHE", os.path.join(os.path.dirname(__file__), "..", ".cache", "comtrade_m"))
os.makedirs(CACHE, exist_ok=True)
KEY = os.environ.get("COMTRADE_API_KEY", "").strip()
START = (2010, 1)
MAX_CALLS = int(os.environ.get("COMTRADE_MAX_CALLS", "900"))

MYS = 458
# partners: world, Taiwan (490 "Other Asia, nes"), China, Hong Kong, Singapore, US, Japan,
# Korea, Vietnam, Thailand, Philippines, Germany, Netherlands, Ireland, Mexico, India
PARTNERS = [0, 490, 156, 344, 702, 842, 392, 410, 704, 764, 608, 276, 528, 372, 484, 699]
CODES = ["381800", "8486", "8541", "8542", "854231", "854232", "854233", "854239", "8534", "8473", "8471", "8517"]
# AI hardware module: accelerator boards/parts of computers, servers, data-centre networking,
# power conversion and cooling
AI_CODES = ["847330", "847150", "847180", "851762", "8504", "8415"]
# mirror check: what partners report importing from Malaysia
MIRROR_REP = [156, 842, 702, 344, 392, 410, 484, 528]
MIRROR_CODES = ["854231", "854232", "847330", "847150", "847180"]
VERSION = 2
GLOBAL_REP = [156, 410, 392, 842, 702, 276]
GLOBAL_CODES = ["8486", "8542", "854231", "854232", "854233", "8471", "8517"]

calls = 0
def get(params, periods):
    global calls
    q = {"partner2Code": 0, "customsCode": "C00", "motCode": 0, "includeDesc": "false", **params,
         "period": ",".join(periods)}
    base = "https://comtradeapi.un.org/data/v1/get/C/M/HS?" if KEY else "https://comtradeapi.un.org/public/v1/preview/C/M/HS?"
    url = base + urllib.parse.urlencode(q)
    hdr = {"User-Agent": "myecons-bot", **({"Ocp-Apim-Subscription-Key": KEY} if KEY else {})}
    for attempt in range(6):
        if calls >= MAX_CALLS:
            raise RuntimeError("call budget used up")
        try:
            calls += 1
            with urllib.request.urlopen(urllib.request.Request(url, headers=hdr), timeout=120) as r:
                js = json.loads(r.read())
            time.sleep(1.2 if KEY else 2.0)
            if js.get("error"):
                print("  API error:", str(js["error"])[:200])
                if "period" in str(js["error"]).lower():
                    return None
            return js.get("data") or []
        except urllib.error.HTTPError as e:
            if e.code in (401, 403) and KEY:
                sys.exit("Comtrade refused the key; check the COMTRADE_API_KEY secret.")
            wait = 65 if e.code == 429 else 8 * (attempt + 1)
            print(f"  HTTP {e.code}; retry in {wait}s"); time.sleep(wait)
        except Exception as e:
            print(f"  {type(e).__name__}: {e}; retry"); time.sleep(8 * (attempt + 1))
    return None


def compact(rows):
    return [[r["reporterCode"], r["flowCode"], r["partnerCode"], str(r["cmdCode"]), r.get("primaryValue") or 0,
             r.get("qty") if (r.get("qtyUnitCode") or -1) > 0 and not r.get("isQtyEstimated") else None,
             r.get("netWgt") if not r.get("isNetWgtEstimated") else None]
            for r in rows if r.get("flowCode") in ("M", "X")]


def months():
    t = date.today()
    y, m = START
    while (y, m) <= (t.year, t.month):
        yield f"{y}{m:02d}"
        m += 1
        if m > 12: y, m = y + 1, 1


def main():
    allm = list(months())
    have = set()
    for f in os.listdir(CACHE):
        if f.endswith(".json"):
            try:
                if json.load(open(f"{CACHE}/{f}")).get("v") == VERSION:
                    have.add(f[:6])
            except Exception:
                pass
    recent = set(sorted(have)[-6:])
    todo = [p for p in allm if p not in have or p in recent]
    print(f"{len(have)} months cached; {len(todo)} to fetch ({'API key' if KEY else 'public preview'})")
    step = 12 if KEY else 1
    got = 0
    try:
        for i in range(0, len(todo), step):
            ps = todo[i:i + step]
            mq = {"reporterCode": MYS, "flowCode": "M,X", "partnerCode": ",".join(map(str, PARTNERS))}
            if KEY:
                a = get({**mq, "cmdCode": ",".join(CODES + AI_CODES)}, ps)
            else:       # preview calls are capped at 500 rows
                a1 = get({**mq, "cmdCode": ",".join(CODES)}, ps); a2 = get({**mq, "cmdCode": ",".join(AI_CODES)}, ps)
                a = None if a1 is None or a2 is None else a1 + a2
            b = get({"reporterCode": ",".join(map(str, GLOBAL_REP)), "flowCode": "X", "partnerCode": 0, "cmdCode": ",".join(GLOBAL_CODES)}, ps)
            c = get({"reporterCode": ",".join(map(str, MIRROR_REP)), "flowCode": "M", "partnerCode": MYS, "cmdCode": ",".join(MIRROR_CODES)}, ps)
            if a is None or b is None or c is None:
                continue
            for p in ps:
                ra = [r for r in a if str(r.get("period")) == p]
                rb = [r for r in b if str(r.get("period")) == p]
                rc = [r for r in c if str(r.get("period")) == p]
                if not ra:            # not yet released
                    continue
                json.dump({"v": VERSION, "period": p, "mys": compact(ra), "global": compact(rb), "mirror": compact(rc)}, open(f"{CACHE}/{p}.json", "w"))
                got += 1
            if got and got % 24 == 0:
                print(f"  {got} months saved, {calls} calls")
    except RuntimeError as e:
        print(" ", e, "- continuing next run")
    print(f"saved {got} months with {calls} calls; cache now {len([f for f in os.listdir(CACHE) if f.endswith('.json')])} months")


if __name__ == "__main__":
    main()
