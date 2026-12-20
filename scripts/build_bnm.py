"""Turn the raw Bank Negara Malaysia files (data/bnm/*.csv) into MyEcons indicators.

Writes data/bnm_series.csv (geo,indicator,freq,period,value), merged into series.csv by
build_series.py. Ratios to GDP use nominal GDP in ringgit from the World Bank (NY.GDP.MKTP.CN,
in data/wdi_series.csv), so run fetch_wdi.py first. Indicator definitions live in
data/indicators.json (source "BNM"); this script computes their values.
"""
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
D, B = ROOT / "data", ROOT / "data" / "bnm"
ROWS = []


def rd(name):
    p = B / f"{name}.csv"
    if not p.exists():
        print("missing", name)
        return None
    df = pd.read_csv(p)
    df["date"] = pd.to_datetime(df["date"])
    return df


def add(ind, s, freq, geo="MYS", dec=3):
    """s: Series indexed by Timestamp."""
    s = s.dropna()
    for t, v in s.items():
        per = str(t.year) if freq == "A" else f"{t.year}-Q{t.quarter}" if freq == "Q" else t.strftime("%Y-%m")
        ROWS.append((geo, ind, freq, per, round(float(v), dec)))


def pick(df, **kw):
    for k, v in kw.items():
        df = df[df[k] == v]
    return df


def gdp_nominal():
    p = D / "wdi_series.csv"
    if not p.exists():
        return pd.Series(dtype=float)
    w = pd.read_csv(p, dtype={"period": str})
    w = w[(w.geo == "MYS") & (w.indicator == "NY.GDP.MKTP.CN")]
    return pd.Series(w.value.values, index=pd.to_datetime(w.period + "-01-01"))


