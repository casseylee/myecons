// Semiconductors: Malaysia's place in the global chip value chain. Built on SEASC's technology-trade, supply-chain,
// Taiwan-scenario and input-output research (synced weekly), plus BNM lending data.
const PEER = { MYS: "Malaysia", SGP: "Singapore", PHL: "Philippines", VNM: "Vietnam", THA: "Thailand", IDN: "Indonesia" };
const NODE = { CHN: "China", TWN: "Taiwan", HKG: "Hong Kong", JPN: "Japan", KOR: "Korea", IND: "India", USA: "United States", MEX: "Mexico", EU: "European Union", ROW: "Rest of world", SGP: "Singapore", PHL: "Philippines", VNM: "Vietnam", THA: "Thailand", IDN: "Indonesia", MYS: "Malaysia", BRN: "Brunei", KHM: "Cambodia", LAO: "Laos", MMR: "Myanmar", TLS: "Timor-Leste" };
// Value-chain ladder, upstream to downstream (SEASC technology basket item codes)
const LADDER = [
  ["Materials", ["silicon", "rare", "sc_gas", "sc_gage"]],
  ["Front-end inputs", ["wafer", "sc_fabin", "sc_optic"]],
  ["Equipment", ["sc_front", "sc_back", "sc_test", "sc_inspect"]],
  ["Chips", ["chip_logic", "chip_mem", "chip_amp", "chip_oth", "semi", "memcard"]],
  ["Chip parts", ["chip_part"]],
  ["Components", ["epart", "cpart", "hdd", "tpart"]],
  ["Final goods", ["comp", "server", "switch", "net", "phone", "tv"]],
];

