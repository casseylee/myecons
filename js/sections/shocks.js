const PEER = { MYS: "Malaysia", THA: "Thailand", IDN: "Indonesia", PHL: "Philippines", VNM: "Vietnam", SGP: "Singapore" };
const TYPES = { flood: "Flood", haze: "Haze", earthquake: "Earthquake", tsunami: "Tsunami", storm: "Storm", drought: "Drought", landslide: "Landslide" };

function status(m, v) {
  if (v == null || m.watch == null) return ["", "–"];
  const hi = m.dir > 0 ? v >= m.high : v <= m.high, wa = m.dir > 0 ? v >= m.watch : v <= m.watch;
  return hi ? ["st-high", "High"] : wa ? ["st-watch", "Watch"] : ["st-ok", "Normal"];
}

export default {
  id: "shocks", title: "Shocks & resilience",
  async render(main, ctx) {
    main.innerHTML = `<h2 class="h">Shocks & resilience</h2>
      <p class="lede">How the major downturns played out, how exposed the economy is now, and how current shocks — conflict in the Middle East, US–China tariffs, natural disasters, the ringgit — are reaching Malaysia.</p>
      <div class="grid" id="g"></div>
      <h2 class="h">Crisis look-back <small>real GDP against its pre-crisis trend</small></h2><div class="grid" id="cr"></div>
      <h2 class="h">Vulnerability check <small>early-warning indicators now, and on the eve of past crises</small></h2><div id="vu"></div>
      <h2 class="h">Shock watch</h2><div class="grid" id="sw"></div>
      <h2 class="h">The ringgit</h2><div class="grid" id="fx"></div>
      <h2 class="h">Energy prices and natural disasters</h2><div class="grid" id="en"></div>
      <h2 class="h">Climate exposure</h2><div class="grid" id="cl"></div>
      <p class="from-seasc" id="src"></p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Real GDP growth through the crises", ids: ["NY.GDP.MKTP.KD.ZG"], events: true, wide: true, from: 1980 });
    ctx.line(g, { title: "Quarterly real GDP growth", ids: ["gdp_real_q_yoy"], events: true, subtitle: "% on the same quarter a year earlier" });
    ctx.line(g, { title: "Unemployment rate (monthly)", ids: ["u_rate_m"], events: true });

    const F = ["crisis.json", "shock_watch.json", "fx.json", "fx_monthly.csv", "shock_energy.csv", "disasters.json", "policy_measures.csv", "meta.json"];
    const [cr, sw, fx, fxm, en, dis, pm, meta] = await Promise.all(F.map(f => ctx.seasc(f)));

    // --- Crisis look-back
    const crEl = main.querySelector("#cr");
    if (cr) {
      for (const k of cr.crises) {
        const b = cr.back[k.id]?.MYS; if (!b || !b.chart) continue;
        const act = b.chart.map(([y, v]) => ({ x: y, label: String(y), value: v }));
        const tr = b.chart.filter(r => r[2] != null).map(([y, , t]) => ({ x: y, label: String(y), value: t }));
        const facts = [b.fall ? `fell ${Math.abs(b.fall)}% peak to trough (${b.peak}–${b.trough})` : "no fall in annual GDP", b.recover != null ? `regained its peak after ${b.recover} year${b.recover === 1 ? "" : "s"}` : "", b.loss != null ? `cumulative output loss ${b.loss}% of trend over four years` : ""].filter(Boolean).join("; ");
        const c = ctx.card(crEl, { title: `${k.name} (${k.T})`, subtitle: `Malaysia's real GDP, ${k.T - 1} = 100, against the pre-crisis trend`, note: `GDP ${facts}. Average growth ${b.g_before}% in the decade before, ${b.g_after ?? "–"}% after.${(k.lv_banking || []).includes("MYS") ? " Systemic banking crisis (Laeven–Valencia)." : ""}` });
        ctx.lineChart(c, [{ name: "Actual", points: act }, { name: "Pre-crisis trend", points: tr, color: "var(--text2)" }], { zero: false, events: [{ x: k.T, title: `${k.T} · ${k.name}` }], file: `crisis_${k.id}` });
      }
      const rows = Object.keys(PEER).filter(c => cr.crises.some(k => cr.back[k.id]?.[c]));
      const c = ctx.card(crEl, { title: "Output loss: Malaysia and peers", subtitle: "cumulative gap to pre-crisis trend, crisis year and next three, % of trend GDP", note: "Laeven–Valencia convention; trend = average growth in the ten years before. Computed by SEASC." });
      ctx.stackedBars(c, rows.map(r => PEER[r]), cr.crises.map((k, i) => ({ name: k.name, values: rows.map(r => cr.back[k.id]?.[r]?.loss ?? null), color: ["var(--s1)", "var(--s2)", "var(--s3)"][i] })), { unit: "% of trend GDP", file: "crisis_output_loss" });
      const mp = (pm || []).filter(r => r.country === "MYS");
      if (mp.length) {
        const cc = ctx.card(crEl, { title: "How Malaysia responded", subtitle: `${mp.length} crisis measures`, note: "Compiled by SEASC from IMF, BNM and government sources; entries marked as drafts are under review.", wide: true });
        const ep = { afc: "AFC", gfc: "GFC", covid: "COVID-19" };
        cc.querySelector(".plot").innerHTML = `<div class="tablewrap" style="max-height:320px"><table><thead><tr><th>Date</th><th>Crisis</th><th>Measure</th><th>Source</th></tr></thead><tbody>${
          mp.sort((a, b) => a.date.localeCompare(b.date)).map(r => `<tr><td>${r.date}</td><td>${ep[r.episode] || r.episode}</td><td>${r.measure}</td><td>${r.source_url ? `<a href="${r.source_url}" target="_blank" rel="noopener">source</a>` : ""}</td></tr>`).join("")}</tbody></table></div>`;
        cc.querySelector(".btns").hidden = true;
      }
    }

    // --- Vulnerability check
    if (cr?.vuln) {
      const V = cr.vuln.values.MYS || {}, [e1, e2] = cr.vuln.eve;
      const ms = cr.vuln.measures.filter(m => V[m.id]);
      const cell = (m, v) => { const [cls, lab] = status(m, v); return v == null ? `<td>–</td>` : `<td><span class="st ${cls}">${lab}</span> ${ctx.fmt(v)}</td>`; };
      main.querySelector("#vu").innerHTML = `<div class="card"><div class="scroll"><table><thead><tr><th>Indicator</th><th>Latest</th><th>Eve of GFC (${e2})</th><th>Eve of AFC (${e1})</th><th>Watch / high mark</th></tr></thead><tbody>${
        ms.map(m => { const v = V[m.id]; return `<tr><td title="${m.basis}">${m.label} <span class="muted">(${m.unit})</span></td>${cell(m, v.latest?.[0])}${cell(m, v[String(e2)])}${cell(m, v[String(e1)])}<td class="muted">${m.watch ?? "–"} / ${m.high ?? "–"}${v.latest ? ` · latest ${v.latest[1]}` : ""}</td></tr>`; }).join("")}</tbody></table></div>
        <p class="note">${cr.note} Hover an indicator for the basis of its marks. Sources: ${cr.sources.join(", ")}. Computed by SEASC.</p></div>`;
    }

    // --- Shock watch
    const swEl = main.querySelector("#sw");
    if (sw) {
      const me = sw.cases.find(c => c.id === "mideast-2026");
      if (me) {
        const oil = me.commodities?.POILAPSP;
        if (oil) {
          const c = ctx.card(swEl, { title: me.title, subtitle: `${oil.name}, index; conflict from ${me.start}`, note: `${me.summary} Oil is ${oil.chg_latest}% above its pre-conflict level (${oil.latest}). Source: World Bank Pink Sheet; SEASC shock watch.`, wide: true });
          ctx.lineChart(c, [{ name: "Crude oil", points: oil.series.map(([p, v]) => ({ x: +p.slice(0, 4) + (+p.slice(5) - 1) / 12, label: p, value: v })) }], { zero: false, events: [{ x: 2026 + 1 / 12, title: `${me.start} · conflict begins` }], file: "oil_price" });
        }
        const cpi = me.cpi?.MYS;
        if (cpi) {
          const lab = { _T: "All items", CP01: "Food", CP04: "Housing and utilities", CP07: "Transport" };
          const c = ctx.card(swEl, { title: "Malaysian inflation since the conflict began", subtitle: "% on a year earlier, by CPI group", note: "Source: national CPI via SEASC shock watch." });
          ctx.lineChart(c, Object.keys(lab).filter(k => cpi[k]).map(k => ({ name: lab[k], points: Object.entries(cpi[k]).map(([p, v]) => ({ x: +p.slice(0, 4) + (+p.slice(5) - 1) / 12, label: p, value: v })) })), { events: [{ x: 2026 + 1 / 12, title: "Conflict begins" }], unit: "%", file: "cpi_groups_mideast" });
        }
      }
      const uc = sw.cases.find(c => c.id === "us-china-2018"), y = uc?.econ?.MYS?.years;
      if (y) {
        const s = (k, n) => ({ name: n, points: Object.entries(y).filter(([, v]) => v[k] != null).map(([yr, v]) => ({ x: +yr, label: yr, value: v[k] })) });
        const c = ctx.card(swEl, { title: uc.title, subtitle: "% shares", note: `${uc.summary.slice(0, 260)}… Computed by SEASC.` });
        ctx.lineChart(c, [s("x_us_sh", "Exports going to the US"), s("m_cn_sh", "Imports from China"), s("va_to_us", "Value added ending in US demand*")], { events: [{ x: 2018.5, title: "2018-07 · US tariffs on China" }, { x: 2025.25, title: "2025-04 · US tariffs on Southeast Asia" }], unit: "%", file: "us_china_exposure" });
      }
      const other = sw.cases.filter(c => !["mideast-2026", "us-china-2018"].includes(c.id));
      const c = ctx.card(swEl, { title: "More cases on SEASC", subtitle: "the full shock watch covers all of Southeast Asia" });
      c.querySelector(".plot").innerHTML = `<ul class="plain">${other.map(k => `<li><b>${k.title}</b> <span class="muted">${k.type}${k.start ? " · " + k.start.slice(0, 7) : ""}</span></li>`).join("")}</ul><p><a href="https://seasc.org" target="_blank" rel="noopener">Open the shock watch on seasc.org ↗</a></p>`;
      c.querySelector(".btns").hidden = true;
    }

    // --- Ringgit
    const fxEl = main.querySelector("#fx"), mf = (fxm || []).filter(r => r.country === "MYS");
    if (mf.length) {
      const P = s => mf.filter(r => r.series === s).map(r => ({ x: +r.period.slice(0, 4) + (+r.period.slice(5, 7) - 1) / 12, label: r.period, value: +r.value }));
      const reg = (fx?.regimes?.MYS || []).map(r => ({ start: +r.from.slice(0, 4), end: r.to ? +r.to.slice(0, 4) - 1 : 2030, label: r.kind === "peg" ? "Peg" : "Managed float" }));
      const evs = (fx?.episodes || []).map(e => ({ x: +e.start.slice(0, 4) + (+e.start.slice(5) - 1) / 12, title: `${e.start} · ${e.label}` }));
      const c = ctx.card(fxEl, { title: "Ringgit per US dollar", subtitle: "monthly average; shading marks exchange-rate regimes", note: `Source: ${fx?.sources?.xru || "BIS"}; regimes and episodes from SEASC.`, wide: true });
      ctx.lineChart(c, [{ name: "RM per US$", points: P("usd") }], { zero: false, bands: reg, events: evs, eventTol: 0.1, file: "ringgit_usd" });
      const c2 = ctx.card(fxEl, { title: "Real effective exchange rate", subtitle: "index; trade-weighted, adjusted for inflation (higher = stronger ringgit)", note: "Computed by SEASC from BIS exchange rates and CPIs." });
      ctx.lineChart(c2, [{ name: "Real effective rate", points: P("reer") }, { name: "Trend", points: P("reer_trend"), color: "var(--text2)" }], { zero: false, events: evs, eventTol: 0.1, file: "ringgit_reer" });
      const mv = fx?.episode_moves?.MYS;
      if (mv) {
        const ep = Object.fromEntries((fx.episodes || []).map(e => [e.id, e]));
        const c3 = ctx.card(fxEl, { title: "How far the ringgit fell in each episode", subtitle: "largest depreciation against the US dollar from the start of the episode, %", note: `${fx.misalignment?.MYS ? `SEASC's equilibrium model puts the ringgit ${Math.abs(fx.misalignment.MYS.mis)}% ${fx.misalignment.MYS.mis < 0 ? "below" : "above"} its fundamental value in ${fx.misalignment.MYS.year}. ` : ""}Computed by SEASC.` });
        ctx.barChart(c3, Object.entries(mv).filter(([, v]) => v.usd).map(([k, v]) => ({ name: `${ep[k]?.label || k} (${ep[k]?.start?.slice(0, 4) || ""})`, value: v.usd.max_dep, extra: `<div class="tu">trough ${v.usd.at}${v.usd.censored ? " · still under way" : ""}</div>` })), { sort: false, unit: "% depreciation", file: "ringgit_episodes" });
      }
    }

    // --- Energy and disasters
    const enEl = main.querySelector("#en"), me2 = (en || []).filter(r => r.country === "MYS");
    if (me2.length) {
      const c = ctx.card(enEl, { title: "What a 10% rise in energy prices does to Malaysian prices", subtitle: "effect on the producer price level, %, input–output price model", note: `Two channels: a 10% rise in imported crude oil, gas and coal (refined fuel prices held fixed), and a 10% rise in refined fuel prices. They add up. Effect on consumer prices in ${me2[me2.length - 1].year}: ${(+me2[me2.length - 1].cpi2 + +me2[me2.length - 1].cpi8).toFixed(2)}%. Wages and margins held fixed. Computed by SEASC from ADB MRIO.` });
      ctx.stackedBars(c, me2.map(r => r.year), [{ name: "Imported crude, gas and coal", values: me2.map(r => +r.ppi2) }, { name: "Refined fuel", values: me2.map(r => +r.ppi8) }], { total: { name: "Both", values: me2.map(r => +r.ppi2 + +r.ppi8) }, unit: "% per 10% energy price rise", file: "energy_price_passthrough" });
    }
    if (dis) {
      const ev = dis.catalogue.filter(e => e.country === "MYS").sort((a, b) => a.start.localeCompare(b.start));
      const c = ctx.card(enEl, { title: "Natural disasters in Malaysia", subtitle: `${ev.length} catalogued events since ${dis.first}`, note: "Severity: 1 = regional, 2 = national. The catalogue is a SEASC draft under review." });
      c.querySelector(".plot").innerHTML = `<div class="tablewrap" style="max-height:300px"><table><thead><tr><th>Start</th><th>Event</th><th>Type</th><th>Severity</th></tr></thead><tbody>${
        ev.map(e => `<tr><td>${e.start}</td><td>${e.name}<br><span class="muted">${e.note}</span></td><td>${TYPES[e.type] || e.type}</td><td>${e.severity}</td></tr>`).join("")}</tbody></table></div>`;
      c.querySelector(".btns").hidden = true;
      const r = dis.results?.gdp?.all;
      if (r?.path) {
        const c2 = ctx.card(enEl, { title: "What disasters do to GDP across Southeast Asia", subtitle: "average effect on the level of real GDP, %, by years after the event (pooled across the region); grey lines ±1 standard error", note: `Local projections over ${r.n ?? ""} economy-years in ${r.n_econ ?? ""} economies; the effect is not statistically different from zero where the band spans zero (verdict: ${r.verdict}). Computed by SEASC.` });
        ctx.lineChart(c2, [{ name: "Effect", points: r.path.map(p => ({ x: p.h, label: `year ${p.h}`, value: p.b })) }, { name: "+1 s.e.", points: r.path.map(p => ({ x: p.h, label: `year ${p.h}`, value: p.b + p.se })), color: "var(--grid)" }, { name: "−1 s.e.", points: r.path.map(p => ({ x: p.h, label: `year ${p.h}`, value: p.b - p.se })), color: "var(--grid)" }], { unit: "% of GDP level", file: "disaster_gdp_effect" });
      }
    }
    // Climate
    const clEl = main.querySelector("#cl"), S = (id, c = "MYS") => ctx.seascSeries(id, c);
    const nd = await Promise.all(["MYS", "THA", "IDN", "VNM"].map(async c => ({ name: PEER[c], points: await S("CLM.NDGAIN", c) })));
    const k1 = ctx.card(clEl, { title: "Readiness for climate change (ND-GAIN)", subtitle: "index, 0 to 100 (higher = better prepared)", note: "Source: Notre Dame Global Adaptation Initiative; via SEASC." });
    ctx.lineChart(k1, nd, { zero: false, file: "ndgain" });
    const inf = await Promise.all([["CLM.INFORM.NAT", "Natural hazard and exposure"], ["CLM.INFORM.VU", "Vulnerability"], ["CLM.INFORM.CC", "Lack of coping capacity"], ["CLM.INFORM", "Overall risk"]].map(async ([k, n]) => ({ name: n, points: await S(k) })));
    const k2 = ctx.card(clEl, { title: "Disaster and climate risk (INFORM)", subtitle: "score, 0 to 10 (higher = more risk)", note: "Source: European Commission JRC INFORM Risk Index; via SEASC." });
    ctx.lineChart(k2, inf, { file: "inform_risk" });
    if (meta) main.querySelector("#src").textContent = `Crisis look-back, vulnerability check, shock watch, exchange-rate, energy and disaster analysis are computed by SEASC (seasc.org) and synced to MyEcons on ${meta.synced}.`;
  },
};
