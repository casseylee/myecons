const DECADES = [[1961, 1970], [1971, 1980], [1981, 1990], [1991, 1996], [1997, 1999], [2000, 2008], [2009, 2019], [2020, 2025]];
const lab = ([a, b]) => `${a}–${String(b).slice(2)}`;
const PEER = { MYS: "Malaysia", THA: "Thailand", IDN: "Indonesia", PHL: "Philippines", VNM: "Vietnam", SGP: "Singapore" };

function avgBy(rows, cols, span) {
  const r = rows.filter(x => +x.year >= span[0] && +x.year <= span[1]);
  if (!r.length) return cols.map(() => null);
  return cols.map(c => { const v = r.map(x => +x[c]).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; });
}

export default {
  id: "growth", title: "Growth & productivity",
  async render(main, ctx) {
    main.innerHTML = `<h2 class="h">Growth & productivity</h2>
      <p class="lede">Where Malaysia's growth has come from, how it compares with its neighbours, and how fast it could grow over the next decade.</p>
      <div class="grid" id="g"></div>
      <h2 class="h">Turning points in growth</h2><div class="grid" id="tp"></div>
      <h2 class="h">Sources of growth <small>supply side and demand side</small></h2><div class="grid" id="ga"></div>
      <h2 class="h">Potential growth to 2035 <small>illustrative scenarios, not forecasts</small></h2><div class="grid" id="pg"></div>
      <h2 class="h">What holds growth back <small>growth diagnostics screen</small></h2><div class="grid" id="dg"></div>
      <h2 class="h">Demography <small>UN World Population Prospects, with projections</small></h2><div class="grid" id="dm"></div>
      <p class="from-seasc" id="src"></p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "GDP per capita", ids: ["NY.GDP.PCAP.KD"], geos: ["MYS", "THA", "CHN", "KOR"] });
    ctx.line(g, { title: "Investment and saving", ids: ["NE.GDI.TOTL.ZS", "NY.GNS.ICTR.ZS"], names: ["Investment", "National saving"], bands: true, events: true });
    ctx.line(g, { title: "Population aged 65 and over", ids: ["SP.POP.65UP.TO.ZS"], geos: ["MYS", "THA", "SGP", "KOR"] });
    ctx.line(g, { title: "Female labour force participation", ids: ["SL.TLF.CACT.FE.ZS"], geos: ["MYS", "THA", "IDN", "PHL"] });

    const [tp, ga, gam, pot, pm, dc, meta] = await Promise.all(["turning_points.json", "growth_accounting.csv", "growth_accounting_meta.json", "potential.csv", "potential_meta.json", "demand_contrib.csv", "meta.json"].map(f => ctx.seasc(f)));

    // Turning points
    const tpEl = main.querySelector("#tp");
    const turns = (tp?.turning || []).filter(t => t.country === "MYS");
    const gpts = ctx.get("NY.GDP.MKTP.KD.ZG");
    const c1 = ctx.card(tpEl, { title: "Real GDP growth and its turning points", subtitle: "% a year; dashed lines mark shifts in Malaysia's average growth rate (hover)", note: "Turning points: lasting shifts in average growth, identified by SEASC. Source: World Bank WDI.", wide: true });
    ctx.lineChart(c1, [{ name: "Malaysia", points: gpts }], { unit: "%", bands: ctx.bands(), events: turns.map(t => ({ x: t.year, title: `${t.year} · growth turned ${t.type}: ${t.pre}% → ${t.post}% (${t.shift > 0 ? "+" : ""}${t.shift} pt)` })), eventTol: 0.6, file: "gdp_turning_points" });
    if (turns.length) {
      const c2 = ctx.card(tpEl, { title: "Growth regimes", subtitle: "average growth before and after each turning point, % a year" });
      c2.querySelector(".plot").innerHTML = `<table><thead><tr><th>Year</th><th>Direction</th><th>Before</th><th>After</th><th>Shift (pt)</th></tr></thead><tbody>${
        turns.map(t => `<tr><td>${t.year}</td><td>${t.type === "up" ? "▲ up" : "▼ down"}</td><td>${t.pre}</td><td>${t.post}</td><td>${t.shift > 0 ? "+" : ""}${t.shift}</td></tr>`).join("")}</tbody></table>`;
      c2.querySelector(".btns").hidden = true;
    }

    // Growth accounting (supply side) by period
    const gaEl = main.querySelector("#ga");
    const my = (ga || []).filter(r => r.country === "MYS");
    if (my.length) {
      const cols = ["capital", "labour_hours", "human_capital", "tfp"], spans = DECADES.filter(s => my.some(r => +r.year >= s[0] && +r.year <= s[1]));
      const av = spans.map(s => avgBy(my, ["gdp_growth", ...cols], s));
      const c = ctx.card(gaEl, { title: "Supply side: capital, labour and productivity", subtitle: "contributions to real GDP growth, percentage points a year, period averages", note: `Growth accounting from ${gam?.source || "Penn World Table"}; computed by SEASC.` });
      ctx.stackedBars(c, spans.map(lab), cols.map((k, i) => ({ name: ["Capital", "Hours worked", "Human capital", "Productivity (TFP)"][i], values: av.map(a => a[i + 1]) })), { total: { name: "GDP growth", values: av.map(a => a[0]) }, unit: "percentage points", file: "growth_accounting_malaysia" });
      // peers, 2009-19
      const span = [2009, 2019], peers = Object.keys(PEER).filter(k => (ga || []).some(r => r.country === k));
      const pav = peers.map(k => avgBy(ga.filter(r => r.country === k), ["gdp_growth", ...cols], span));
      const cp = ctx.card(gaEl, { title: "Sources of growth: Malaysia and peers, 2009–19", subtitle: "percentage points a year", note: "Same method for every economy. Computed by SEASC." });
      ctx.stackedBars(cp, peers.map(k => PEER[k]), cols.map((k, i) => ({ name: ["Capital", "Hours worked", "Human capital", "Productivity (TFP)"][i], values: pav.map(a => a[i + 1]) })), { total: { name: "GDP growth", values: pav.map(a => a[0]) }, unit: "percentage points", file: "growth_accounting_peers" });
    }
    const md = (dc || []).filter(r => r.country === "MYS");
    if (md.length) {
      const cols = ["consumption", "government", "investment", "net_exports"], spans = DECADES.filter(s => md.some(r => +r.year >= s[0] && +r.year <= s[1]));
      const av = spans.map(s => avgBy(md, ["gdp_growth", ...cols], s));
      const c = ctx.card(gaEl, { title: "Demand side: who bought the extra output", subtitle: "contributions to real GDP growth, percentage points a year, period averages", note: "From national accounts (World Bank WDI); computed by SEASC. Residual (statistical discrepancy, inventories) not shown.", wide: true });
      ctx.stackedBars(c, spans.map(lab), cols.map((k, i) => ({ name: ["Household consumption", "Government consumption", "Investment", "Net exports"][i], values: av.map(a => a[i + 1]) })), { total: { name: "GDP growth", values: av.map(a => a[0]) }, unit: "percentage points", file: "demand_contributions_malaysia" });
    }

    // Potential growth scenarios
    const pgEl = main.querySelector("#pg");
    const mp = (pot || []).filter(r => r.country === "MYS");
    if (mp.length) {
      const names = { baseline: "Baseline", reform: "Reform", targeted: "Targeted reform", downside: "Downside" };
      const scen = Object.keys(names).filter(s => mp.some(r => r.scenario === s));
      const hist = (my.length ? my : []).filter(r => +r.year >= 2000).map(r => ({ x: +r.year, label: r.year, value: +r.gdp_growth }));
      const series = [{ name: "Actual growth", points: hist, color: "var(--text2)" }, ...scen.map((s, i) => ({ name: names[s], points: mp.filter(r => r.scenario === s).map(r => ({ x: +r.year, label: r.year, value: +r.potential_growth })), color: ["var(--s1)", "var(--s3)", "var(--s7)", "var(--s2)"][i] }))];
      const c = ctx.card(pgEl, { title: "Potential growth under four scenarios", subtitle: "% a year", note: `${pm?.note || ""} Scenarios computed by SEASC.`, wide: true });
      ctx.lineChart(c, series, { unit: "%", file: "potential_growth_malaysia" });
      const base = mp.filter(r => r.scenario === "baseline");
      if (base.length) {
        const cols = ["capital", "labour", "human_capital", "tfp", "reallocation"];
        const spanA = [pm?.next5?.[0] || 2026, pm?.next5?.[1] || 2030], spanB = [spanA[1] + 1, pm?.end || 2035];
        const cats = [`${spanA[0]}–${String(spanA[1]).slice(2)}`, `${spanB[0]}–${String(spanB[1]).slice(2)}`];
        const av = [spanA, spanB].map(s => avgBy(base, ["potential_growth", ...cols], s));
        const cb = ctx.card(pgEl, { title: "What drives baseline potential growth", subtitle: "percentage points a year", note: "Labour follows UN working-age population projections, so ageing is built in. Reallocation: gains from moving workers out of agriculture." });
        ctx.stackedBars(cb, cats, cols.map((k, i) => ({ name: ["Capital", "Labour", "Human capital", "Productivity (TFP)", "Reallocation"][i], values: av.map(a => a[i + 1]) })), { total: { name: "Potential growth", values: av.map(a => a[0]) }, unit: "percentage points", file: "potential_drivers" });
      }
    }
    // Growth diagnostics
    const [dgn, wpp, wppp] = await Promise.all(["diagnostics.json", "wpp_series.csv", "wpp_projections.csv"].map(f => ctx.seasc(f)));
    const dm = dgn?.economies?.MYS, dgEl = main.querySelector("#dg");
    if (dm) {
      const bn = Object.fromEntries(dgn.branches.map(b => [b.id, b.name])), call = dm.call_f?.status === "clear" ? dm.call_f : dm.call;
      const items = Object.entries(dm.branches).map(([k, v]) => ({ name: bn[k] || k, value: v.score_f ?? v.score, highlight: k === call?.first, extra: `<div class="tu">${v.n} of ${v.of} indicators</div>` })).filter(d => d.value != null).sort((a, b) => a.value - b.value);
      const c = ctx.card(dgEl, { title: "Where Malaysia lags its income peers", subtitle: "score by branch of the Hausmann–Rodrik–Velasco tree; below 0 = weaker than expected at Malaysia's income, below −0.5 = possible binding constraint", note: `Benchmark: ${dgn.method.benchmark.split(":")[0]}${dm.call_f?.status === "clear" ? ", against fast-growing FDI-led economies" : ""}. Weakest branch: ${bn[call?.first] || "–"}. A screen for further study, not a diagnosis. Computed by SEASC.`, wide: true });
      ctx.barChart(c, items, { sort: false, unit: "score", file: "growth_diagnostics" });
    }
    // Demography
    const dmEl = main.querySelector("#dm"), W = (rows, id) => (rows || []).filter(r => r.country === "MYS" && r.indicator === id).map(r => ({ x: +r.year, label: r.year, value: +r.value }));
    if ((wpp || []).length) {
      const pair = (id, title, sub) => {
        const c = ctx.card(dmEl, { title, subtitle: sub, note: "Source: UN World Population Prospects (medium variant for projections); via SEASC." });
        const hist = W(wpp, id), proj = W(wppp, id).filter(p => !hist.length || p.x > hist[hist.length - 1].x - 1);
        ctx.lineChart(c, [{ name: "Estimate", points: hist }, { name: "Projection", points: proj, color: "var(--s2)" }], { zero: false, file: "wpp_" + id });
      };
      pair("WPP.TFR", "Births per woman", "total fertility rate (replacement ≈ 2.1)");
      pair("WPP.DEP.OLD", "Old-age dependency", "people aged 65+ per 100 aged 15–64");
      pair("WPP.POP.1564.ZS", "Working-age share of the population", "% aged 15–64; the peak marks the end of the demographic dividend");
      pair("WPP.MEDAGE", "Median age", "years");
    }
    if (meta) main.querySelector("#src").textContent = `Turning points, growth accounting, demand contributions, potential growth and the diagnostics screen are computed by SEASC (seasc.org) and synced to MyEcons on ${meta.synced}.`;
  },
};