export default {
  id: "semis", title: "Semiconductors",
  async render(main, ctx) {
    main.innerHTML = `<h2 class="h">Semiconductors</h2>
      <p class="lede">Malaysia has been a hub for chip assembly, packaging and testing since the 1970s, when Penang's free-trade zone drew the first US chipmakers. Where does it stand in today's global chip value chain, how far has it moved up it, and how exposed is it to a shock in Taiwan?</p>
      <div class="findings" id="kf"></div>
      <h2 class="h">Chips</h2><div class="grid" id="ch"></div>
      <h2 class="h">Along the value chain <small>from materials to finished electronics</small></h2><div class="grid" id="vc"></div>
      <h2 class="h">Trading partners in the chain</h2><div class="grid" id="fl"></div>
      <h2 class="h">The electrical and electronics industry in the economy</h2><div class="grid" id="io"></div>
      <h2 class="h">Exposure to Taiwan</h2><div class="grid" id="tw"></div>
      <p class="from-seasc" id="src"></p>`;
    const $ = s => main.querySelector(s);
    const [tt, tm, fl, gs, gm, ns, sw, cyc, meta] = await Promise.all(["tech_trade.csv", "tech_meta.json", "tech_flows.json", "gvc_sectors.csv", "gvc_meta.json", "net_sectors.csv", "shock_watch.json", "tech_cycles.csv", "meta.json"].map(f => ctx.seasc(f)));
    if (!tt?.length) { $("#ch").innerHTML = `<p class="empty">Semiconductor data appear after the next sync with SEASC.</p>`; return; }
    const B = tm?.basket || {}, lab = k => (B[k]?.label || k).replace(/ \((.*)\)$/, " ($1)");
    const row = (c, k, y) => tt.find(r => r.country === c && r.item === k && (!y || r.year === String(y)));
    const ser = (c, k, col) => tt.filter(r => r.country === c && r.item === k && r[col] !== "").map(r => ({ x: +r.year, label: r.year, value: +r[col] })).sort((a, b) => a.x - b.x);
    const Y = Math.max(...tt.filter(r => r.country === "MYS").map(r => +r.year));
    const v = (k, col) => { const r = row("MYS", k, Y); return r && r[col] !== "" ? +r[col] : null; };
    const src = `Source: UN Comtrade via SEASC technology-trade analysis (HS codes per OECD semiconductor taxonomy).`;

    // Findings
    const tw = sw?.cases?.find(c => c.id === "taiwan-scenarios"), te = tw?.econ?.MYS;
    const back = ["chip_part", "sc_test", "chip_amp", "sc_back"].map(k => ({ k, xw: v(k, "xw") })).filter(d => d.xw != null).sort((a, b) => b.xw - a.xw);
    $("#kf").innerHTML = [
      ["Weight", `Chips are ${ctx.fmt(v("chips", "xs"))}% of Malaysia's exports`, `Malaysia supplied ${ctx.fmt(v("chips", "xw"))}% of world chip exports in ${Y}, ${ctx.fmt(v("chips", "rca"))} times its share of world trade overall (revealed comparative advantage).`],
      ["Niche", `Strongest in the back end: ${lab(back[0].k).toLowerCase()} at ${ctx.fmt(back[0].xw)}% of world exports`, back.slice(1).map(d => `${lab(d.k)} ${ctx.fmt(d.xw)}%`).join("; ") + `. Front-end inputs such as silicon wafers: ${ctx.fmt(v("wafer", "xw"))}%.`],
      ["Mix", `Analog and logic chips lead`, `World export shares by chip type: analog ${ctx.fmt(v("chip_amp", "xw"))}%, logic ${ctx.fmt(v("chip_logic", "xw"))}%, other ICs ${ctx.fmt(v("chip_oth", "xw"))}%, memory ${ctx.fmt(v("chip_mem", "xw"))}%.`],
      te ? ["Taiwan", `${ctx.fmt(te.chip_tw)}% of Malaysia's chip imports come from Taiwan`, `and ${ctx.fmt(te.comp_tw)}% of its electronic component imports (${tw.chain_year}). A blockade would hit inputs to Malaysia's assembly and test plants.`] : null,
    ].filter(Boolean).map(([k, h, p]) => `<div class="card finding"><span class="kicker">${k}</span><h3>${h}</h3><p>${p}</p></div>`).join("");

    // Chips
    const ch = $("#ch");
    const c1 = ctx.card(ch, { title: "Share of world chip exports", subtitle: "integrated circuits and discrete semiconductors, % of world exports", note: src, wide: true });
    ctx.lineChart(c1, ["MYS", "SGP", "PHL", "VNM", "THA"].map(c => ({ name: PEER[c], points: ser(c, "chips", "xw") })), { unit: "% of world exports", events: ctx.eventMarks(), file: "world_chip_share" });
    const types = ["chip_amp", "chip_logic", "chip_oth", "chip_mem", "semi", "memcard"].map(k => ({ name: lab(k), value: v(k, "xw"), extra: `<div class="tu">RCA ${v(k, "rca") ?? "–"}; ${ctx.fmt(v(k, "xs"))}% of Malaysia's exports</div>` })).filter(d => d.value != null);
    const c2 = ctx.card(ch, { title: `What kind of chips, ${Y}`, subtitle: "Malaysia's share of world exports by type, %", note: src });
    ctx.barChart(c2, types, { unit: "% of world exports", file: "chip_types" });
    const c3 = ctx.card(ch, { title: "Moving up? Price per kilo against the world", subtitle: "relative export unit value (1 = world average): above 1 = higher-value products", note: "Export-weighted unit values (US$ per kg) relative to the world. A rough indicator of quality or sophistication within each product group. " + src });
    ctx.lineChart(c3, [["chips", "Chips"], ["semi", "Discrete semiconductors"], ["sc_equip", "Chip-making equipment"], ["ict_part", "Electronic parts"]].map(([k, n]) => ({ name: n, points: ser("MYS", k, "ruv") })), { zero: false, file: "unit_values" });
    const c4 = ctx.card(ch, { title: "Exports of chips, index", subtitle: "export value, 2015 = 100", note: src });
    ctx.lineChart(c4, [["chips", "Chips"], ["chip_part", "Chip parts"], ["sc_equip", "Chip-making equipment"]].map(([k, n]) => ({ name: n, points: ser("MYS", k, "xidx") })), { file: "chip_export_index" });

    // Value chain
    const vc = $("#vc");
    const items = LADDER.flatMap(([stage, ks]) => ks.map(k => ({ stage, k, xw: v(k, "xw"), ntr: v(k, "ntr"), rca: v(k, "rca") }))).filter(d => d.xw != null);
    const c5 = ctx.card(vc, { title: `Malaysia's share of world exports along the chain, ${Y}`, subtitle: "% of world exports, upstream (top) to downstream (bottom)", note: "Hover for the stage and Malaysia's net trade ratio (exports minus imports over their sum: +1 = exports only, −1 = imports only). " + src, wide: true });
    ctx.barChart(c5, items.map(d => ({ name: `${d.stage}: ${lab(d.k)}`, value: d.xw, highlight: d.xw >= 10, extra: `<div class="tu">net trade ratio ${d.ntr ?? "–"}; RCA ${d.rca ?? "–"}</div>` })), { sort: false, unit: "% of world exports", file: "value_chain_ladder" });
    const c6 = ctx.card(vc, { title: "Net exporter or importer, by stage", subtitle: "net trade ratio: (exports − imports) / (exports + imports)", note: "Above zero = Malaysia sells more than it buys. " + src });
    ctx.lineChart(c6, [["wafer", "Silicon wafers"], ["sc_equip", "Chip-making equipment"], ["chips", "Chips"], ["ict_part", "Electronic parts"], ["ict_final", "Finished electronics"]].map(([k, n]) => ({ name: n, points: ser("MYS", k, "ntr") })), { file: "net_trade_by_stage" });
    const c7 = ctx.card(vc, { title: "Comparative advantage over time", subtitle: "revealed comparative advantage (Balassa): above 1 = specialised", note: src });
    ctx.lineChart(c7, [["chips", "Chips"], ["chip_part", "Chip parts"], ["sc_test", "Test instruments"], ["ict_final", "Finished electronics"]].map(([k, n]) => ({ name: n, points: ser("MYS", k, "rca") })), { zero: false, file: "rca_chain" });
    const cy = (cyc || []).filter(r => r.series === "ict_x"), cs = k => cy.filter(r => r.country === k).map(r => ({ x: +r.year, label: r.year, value: +r.short * 100 }));
    if (cs("MYS").length) {
      const c8 = ctx.card(vc, { title: "The electronics cycle", subtitle: "electronics and ICT exports, short-cycle component, % from trend", note: "Christiano–Fitzgerald band-pass filter (2–8 years). Computed by SEASC." });
      ctx.lineChart(c8, [{ name: "Malaysia", points: cs("MYS") }, { name: "World", points: cs("WLD"), color: "var(--text2)" }], { unit: "% from trend", events: ctx.eventMarks(), file: "electronics_cycle" });
    }

    // Flows
    const flEl = $("#fl"), ch0 = fl?.chains?.elec;
    if (ch0) {
      const yrs = Object.keys(ch0.years).sort(), yl = yrs[yrs.length - 1], F = ch0.years[yl].flows;
      const stg = ch0.stages;
      const tbl = (dir) => stg.map((s, i) => {
        const fs = F.filter(x => x[0] === i && (dir === "in" ? x[2] === "MYS" : x[1] === "MYS")).sort((a, b) => b[3] - a[3]).slice(0, 4);
        return `<tr><td>${s}</td><td>${fs.map(x => `${NODE[dir === "in" ? x[1] : x[2]] || x[1]} <span class="muted">${ctx.fmt(x[3])}</span>`).join(", ") || "–"}</td></tr>`;
      }).join("");
      const c9 = ctx.card(flEl, { title: `Where Malaysia's chain inputs come from, ${yl}`, subtitle: "largest suppliers at each stage; size = % of the chain's final-stage world trade" });
      c9.querySelector(".plot").innerHTML = `<table><thead><tr><th>Stage</th><th>From</th></tr></thead><tbody>${tbl("in")}</tbody></table>`;
      c9.querySelector(".note").textContent = "Importer-reported bilateral trade (Taiwan mirrored from partner data); EU as one. Computed by SEASC from UN Comtrade.";
      c9.querySelector(".btns").hidden = true;
      const c10 = ctx.card(flEl, { title: `Where Malaysia's chain exports go, ${yl}`, subtitle: "largest buyers at each stage; size = % of the chain's final-stage world trade" });
      c10.querySelector(".plot").innerHTML = `<table><thead><tr><th>Stage</th><th>To</th></tr></thead><tbody>${tbl("out")}</tbody></table>`;
      c10.querySelector(".note").textContent = "Malaysia sells chips mainly to China, Singapore, Hong Kong and the United States, much of it for assembly into finished goods elsewhere. Computed by SEASC.";
      c10.querySelector(".btns").hidden = true;
      // Malaysia's chip flows with main partners across years
      const partners = ["CHN", "TWN", "USA", "SGP", "JPN", "KOR", "EU"];
      const pf = dir => partners.map(p => ({ name: NODE[p], points: yrs.map(y => { const x = ch0.years[y].flows.find(f => f[0] === 2 && (dir === "in" ? f[1] === p && f[2] === "MYS" : f[1] === "MYS" && f[2] === p)); return x ? { x: +y, label: y, value: x[3] } : null; }).filter(Boolean) })).filter(s => s.points.length);
      const c11 = ctx.card(flEl, { title: `Chip imports by source, ${yl}`, subtitle: "Malaysia's chip imports, % of world chip-chain final-stage trade; hover for earlier years", note: "Computed by SEASC." });
      ctx.barChart(c11, pf("in").map(s => ({ name: s.name, value: s.points[s.points.length - 1].value, extra: `<div class="tu">${s.points.map(p => p.label + ": " + ctx.fmt(p.value)).join(" · ")}</div>` })).sort((a, b) => b.value - a.value), { unit: "% of chain trade", file: "chip_imports_by_source" });
    }

    // IO and finance
    const io = $("#io"), c14 = (gs || []).filter(r => r.country === "MYS" && r.sector === "c14").map(r => ({ x: +r.year, label: r.year, exp: +r.exports, fva: +r.fva_share }));
    if (c14.length) {
      const c12 = ctx.card(io, { title: "Foreign content of electrical and electronics exports", subtitle: "foreign value added, % of the sector's gross exports", note: `Electrical and optical equipment (ADB MRIO sector c14). ${gm?.attribution || ""} Computed by SEASC.` });
      ctx.lineChart(c12, [{ name: "Malaysia", points: c14.map(p => ({ x: p.x, label: p.label, value: p.fva })) }, ...["SGP", "PHL", "VNM", "THA"].map(c => ({ name: PEER[c], points: (gs || []).filter(r => r.country === c && r.sector === "c14").map(r => ({ x: +r.year, label: r.year, value: +r.fva_share })) }))].slice(0, 4), { unit: "% of exports", file: "ee_foreign_content" });
    }
    const n14 = (ns || []).filter(r => r.country === "MYS" && r.sector === "c14");
    if (n14.length) {
      const c13 = ctx.card(io, { title: "Electrical and electronics share of the economy", subtitle: "value added, % of GDP (ADB MRIO)", note: "Input–output estimate; sector c14 covers electrical and optical equipment. Computed by SEASC." });
      ctx.lineChart(c13, [{ name: "Value added share", points: n14.map(r => ({ x: +r.year, label: r.year, value: +r.va_share })) }], { unit: "% of GDP", file: "ee_va_share" });
      const lst = n14[n14.length - 1];
      const c15 = ctx.card(io, { title: `How the industry is wired into the economy, ${lst.year}`, subtitle: "input–output linkages of electrical and optical equipment" });
      c15.querySelector(".plot").innerHTML = `<table><tbody>
        <tr><td>Backward linkage (pull on domestic suppliers; 1 = average sector)</td><td>${ctx.fmt(+lst.bl)}</td></tr>
        <tr><td>Forward linkage (push to domestic users; 1 = average)</td><td>${ctx.fmt(+lst.fl)}</td></tr>
        <tr><td>Key sector (both above 1)</td><td>${+lst.key ? "Yes" : "No"}</td></tr>
        <tr><td>Domestic share of the output multiplier</td><td>${ctx.fmt(+lst.dom_depth)}%</td></tr>
        <tr><td>Foreign value added in its output</td><td>${ctx.fmt(+lst.foreign_va)}%</td></tr>
        <tr><td>Upstreamness (steps from final demand)</td><td>${ctx.fmt(+lst.upstream)}</td></tr></tbody></table>`;
      c15.querySelector(".note").textContent = "A low domestic share and high foreign content mean the industry imports much of what it processes: the classic assembly-and-test enclave question. Computed by SEASC from ADB MRIO.";
      c15.querySelector(".btns").hidden = true;
    }
    ctx.line(io, { title: "Bank lending to electrical and electronics manufacturers", ids: ["bnm_loans_ee_m"], subtitle: "loans outstanding, RM billion", note: "Banking system, electrical machinery manufacturing (BNM sector classification)." });
    ctx.line(io, { title: "Share of manufacturing credit", ids: ["bnm_loans_ee_share_m"], subtitle: "electrical and electronics, % of bank loans to manufacturing" });

    // Taiwan
    const twEl = $("#tw");
    if (te) {
      const c16 = ctx.card(twEl, { title: "How much Malaysia's chain depends on Taiwan", subtitle: `share of Malaysia's imports at each stage that come from Taiwan, %, ${tw.chain_year}`, note: "Computed by SEASC from UN Comtrade (Taiwan mirrored from partner data)." });
      const imp = tw.chain.years[tw.chain_year].imp.MYS || {}, exp = tw.chain.years[tw.chain_year].exp?.MYS || {};
      ctx.barChart(c16, tw.chain.stages.map((s, i) => ({ name: s.split(" (")[0], value: imp[i] ?? null, extra: `<div class="tu">exports to Taiwan: ${exp[i] ?? "–"}% of the stage</div>` })), { sort: false, unit: "% of imports from Taiwan", file: "taiwan_dependence" });
      const sc = tw.scenarios, bm = tw.benchmarks?.MYS;
      const c17 = ctx.card(twEl, { title: "Taiwan crisis scenarios", subtitle: "what SEASC models (scenarios, not forecasts)" });
      c17.querySelector(".plot").innerHTML = `<ul class="plain">${Object.values(sc).map(s => `<li><b>${s.label}</b>: ${s.text.split(". ").slice(0, 2).join(". ")}.</li>`).join("")}</ul>
        <table><tbody><tr><td>Malaysia's imports from North-East Asia</td><td>${ctx.fmt(te.m_nea)}% of GDP</td></tr>
        <tr><td>Imports from Taiwan</td><td>${ctx.fmt(te.m_tw)}% of GDP (${ctx.fmt(te.m_tw_sh)}% of imports)</td></tr>
        <tr><td>Taiwan's value added in Malaysian output</td><td>${ctx.fmt(te.va_tw)}%</td></tr>
        <tr><td>Electrical and electronics share of GDP</td><td>${ctx.fmt(te.va14)}%</td></tr>
        ${bm ? `<tr><td>Outside estimate (${bm.source})</td><td>losses of ${bm.crisis[0]}–${bm.crisis[1]}% of GDP in a crisis; ${bm.conflict[0]}–${bm.conflict[1]}% in a war</td></tr>` : ""}</tbody></table>
        <p><a href="https://seasc.org" target="_blank" rel="noopener">Full scenario analysis for Southeast Asia on seasc.org ↗</a></p>`;
      c17.querySelector(".note").textContent = "Scenario assumptions from Bloomberg Economics and others, as documented by SEASC.";
      c17.querySelector(".btns").hidden = true;
    }
    if (meta) $("#src").textContent = `Technology trade, supply-chain flows, input–output and Taiwan-scenario analysis are by SEASC (seasc.org), synced to MyEcons on ${meta.synced}; lending data from Bank Negara Malaysia.`;
  },
};
