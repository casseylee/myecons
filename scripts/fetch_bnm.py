"""Download selected open datasets from Bank Negara Malaysia's Data Catalogue (data.bnm.gov.my).

Each dataset is published as https://data.bnm.gov.my/dataset/<id>.csv (no token needed; see
the Terms of Use at data.bnm.gov.my/terms-of-use). Files are stored unchanged in data/bnm/<id>.csv,
and data/bnm/schema.json records columns, row counts, date ranges and category values so that
indicators can be defined against them. A dataset that fails keeps its previous copy.
"""
import csv
import io
import json
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "bnm"
URL = "https://data.bnm.gov.my/dataset/{id}.csv"

DATASETS = [
    # monetary policy and rates
    "opr_decisions", "srr_decisions", "interest_rates_monthly", "interest_rates_annual",
    "benchmark_yields_monthly", "mgs_yields_annual", "tbill_bnb_rates_annual",
    # exchange rates
    "exchangerates", "exchangerates_annual",
    # money and credit
    "monetary_aggregates_monthly", "monetary_aggregates_annual", "m3_factors_monthly",
    "credit_private_sector_monthly", "loans_sector_monthly", "loans_purpose_monthly",
    "household_loans_purpose_monthly", "loans_location_monthly", "sme_loans_sector_monthly",
    "sme_loans_size_monthly", "loans_mfrs9_monthly",
    # banking soundness
    "banking_capital_monthly", "lcr_monthly", "banking_loan_fund_ratios_monthly",
    # external
    "external_reserves_monthly", "external_reserves_annual", "external_debt_annual",
    "external_debt_quarterly", "debt_service_ratio_annual", "foreign_holdings_debt_monthly",
    # public finance
    "federal_finance_annual", "federal_finance_quarterly", "federal_revenue_annual",
    "federal_opex_annual", "federal_devex_annual", "federal_debt_holder_quarterly",
    "federal_debt_currency_quarterly",
    # payments and capital raising
    "payments_per_capita_annual", "capital_raised_private_annual", "capital_raised_public_annual",
]


def get(ds):
    for attempt in range(3):
        try:
            req = urllib.request.Request(URL.format(id=ds), headers={"User-Agent": "myecons-observatory (myecons.com)"})
            with urllib.request.urlopen(req, timeout=180) as r:
                return r.read().decode("utf-8-sig")
        except Exception as e:  # noqa: BLE001
            print(f"  attempt {attempt + 1} for {ds} failed: {e}")
            time.sleep(4 * (attempt + 1))
    return None


def schema(text):
    rows = list(csv.DictReader(io.StringIO(text)))
    cols = list(rows[0].keys()) if rows else []
    out = {"rows": len(rows), "columns": cols}
    dcol = next((c for c in cols if c.lower() in ("date", "period", "year", "quarter", "month")), None)
    if dcol:
        vals = sorted(r[dcol] for r in rows if r[dcol])
        out["date_col"], out["first"], out["last"] = dcol, vals[0] if vals else None, vals[-1] if vals else None
    cats = {}
    for c in cols:
        if c == dcol:
            continue
        vals = {r[c] for r in rows if r[c] != ""}
        try:
            [float(v) for v in list(vals)[:50]]
            continue  # numeric
        except ValueError:
            pass
        v = sorted(vals)
        cats[c] = v[:80] + (["..."] if len(v) > 80 else [])
    out["categories"] = cats
    out["sample"] = rows[:2]
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sch, failed = {}, []
    for ds in DATASETS:
        print("Fetching", ds)
        text = get(ds)
        if not text or "," not in text.splitlines()[0]:
            failed.append(ds)
            continue
        (OUT / f"{ds}.csv").write_text(text)
        sch[ds] = schema(text)
        print(f"  {sch[ds]['rows']} rows; columns {sch[ds]['columns']}")
    old = OUT / "schema.json"
    if old.exists():  # keep schema entries of datasets that failed this time
        prev = json.loads(old.read_text())
        for k in failed:
            if k in prev:
                sch[k] = prev[k]
    old.write_text(json.dumps(sch, indent=1))
    (OUT / "meta.json").write_text(json.dumps({"fetched": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                                               "source": "Bank Negara Malaysia, data.bnm.gov.my", "failed": failed}, indent=1))
    print("failed:", failed)


if __name__ == "__main__":
    main()
