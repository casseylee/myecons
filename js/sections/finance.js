// Money & finance: Bank Negara Malaysia data, computed into indicators by scripts/build_bnm.py.
export default {
  id: "finance", title: "Money & finance",
  render(main, ctx) {
    main.innerHTML = `<h2 class="h">Money & finance</h2>
      <p class="lede">Monetary policy, interest rates, money and credit, household debt, the soundness of the banking system and how Malaysia finances itself abroad, from Bank Negara Malaysia's open data.</p>
      <h2 class="h">Monetary policy and interest rates</h2><div class="grid" id="mp"></div>
      <h2 class="h">Money and credit</h2><div class="grid" id="mc"></div>
      <h2 class="h">Household debt</h2><div class="grid" id="hh"></div>
      <h2 class="h">Banking system</h2><div class="tiles" id="bt"></div><div class="grid" id="bk"></div>
      <h2 class="h">External financing</h2><div class="grid" id="ex"></div>
      <p class="from-seasc">Source: Bank Negara Malaysia, data.bnm.gov.my (see its Terms of Use). Ratios to GDP use World Bank nominal GDP and are computed by MyEcons.</p>`;
    const $ = s => main.querySelector(s);
    const mp = $("#mp");
    ctx.line(mp, { title: "Overnight Policy Rate and market rates", ids: ["bnm_opr_m", "bnm_mgs3y_m", "bnm_mgs10y_m", "bnm_alr_m"], names: ["OPR", "3-year MGS", "10-year MGS", "Average lending rate"], subtitle: "% a year", events: true, wide: true, zero: false });
    ctx.line(mp, { title: "Lending and deposit rates since 1980", ids: ["bnm_blr_a", "bnm_alr_a", "bnm_fd12_a", "bnm_sav_a"], names: ["Base lending rate", "Average lending rate", "12-month fixed deposit", "Savings deposit"], subtitle: "% a year, commercial banks", bands: true, events: true });
    // real lending rate: ALR minus CPI inflation
    const alr = ctx.get("bnm_alr_a"), inf = ctx.get("FP.CPI.TOTL.ZG");
    const real = alr.map(p => { const q = inf.find(x => x.x === p.x); return q ? { x: p.x, label: p.label, value: +(p.value - q.value).toFixed(2) } : null; }).filter(Boolean);
    const cr = ctx.card(mp, { title: "Real lending rate", subtitle: "average lending rate minus consumer price inflation, %", note: "Computed by MyEcons from BNM lending rates and World Bank inflation." });
    ctx.lineChart(cr, [{ name: "Real lending rate", points: real }], { unit: "%", events: ctx.eventMarks(), file: "real_lending_rate" });

    const mc = $("#mc");
    ctx.line(mc, { title: "Financial deepening: money relative to GDP", ids: ["bnm_m3_gdp_a", "bnm_m2_gdp_a"], names: ["M3", "M2"], subtitle: "% of GDP", bands: true, events: true });
    ctx.line(mc, { title: "Broad money growth", ids: ["bnm_m3_yoy_m"], events: true, subtitle: "% on a year earlier (monthly)" });
    ctx.line(mc, { title: "Credit growth by borrower", ids: ["bnm_credit_yoy_m", "bnm_hhloan_yoy_m", "bnm_bizloan_yoy_m"], names: ["Private non-financial credit", "Households", "Businesses"], subtitle: "% on a year earlier", zero: false });

    const hh = $("#hh");
    ctx.line(hh, { title: "Household loans from banks", ids: ["bnm_hhloans_gdp_a"], subtitle: "% of GDP, end-year", note: "Banking system only; BNM's headline household debt also includes non-bank lenders." });
    const parts = [["bnm_hh_res_m", "Residential property"], ["bnm_hh_car_m", "Cars"], ["bnm_hh_pers_m", "Personal use"], ["bnm_hh_nres_m", "Non-residential property"], ["bnm_hh_sec_m", "Securities"], ["bnm_hh_cc_m", "Credit cards"]];
    const lt = parts.map(([id, n]) => ({ n, p: ctx.latest(id) })).filter(d => d.p);
    if (lt.length) {
      const c = ctx.card(hh, { title: `What households borrow for, ${lt[0].p.label}`, subtitle: "% of household loans outstanding, banking system", note: ctx.sourceNote(["bnm_hh_res_m"]) });
      ctx.barChart(c, lt.map(d => ({ name: d.n, value: d.p.value })), { unit: "% of household loans", file: "household_loans_purpose" });
    }

    const b = ["bnm_tcr_m", "bnm_cet1_m", "bnm_lcr_m", "bnm_gil_m"].map(id => { const p = ctx.latest(id); return `<div class="tile"><b>${p ? ctx.fmt(p.value) + "%" : "–"}</b><span>${ctx.ind[id].label}<br><small>${p ? p.label : ""}</small></span></div>`; }).join("");
    $("#bt").innerHTML = b;
    const bk = $("#bk");
    ctx.line(bk, { title: "Capital buffers", ids: ["bnm_tcr_m", "bnm_cet1_m"], names: ["Total capital ratio", "CET1 ratio"], subtitle: "% of risk-weighted assets", zero: false, events: true });
    ctx.line(bk, { title: "Asset quality", ids: ["bnm_gil_m", "bnm_stage2_m"], names: ["Gross impaired loans", "Stage 2 loans"], subtitle: "% of loans (MFRS 9)" });

    const ex = $("#ex");
    ctx.line(ex, { title: "External debt", ids: ["bnm_offshore_gdp_a", "bnm_extdebt_gdp_a"], names: ["Offshore borrowing (from 1971)", "Total external debt (from 2009)"], subtitle: "% of GDP", bands: true, events: true, note: "BNM widened its definition in 2009 to include non-resident deposits and holdings of ringgit debt securities; the long series covers offshore borrowing only." });
    ctx.line(ex, { title: "Short-term share of external debt", ids: ["bnm_offshore_st_share_a", "bnm_extdebt_st_share_a"], names: ["Offshore borrowing", "Total (from 2009)"], subtitle: "% maturing within a year (original maturity)", events: true });
    ctx.line(ex, { title: "Foreign holdings of ringgit bonds", ids: ["bnm_fh_ringgit_m", "bnm_fh_mgs_m"], names: ["All ringgit debt securities", "Malaysian Government Securities"], subtitle: "RM billion", events: true });
    ctx.line(ex, { title: "Net international reserves", ids: ["bnm_nir_gdp_a"], subtitle: "% of GDP, end-year", events: true });
  },
};
