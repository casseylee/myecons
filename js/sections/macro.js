const PEER = { MYS: "Malaysia", THA: "Thailand", IDN: "Indonesia", PHL: "Philippines", VNM: "Vietnam", SGP: "Singapore" };
const WGI = { "WGI.VA": "Voice and accountability", "WGI.PV": "Political stability", "WGI.GE": "Government effectiveness", "WGI.RQ": "Regulatory quality", "WGI.RL": "Rule of law", "WGI.CC": "Control of corruption" };
const VDEM = { v2x_rule: "Rule of law", v2x_jucon: "Judicial constraints on the executive", v2x_horacc: "Horizontal accountability", v2x_libdem: "Liberal democracy" };
const PH = { pubinv: "Public investment", edu: "Education spending", health: "Government health spending", rd: "R&D spending", ffs: "Explicit fossil-fuel subsidies" };

export default {
  id: "macro", title: "Macro & policy",
  async render(main, ctx) {
    main.innerHTML = `<h2 class="h">Macro & policy</h2>
      <p class="lede">Prices, the ringgit, the external balance, credit and the public finances; the quality of governance; and the policy decisions that shaped them.</p>
      <div class="grid" id="g"></div>
      <h2 class="h">Federal government finances since 1970</h2><div class="grid" id="fed"></div>
      <h2 class="h">Public finances and spending priorities</h2><div class="grid" id="pf"></div>
      <h2 class="h">Governance and institutions</h2><div class="grid" id="gov"></div>
      <h2 class="h">Policy timeline</h2><div id="tl"></div>
      <p class="from-seasc" id="src"></p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Inflation", ids: ["FP.CPI.TOTL.ZG"], bands: true, events: true });
    ctx.line(g, { title: "Ringgit per US dollar", ids: ["PA.NUS.FCRF"], events: true, zero: false });
    ctx.line(g, { title: "Current account balance", ids: ["BN.CAB.XOKA.GD.ZS"], events: true });
    ctx.line(g, { title: "Reserves", ids: ["FI.RES.TOTL.MO"], events: true });
    ctx.line(g, { title: "Credit to the private sector", ids: ["FS.AST.PRVT.GD.ZS"], events: true });
    ctx.line(g, { title: "Government revenue and expense", ids: ["GC.REV.XGRT.GD.ZS", "GC.XPN.TOTL.GD.ZS"], names: ["Revenue", "Expense"] });
    const ev = (ctx.events.events || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    main.querySelector("#tl").innerHTML = `<ol class="timeline">${ev.map(e => `<li class="${e.type}"><time>${e.date.slice(0, 7)}</time><span>${e.title}</span></li>`).join("")}</ol>`;

    // Federal finances (BNM)
    const fed = main.querySelector("#fed");
    ctx.line(fed, { title: "Federal revenue and spending", ids: ["bnm_rev_gdp_a", "bnm_opex_gdp_a", "bnm_devex_gdp_a"], names: ["Revenue", "Operating expenditure", "Development expenditure"], subtitle: "% of GDP", bands: true, events: true, wide: true });
    ctx.line(fed, { title: "Federal overall and current balance", ids: ["bnm_balance_gdp_a", "bnm_curbal_gdp_a"], names: ["Overall balance", "Current balance"], subtitle: "% of GDP", bands: true, events: true });
    ctx.line(fed, { title: "Where federal revenue comes from", ids: ["bnm_rev_direct_sh_a", "bnm_rev_indirect_sh_a", "bnm_rev_nontax_sh_a"], names: ["Direct taxes", "Indirect taxes", "Non-tax revenue"], subtitle: "% of federal revenue", events: true });
    ctx.line(fed, { title: "Dependence on oil and gas", ids: ["bnm_rev_petro_sh_a", "bnm_rev_inv_sh_a"], names: ["Petroleum income tax and royalty", "Investment income (incl. PETRONAS dividend)"], subtitle: "% of federal revenue", events: true, note: "Petroleum-related revenue is understated by the first line alone: the PETRONAS dividend is recorded under investment income." });
    ctx.line(fed, { title: "What the operating budget pays for", ids: ["bnm_opex_emoluments_sh_a", "bnm_opex_retirement_charges_sh_a", "bnm_opex_debt_service_charges_sh_a", "bnm_opex_subsidies_social_assistance_sh_a"], names: ["Emoluments", "Retirement charges", "Debt service", "Subsidies and social assistance"], subtitle: "% of operating expenditure", events: true });
    ctx.line(fed, { title: "Debt service and federal debt", ids: ["bnm_dsc_rev_a"], subtitle: "debt service charges, % of federal revenue", events: true });
    const fdh = [["bnm_fdh_employees_provident_fund_q", "EPF"], ["bnm_fdh_banking_institutions_q", "Banks"], ["bnm_fdh_foreign_holders_q", "Foreign holders"], ["bnm_fdh_kwap_q", "KWAP"], ["bnm_fdh_insurance_companies_q", "Insurers"], ["bnm_fdh_central_bank_q", "Bank Negara Malaysia"], ["bnm_fdh_development_financial_institutions_q", "Development finance institutions"], ["bnm_fdh_non_bank_financial_institutions_q", "Other non-banks"], ["bnm_fdh_others_q", "Others"]].map(([id, n]) => ({ n, p: ctx.latest(id) })).filter(d => d.p);
    if (fdh.length) {
      const c = ctx.card(fed, { title: `Who holds federal government debt, ${fdh[0].p.label}`, subtitle: "% of domestic federal debt outstanding", note: "Source: Bank Negara Malaysia." });
      ctx.barChart(c, fdh.map(d => ({ name: d.n, value: d.p.value })), { unit: "% of federal debt", file: "federal_debt_holders" });
    }
    ctx.line(fed, { title: "Federal debt held by foreigners and by EPF", ids: ["bnm_fdh_foreign_holders_q", "bnm_fdh_employees_provident_fund_q"], names: ["Foreign holders", "EPF"], subtitle: "% of domestic federal debt", events: true });

    const [cat, vd, ph, phj, meta] = await Promise.all(["indicators.json", "vdem_sea.csv", "policy_horizons_panel.csv", "policy_horizons.json", "meta.json"].map(f => ctx.seasc(f)));
    const info = Object.fromEntries((cat?.indicators || []).map(i => [i.id, i]));
    const S = (id, c = "MYS") => ctx.seascSeries(id, c);

    // Public finances
    const pf = main.querySelector("#pf");
    const debt = await Promise.all(Object.keys(PEER).slice(0, 4).map(async c => ({ name: PEER[c], points: await S("IMF.GGXWDG_NGDP", c) })));
    const c1 = ctx.card(pf, { title: "General government debt", subtitle: "% of GDP", note: "Source: IMF World Economic Outlook; via SEASC." });
    ctx.lineChart(c1, debt, { unit: "% of GDP", events: ctx.eventMarks(), file: "government_debt" });
    const mp = (ph || []).filter(r => r.country === "MYS");
    if (mp.length) {
      const pts = k => mp.filter(r => r[k] !== "").map(r => ({ x: +r.year, label: r.year, value: +r[k] }));
      const c2 = ctx.card(pf, { title: "Where public money goes", subtitle: "% of GDP", note: `Sources: ${phj?.sources?.icsd ? "IMF ICSD (public investment), " : ""}World Bank WDI (education, health, R&D), IMF fossil-fuel subsidies; compiled by SEASC.`, wide: true });
      ctx.lineChart(c2, Object.entries(PH).map(([k, n]) => ({ name: n, points: pts(k) })), { unit: "% of GDP", events: ctx.eventMarks(), file: "public_spending" });
      const c3 = ctx.card(pf, { title: "Primary balance", subtitle: "% of GDP (revenue minus non-interest spending)", note: "Source: IMF World Economic Outlook; via SEASC." });
      ctx.lineChart(c3, [{ name: "Malaysia", points: pts("pb") }], { unit: "% of GDP", events: ctx.eventMarks(), file: "primary_balance" });
      const al = phj?.alignment?.economies?.MYS?.all;
      if (al) {
        const nm = { edu: "Education spending", rd: "R&D spending", pubinv: "Public investment", trft: "Subsidies and transfers" };
        const c4 = ctx.card(pf, { title: "Spending against income peers", subtitle: "Malaysia's latest value against what is typical for its income level, % of GDP" });
        c4.querySelector(".plot").innerHTML = `<table><thead><tr><th>Item</th><th>Malaysia</th><th>Typical at its income</th><th>Year</th></tr></thead><tbody>${
          Object.entries(al).filter(([, v]) => v).map(([k, v]) => `<tr><td>${nm[k] || k}</td><td>${v[0]}</td><td>${v[1]}</td><td>${v[3]}</td></tr>`).join("")}</tbody></table>`;
        c4.querySelector(".note").textContent = "Expected value from a cross-country line on GDP per head. Computed by SEASC.";
        c4.querySelector(".btns").hidden = true;
      }
    }

    // Governance
    const gov = main.querySelector("#gov");
    const w = await Promise.all(Object.entries(WGI).map(async ([k, n]) => ({ name: n, points: await S(k) })));
    const c5 = ctx.card(gov, { title: "Worldwide Governance Indicators: Malaysia", subtitle: "estimate, about −2.5 (weak) to +2.5 (strong)", note: "Source: World Bank WGI (CC BY 4.0); via SEASC.", wide: true });
    ctx.lineChart(c5, w, { unit: "WGI estimate", zero: false, events: ctx.eventMarks(), file: "wgi_malaysia" });
    const cc = await Promise.all(["MYS", "THA", "IDN", "SGP"].map(async c => ({ name: PEER[c], points: await S("WGI.CC", c) })));
    const c6 = ctx.card(gov, { title: "Control of corruption: Malaysia and peers", subtitle: "WGI estimate", note: "Source: World Bank WGI; via SEASC." });
    ctx.lineChart(c6, cc, { unit: "WGI estimate", zero: false, file: "wgi_corruption_peers" });
    const cpi = await Promise.all(["MYS", "THA", "IDN", "VNM"].map(async c => ({ name: PEER[c], points: await S("CPI.SCORE", c) })));
    const c7 = ctx.card(gov, { title: "Corruption Perceptions Index", subtitle: "score, 0 (highly corrupt) to 100 (very clean)", note: "Source: Transparency International (CC BY 4.0); via SEASC." });
    ctx.lineChart(c7, cpi, { unit: "score", zero: false, file: "cpi_corruption" });
    const mv = (vd || []).filter(r => r.country === "MYS");
    if (mv.length) {
      const c8 = ctx.card(gov, { title: "Checks on power (V-Dem)", subtitle: "index, 0 to 1 (higher = stronger)", note: "Source: V-Dem Institute (CC BY-SA 4.0); via SEASC." });
      ctx.lineChart(c8, Object.entries(VDEM).map(([k, n]) => ({ name: n, points: mv.filter(r => r[k] !== "").map(r => ({ x: +r.year, label: r.year, value: +r[k] })) })), { unit: "index", events: [{ x: 2018.4, title: "2018-05 · first change of ruling coalition" }], file: "vdem_malaysia" });
    }
    if (meta) main.querySelector("#src").textContent = `Public-finance, spending and governance series are compiled by SEASC (seasc.org) and synced to MyEcons on ${meta.synced}.`;
  },
};