def main():
    gdp = gdp_nominal()
    pct_gdp = lambda s: (s / gdp.reindex(s.index) * 100)  # noqa: E731

    # --- Monetary policy and rates
    opr = rd("opr_decisions")
    if opr is not None:
        m = opr.set_index("date")["opr"].resample("MS").last().ffill()
        add("bnm_opr_m", m, "M", dec=2)
        add("bnm_opr_a", opr.set_index("date")["opr"].resample("YS").mean(), "A", dec=2)
    ir = rd("interest_rates_annual")
    if ir is not None:
        cb = pick(ir, institution="commercial_banks")
        for rate, ind in [("average_lending_rate", "bnm_alr_a"), ("base_lending_rate", "bnm_blr_a"), ("fixed_deposit_12m", "bnm_fd12_a"), ("savings_deposit", "bnm_sav_a")]:
            add(ind, pick(cb, rate=rate).set_index("date")["value"], "A", dec=2)
    irm = rd("interest_rates_monthly")
    if irm is not None:
        cb = pick(irm, institution="commercial_banks")
        for rate, ind in [("average_lending_rate", "bnm_alr_m"), ("fixed_deposit_12m", "bnm_fd12_m")]:
            add(ind, pick(cb, rate=rate).set_index("date")["value"], "M", dec=2)
    by = rd("benchmark_yields_monthly")
    if by is not None:
        for t in ["3y", "10y"]:
            add(f"bnm_mgs{t}_m", pick(by, instrument="mgs", tenure=t).set_index("date")["average"], "M", dec=3)
    my = rd("mgs_yields_annual")
    if my is not None:
        add("bnm_mgs10_a", pick(my, tenure="10y").set_index("date")["value"], "A", dec=3)

    # --- Money
    ma = rd("monetary_aggregates_annual")
    if ma is not None:
        m3 = pick(ma, aggregate="m3").set_index("date")["value"]
        m2 = pick(ma, aggregate="m2").set_index("date")["value"]
        add("bnm_m3_gdp_a", pct_gdp(m3), "A", dec=1)
        add("bnm_m2_gdp_a", pct_gdp(m2), "A", dec=1)
        add("bnm_m3_g_a", m3.pct_change() * 100, "A", dec=1)
    mm = rd("monetary_aggregates_monthly")
    if mm is not None:
        m3 = pick(mm, aggregate="m3").set_index("date")["value"].sort_index()
        add("bnm_m3_yoy_m", m3.pct_change(12) * 100, "M", dec=1)

    # --- Credit and banking
    cp = rd("credit_private_sector_monthly")
    if cp is not None:
        for comp, ind in [("total", "bnm_credit_yoy_m"), ("loans_household", "bnm_hhloan_yoy_m"), ("loans_business", "bnm_bizloan_yoy_m")]:
            s = pick(cp, component=comp).set_index("date")["outstanding"].sort_index()
            add(ind, s.pct_change(12) * 100, "M", dec=1)
    ls = rd("loans_sector_monthly")
    if ls is not None:
        b = pick(ls, institution="banking_system")
        ee = pick(b, sector="manufacturing_electrical_machinery").set_index("date")["outstanding"]
        mf = pick(b, sector="manufacturing").set_index("date")["outstanding"]
        add("bnm_loans_ee_m", ee / 1e9, "M", dec=2)
        add("bnm_loans_ee_share_m", ee / mf * 100, "M", dec=1)
        add("bnm_loans_ee_yoy_m", ee.sort_index().pct_change(12) * 100, "M", dec=1)
        app = pick(b, sector="manufacturing_electrical_machinery").set_index("date")["applied"]
        add("bnm_loans_ee_applied_m", app / 1e9, "M", dec=2)
    hh = rd("household_loans_purpose_monthly")
    if hh is not None:
        h = pick(hh, institution="banking_system")
        tot = pick(h, purpose="total").set_index("date")["outstanding"]
        add("bnm_hhloans_gdp_a", pct_gdp(tot.groupby(tot.index.year).last().rename(lambda y: pd.Timestamp(f"{y}-01-01"))), "A", dec=1)
        for p, ind in [("residential_property", "bnm_hh_res_m"), ("fixed_assets_vehicles_cars", "bnm_hh_car_m"), ("personal_uses", "bnm_hh_pers_m"), ("credit_card", "bnm_hh_cc_m"), ("securities", "bnm_hh_sec_m"), ("non_residential_property", "bnm_hh_nres_m")]:
            add(ind, pick(h, purpose=p).set_index("date")["outstanding"] / tot * 100, "M", dec=1)
    loc = rd("loans_location_monthly")
    if loc is not None:
        lb = pick(loc, institution="banking_system")
        last = lb.date.max()
        tot = pick(lb, location="Total").set_index("date")["outstanding"]
        for st in sorted(set(lb.location) - {"Total", "Malaysia", "Abroad"}):
            s = pick(lb, location=st).set_index("date")["outstanding"]
            add("bnm_loans_state_share_m", s / tot * 100, "M", geo=st, dec=2)
            add("bnm_loans_state_m", s / 1e9, "M", geo=st, dec=2)
        print("loans by state up to", last.date())
    imp = rd("loans_mfrs9_monthly")
    if imp is not None:
        add("bnm_gil_m", pick(imp, institution="banking_system", stage="total").set_index("date")["gross_impaired_ratio"], "M", dec=2)
        st = pick(imp, institution="banking_system")
        tot = pick(st, stage="total").set_index("date")["loans"]
        add("bnm_stage2_m", pick(st, stage="stage_2").set_index("date")["loans"] / tot * 100, "M", dec=2)
    cap = rd("banking_capital_monthly")
    if cap is not None:
        c = pick(cap, institution="banking_system").set_index("date")
        add("bnm_tcr_m", c["total_capital_ratio"], "M", dec=1)
        add("bnm_cet1_m", c["cet1_ratio"], "M", dec=1)
    lcr = rd("lcr_monthly")
    if lcr is not None:
        add("bnm_lcr_m", pick(lcr, institution="banking_system").set_index("date")["lcr"], "M", dec=1)

    # --- External
    ed = rd("external_debt_annual")
    if ed is not None:
        # Definition break: from 2009 total external debt includes non-resident deposits and holdings of
        # ringgit debt securities; before 2009 only offshore borrowing is published. Keep both.
        t = pick(ed, instrument="total", sector="total")
        tot = pick(t, maturity="total").set_index("date")["value"]
        add("bnm_extdebt_gdp_a", pct_gdp(tot), "A", dec=1)
        ob = pick(ed, instrument="offshore_borrowing", sector="total")
        obt = pick(ob, maturity="total").set_index("date")["value"]
        add("bnm_offshore_gdp_a", pct_gdp(obt), "A", dec=1)
        add("bnm_offshore_st_share_a", pick(ob, maturity="short_term").set_index("date")["value"] / obt * 100, "A", dec=1)
        add("bnm_extdebt_st_share_a", pick(t, maturity="short_term").set_index("date")["value"] / tot * 100, "A", dec=1)
    ds = rd("debt_service_ratio_annual")
    if ds is not None:
        add("bnm_dsr_a", pick(ds, instrument="total").set_index("date")["debt_service_ratio"], "A", dec=1)
    rs = rd("external_reserves_annual")
    if rs is not None:
        add("bnm_nir_gdp_a", pct_gdp(pick(rs, item="net_international_reserves").set_index("date")["value"]), "A", dec=1)
    fh = rd("foreign_holdings_debt_monthly")
    if fh is not None:
        add("bnm_fh_mgs_m", pick(fh, security="ringgit_mgs").set_index("date")["value"] / 1e9, "M", dec=1)
        add("bnm_fh_ringgit_m", pick(fh, security="ringgit").set_index("date")["value"] / 1e9, "M", dec=1)
    dh = rd("federal_debt_holder_quarterly")
    if dh is not None:
        d = pick(dh, instrument="total")
        tot = pick(d, holder="total").set_index("date")["value"]
        add("bnm_fedebt_dom_gdp_a", pct_gdp(tot.groupby(tot.index.year).last().rename(lambda y: pd.Timestamp(f"{y}-01-01"))), "A", dec=1)
        for h in ["foreign_holders", "employees_provident_fund", "banking_institutions", "central_bank", "kwap", "insurance_companies", "development_financial_institutions", "non_bank_financial_institutions", "others"]:
            add(f"bnm_fdh_{h}_q", pick(d, holder=h).set_index("date")["value"] / tot * 100, "Q", dec=2)

    # --- Federal government finance (1970 onward)
    ff, fr, fo, fd = rd("federal_finance_annual"), rd("federal_revenue_annual"), rd("federal_opex_annual"), rd("federal_devex_annual")
    if fr is not None:
        rev = pick(fr, category="total").set_index("date")["value"]
        add("bnm_rev_gdp_a", pct_gdp(rev), "A", dec=2)
        for c, ind in [("direct_taxes", "bnm_rev_direct_sh_a"), ("indirect_taxes", "bnm_rev_indirect_sh_a"), ("non_tax_revenue", "bnm_rev_nontax_sh_a")]:
            add(ind, pick(fr, category=c).set_index("date")["value"] / rev * 100, "A", dec=1)
        pet = sum(pick(fr, category=c).set_index("date")["value"].reindex(rev.index).fillna(0) for c in ["direct_taxes_petroleum_income", "non_tax_revenue_petroleum_royalty"])
        add("bnm_rev_petro_sh_a", (pet / rev * 100).where(pet > 0), "A", dec=1)
        add("bnm_rev_inv_sh_a", pick(fr, category="non_tax_revenue_interest_investment_returns").set_index("date")["value"] / rev * 100, "A", dec=1)
    if fo is not None:
        op = pick(fo, object="total").set_index("date")["value"]
        add("bnm_opex_gdp_a", pct_gdp(op), "A", dec=2)
        for o in ["emoluments", "retirement_charges", "debt_service_charges", "subsidies_social_assistance", "grants_transfers", "supplies_services"]:
            add(f"bnm_opex_{o}_sh_a", pick(fo, object=o).set_index("date")["value"] / op * 100, "A", dec=1)
        if fr is not None:
            add("bnm_dsc_rev_a", pick(fo, object="debt_service_charges").set_index("date")["value"] / rev * 100, "A", dec=1)
    if fd is not None:
        dv = pick(fd, function="total").set_index("date")["value"]
        add("bnm_devex_gdp_a", pct_gdp(dv), "A", dec=2)
        for f in ["economic_services", "social_services", "defence_security", "general_administration"]:
            add(f"bnm_devex_{f}_sh_a", pick(fd, function=f).set_index("date")["value"] / dv * 100, "A", dec=1)
    if ff is not None:
        add("bnm_balance_gdp_a", pct_gdp(pick(ff, item="overall_balance").set_index("date")["value"]), "A", dec=2)
        add("bnm_curbal_gdp_a", pct_gdp(pick(ff, item="overall_balance_current").set_index("date")["value"]), "A", dec=2)

    out = pd.DataFrame(ROWS, columns=["geo", "indicator", "freq", "period", "value"])
    out.to_csv(D / "bnm_series.csv", index=False)
    print(f"bnm_series.csv: {len(out)} rows, {out.indicator.nunique()} indicators; GDP years available: {len(gdp)}")


if __name__ == "__main__":
    main()
