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
      <p class="lede" id="lede">Malaysia has been a hub for chip assembly, packaging and testing since the 1970s. Where does it stand in today's global chip value chain, how far has it moved up it, and how exposed is it to a shock in Taiwan?</p>
      <div class="findings" id="kf"></div>
      <h2 class="h">Inside the industry <small>firms, jobs, pay and value added, 2010 and 2022</small></h2><div class="grid" id="in"></div>
      <h2 class="h">Chips</h2><div class="grid" id="ch"></div>
      <h2 class="h">Along the value chain <small>from materials to finished electronics</small></h2><div class="grid" id="vc"></div>
      <h2 class="h">The innovation gap</h2><div class="grid" id="inn"></div>
      <h2 class="h">Trading partners in the chain</h2><div id="flmap"></div><div class="grid" id="fl"></div>
      <h2 class="h">Supply-chain dynamics <small>what monthly co-movement says about how the chain is organised</small></h2><div id="dyn"></div>
      <h2 class="h">AI hardware through Malaysia <small>following AI chips, boards and servers by proxy</small></h2><div id="aih"></div>
      <h2 class="h">Gravity: Malaysia in the world chip-trade network <small>what drives trade between economies, and where Malaysia stands out</small></h2><div id="grav"></div>
      <h2 class="h">Network analysis: the trade web <small>centrality, communities and backbone, under HS and BEC classifications</small></h2><div id="net"></div>
      <h2 class="h">Fragmentation: is the chip trade web splitting into blocs? <small>UN voting, Pax Silica and WAICO, and the US–China pair</small></h2><div id="frag"></div>
      <h2 class="h">The electrical and electronics industry in the economy</h2><div class="grid" id="io"></div>
      <h2 class="h">Exposure to Taiwan</h2><div class="grid" id="tw"></div>
      <h2 class="h">Policy: NIMP 2030 and the National Semiconductor Strategy</h2><div class="grid" id="pol"></div>
      <h2 class="h">Pitfalls and risks</h2><div class="grid" id="risk"></div>
      <p class="from-seasc" id="src"></p>`;
    const $ = s => main.querySelector(s);
    const [tt, tm, fl, gs, gm, ns, sw, cyc, meta] = await Promise.all(["tech_trade.csv", "tech_meta.json", "tech_flows.json", "gvc_sectors.csv", "gvc_meta.json", "net_sectors.csv", "shock_watch.json", "tech_cycles.csv", "meta.json"].map(f => ctx.seasc(f)));
    const P = await ctx.manual("semis_paper.json"), cite = "Lee and Hutchinson (2026)";
    if (P) {
      const h = P.headline;
      $("#lede").innerHTML = `Malaysia has been a hub for chip assembly, packaging and testing since the early 1970s, when Penang courted US, Japanese and European chipmakers with tailored incentives and dedicated infrastructure. The industry has since spread to clusters in ${h.clusters.slice(1).join(", ").replace(/, ([^,]*)$/, " and $1")}. It employs some ${Math.round(h.jobs_2022 / 1000)},000 workers, exported about US$${h.exports_2024_usd_bn} billion in 2024, and handles an estimated ${h.global_trade_share}% of global semiconductor trade and ${h.global_atp_share}% of global assembly, test and packaging (${cite}). Where does it stand in the value chain, how far has it moved up, and how exposed is it?`;
    }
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
      // Flow diagram: how Malaysia's stages link suppliers to buyers
      const yrsAll = Object.keys(ch0.years).sort();
      const need = y => { const F = ch0.years[y].flows; return ch0.stages.reduce((s, _, i) => s + Math.max(...["in", "out"].map(d => F.filter(f => f[0] === i && (d === "in" ? f[2] === "MYS" && f[1] !== "MYS" : f[1] === "MYS" && f[2] !== "MYS")).reduce((a, f) => a + f[3], 0))), 0); };
      const kk = 380 / Math.max(...yrsAll.map(need));
      const host = $("#flmap");
      const drawMap = y => {
        host.innerHTML = "";
        const F = ch0.years[y].flows;
        const share = (st, dir, p) => { const f = F.filter(x => x[0] === st && (dir === "in" ? x[2] === "MYS" : x[1] === "MYS")); const t = f.reduce((a, x) => a + x[3], 0); return 100 * f.filter(x => (dir === "in" ? x[1] : x[2]) === p).reduce((a, x) => a + x[3], 0) / t; };
        const topOf = (st, dir) => { const f = F.filter(x => x[0] === st && (dir === "in" ? x[2] === "MYS" : x[1] === "MYS") && (dir === "in" ? x[1] : x[2]) !== "ROW").sort((a, b) => b[3] - a[3]); return f[0] ? (dir === "in" ? f[0][1] : f[0][2]) : null; };
        const the = c => (["USA", "EU"].includes(c) ? "the " : "") + NODE[c];
        const cin = topOf(2, "in"), cout = topOf(2, "out");
        const sumS = (st, dir) => F.filter(x => x[0] === st && (dir === "in" ? x[2] === "MYS" && x[1] !== "MYS" : x[1] === "MYS" && x[2] !== "MYS")).reduce((a, x) => a + x[3], 0);
        const cc = ctx.card(host, { title: "How Malaysia sits in the electronics and chip supply chain", subtitle: `imports by supplier (left) and exports by buyer (right) at each stage of the chain, ${y}`, wide: true,
          note: `In ${y}, Malaysia's chip exports were ${ctx.fmt(sumS(2, "out") / sumS(2, "in"))} times its chip imports. ${the(cin).replace(/^the/, "The")} was the largest source of imported chips (${Math.round(share(2, "in", cin))}%), and ${the(cout)} the largest buyer (${Math.round(share(2, "out", cout))}%). Chips arrive as wafers and dies, are assembled, tested and packaged, and leave mostly for China, Singapore, Hong Kong and the United States for building into boards and finished goods. Band width is the size of the flow, measured as a % of world trade in final electronic goods so that stages and years are comparable; percentages beside each partner are its share of Malaysia's chain imports or exports. Hover over a band for details. "All others" includes the rest of the world. Bilateral trade computed by SEASC from UN Comtrade (importer-reported; Taiwan mirrored; EU as one).` });
        const ctl = document.createElement("div"); ctl.className = "controls";
        ctl.innerHTML = `<label>Year <select>${yrsAll.map(v => `<option ${v === y ? "selected" : ""}>${v}</option>`).join("")}</select></label>`;
        cc.querySelector(".plot").before(ctl);
        ctl.querySelector("select").onchange = e => drawMap(e.target.value);
        ctx.chainFlow(cc, { flows: F, stages: ch0.stages, hub: "MYS", names: NODE, k: kk, unit: "% of world final-goods electronics trade" });
      };
      drawMap(yrsAll[yrsAll.length - 1]);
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
    if (P) {
      const C = P.census, R = C.rows, sub = R.filter(r => r.code.length === 5);
      const inn = $("#in"), cs = `Source: ${C.source}`;
      const [mf, ee, sc] = [R[0], R[1], R[2]];
      const t = ctx.card(inn, { title: "Semiconductors against manufacturing as a whole", subtitle: "DOSM census of manufacturing, 2010 → 2022", wide: true, note: `Semiconductors = MSIC 2610, "manufacture of electronic components and boards". ${cs}` });
      const f = (r, k, i) => k === "va" ? r[k][i].toFixed(1) + "%" : k === "salary" ? "RM" + r[k][i].toLocaleString("en-GB") : k === "output_pw" ? "RM" + r[k][i].toLocaleString("en-GB") + "k" : r[k][i].toLocaleString("en-GB");
      t.querySelector(".plot").innerHTML = `<div class="scroll"><table><thead><tr><th></th><th>Firms</th><th>Workers</th><th>Workers per firm</th><th>Pay per worker (RM a year)</th><th>Output per worker</th><th>Value added, % of output</th></tr></thead><tbody>${
        [mf, ee, sc].map(r => `<tr><td>${r.name}</td>${["firms", "workers", "per_firm", "salary", "output_pw", "va"].map(k => `<td>${f(r, k, 0)} → <b>${f(r, k, 1)}</b></td>`).join("")}</tr>`).join("")}</tbody></table></div>
        <p class="note" style="margin-top:8px">Semiconductor firms are large and pay well above the manufacturing average (about RM60,000 against RM45,600 a worker in 2022), and output per worker is far higher. Yet value added as a share of output, ${sc.va[1]}%, is barely above manufacturing as a whole (${mf.va[1]}%): a high-technology label without a correspondingly high domestic value added (${cite}).</p>`;
      t.querySelector(".btns").hidden = true;
      const c1 = ctx.card(inn, { title: "Jobs by sub-sector", subtitle: "workers", note: cs });
      ctx.groupedBars(c1, sub.map(r => ({ name: r.name, values: r.workers })), C.years.map(String), { unit: "workers", file: "semis_workers" });
      const c2 = ctx.card(inn, { title: "Value added by sub-sector", subtitle: "% of gross output", note: cs });
      ctx.groupedBars(c2, [sc, mf, ...sub].map(r => ({ name: r.name, values: r.va })), C.years.map(String), { unit: "% of output", file: "semis_value_added" });
      const c3 = ctx.card(inn, { title: "Pay per worker by sub-sector", subtitle: "RM a year", note: cs });
      ctx.groupedBars(c3, [sc, mf, ...sub].map(r => ({ name: r.name, values: r.salary })), C.years.map(String), { unit: "RM", file: "semis_pay" });
      const vcap = P.value_capture, c4 = ctx.card(inn, { title: "Where the industry's value is captured worldwide", subtitle: "% of global semiconductor value added by segment", note: `${vcap.note} Source: ${vcap.source}` });
      ctx.barChart(c4, vcap.segments.map(([n, v]) => ({ name: n, value: v, highlight: n.startsWith("Assembly") })), { sort: false, unit: "% of value added", file: "value_capture" });

      const ie = $("#inn"), pt = P.patents;
      const c5 = ctx.card(ie, { title: "Semiconductor patents filed in the United States", subtitle: "by firms based in each economy, per period", note: `Source: ${pt.source}` });
      ctx.groupedBars(c5, Object.entries(pt.rows).map(([k, v]) => ({ name: k, values: v.national.map((x, i) => x + v.foreign[i]) })), pt.periods, { unit: "patents", file: "semis_patents" });
      const c6 = ctx.card(ie, { title: "Who owns the technology", subtitle: "share of patents filed by foreign-owned firms, 2012–20, %", note: `Over 90% of Malaysia's semiconductor patents come from foreign firms; in Korea and Taiwan the innovators are overwhelmingly domestic. Source: ${pt.source}` });
      ctx.barChart(c6, Object.entries(pt.rows).map(([k, v]) => ({ name: k, value: 100 * v.foreign[3] / (v.foreign[3] + v.national[3]), extra: `<div class="tu">${v.national[3] + v.foreign[3]} patents</div>` })), { unit: "% foreign", file: "patents_foreign_share" });
      const c7 = ctx.card(ie, { title: "R&D spending", subtitle: `% of GDP, ${P.rd.year}`, note: `${P.rd.note} Source: ${cite}.` });
      ctx.barChart(c7, ["South Korea", "Taiwan", "Malaysia target 2030", "Malaysia"].map(k => ({ name: k, value: P.rd[k], highlight: k === "Malaysia" })), { sort: false, unit: "% of GDP", file: "rd_spending" });

      const pol = $("#pol"), N = P.nss;
      const c8 = ctx.card(pol, { title: "National Semiconductor Strategy: phases and targets", subtitle: `launched ${N.launched}; implementation mainly 2025–30, funding to 2038`, wide: true, note: `Source: National Semiconductor Strategy, as summarised in ${cite}.` });
      c8.querySelector(".plot").innerHTML = `<div class="grid2"><div><h4>Phases</h4><ol class="plain">${N.phases.map(([a, b]) => `<li><b>${a}</b>: ${b}</li>`).join("")}</ol></div><div><h4>Targets</h4><table><tbody>${N.targets.map(([a, b]) => `<tr><td><b>${a}</b></td><td>${b}</td></tr>`).join("")}</tbody></table></div></div>`;
      c8.querySelector(".btns").hidden = true;
      const c9 = ctx.card(pol, { title: "Where the RM25 billion goes", subtitle: "NSS fiscal support, RM billion", note: `Source: ${cite}.` });
      ctx.barChart(c9, N.funding_rm_bn.map(([n, v]) => ({ name: n, value: v })), { unit: "RM billion", file: "nss_funding" });
      const c10 = ctx.card(pol, { title: "Recent investments", subtitle: `RM billion; RM${N.secured_rm_bn} billion secured under the NSS by ${N.secured_as_of}`, note: `Chinese FDI in the industry totalled about RM${N.china_fdi_2019_23_rm_bn} billion in 2019–23, mostly in assembly, testing and fabless design. Source: ${cite}.` });
      ctx.barChart(c10, N.investments.map(([n, w, v]) => ({ name: `${n}: ${w}`, value: v })), { unit: "RM billion", file: "semis_investments" });
      const c11 = ctx.card(pol, { title: "Timeline", subtitle: "policy and external milestones" });
      c11.querySelector(".plot").innerHTML = `<ol class="timeline">${P.timeline.map(([d, x]) => `<li class="policy"><time>${d}</time><span>${x}</span></li>`).join("")}</ol>`;
      c11.querySelector(".note").textContent = `Source: ${cite}.`;
      c11.querySelector(".btns").hidden = true;

      const rk = $("#risk");
      const c12 = ctx.card(rk, { title: "Pitfalls", subtitle: "why upgrading has been partial" });
      c12.querySelector(".plot").innerHTML = `<ul class="plain">${P.pitfalls.map(x => `<li>${x}</li>`).join("")}</ul>`;
      c12.querySelector(".note").textContent = `Source: ${cite}.`; c12.querySelector(".btns").hidden = true;
      const c13 = ctx.card(rk, { title: "Risks ahead", subtitle: "competition, tariffs and technology controls" });
      c13.querySelector(".plot").innerHTML = `<ul class="plain">${P.risks.map(x => `<li>${x}</li>`).join("")}</ul><p class="note">The window to capture relocating supply chains is judged to be the next five to ten years.</p>`;
      c13.querySelector(".note").textContent = `Source: ${cite}.`; c13.querySelector(".btns").hidden = true;
    }
    await dynamics(ctx, $("#dyn"));
    await aiHardware(ctx, $("#aih"));
    await gravity(ctx, $("#grav"));
    await network(ctx, $("#net"));
    await fragmentation(ctx, $("#frag"));
    if (meta) $("#src").textContent = `Technology trade, supply-chain flows, input–output and Taiwan-scenario analysis are by SEASC (seasc.org), synced to MyEcons on ${meta.synced}; lending data from Bank Negara Malaysia; industry census, patents, policy and risk analysis from Cassey Lee and Francis E. Hutchinson, "Malaysia's Semiconductor Industry: Performance, Pitfalls and Potential", Trends in Southeast Asia TRS16/26 (ISEAS, 2026).`;
  },
};


// ---- Supply-chain dynamics (MyEcons analysis of monthly UN Comtrade data) ----
async function dynamics(ctx, host) {
  const D = await ctx.analysis("semis_dynamics.json");
  const intro = document.createElement("p"); intro.className = "lede";
  intro.innerHTML = `If every stage of the chain answered only to the same industry cycle, all of Malaysia's chip-chain flows would rise and fall together and their correlations would say little. The informative part is how flows <em>depart</em> from that common cycle: which move first (the order of stages), which swing harder (distance from final demand, the "bullwhip"), and which import and export links still move together once the common cycle is removed (physical links rather than a shared market). This module measures all three from monthly UN Comtrade data on Malaysia's trade by product and partner.`;
  host.appendChild(intro);
  if (!D || !D.lead_lag) {
    const p = document.createElement("p"); p.className = "note";
    p.textContent = "Results will appear after the first monthly Comtrade download, which runs in the weekly data update.";
    host.appendChild(p); return;
  }
  const yr = s => +s.slice(0, 4) + (+s.slice(5, 7) - 0.5) / 12;
  const lagTxt = k => k > 0 ? `lead by ${k} month${k > 1 ? "s" : ""}` : k < 0 ? `lag by ${-k} month${k < -1 ? "s" : ""}` : "move in the same month";
  const src = `MyEcons analysis of monthly UN Comtrade data (Malaysia's reported trade; Taiwan is "Other Asia, nes"), ${D.span[0]} to ${D.span[1]}. Growth = year-on-year log change of 3-month sums. Only derived statistics are published.`;

  // findings
  const ll0 = D.lead_lag[0], pos = D.position || [], kf = document.createElement("div"); kf.className = "findings";
  const fx = [];
  const lead = (a, b, k) => k > 0 ? `${a} lead ${b} by ${k} month${k > 1 ? "s" : ""}` : k < 0 ? `${a} lag ${b} by ${-k} month${k < -1 ? "s" : ""}` : `${a} and ${b} move in the same month`;
  if (ll0) fx.push(["Order", `${lead("Chip imports", "chip exports", ll0.peak_raw)}`, `Peak correlation ${ctx.fmt(ll0.max_raw)} (5% critical value ${ctx.fmt(ll0.crit_raw)}): chips come in, are assembled and tested, and go out. With the world chip cycle removed the peak is at ${ll0.peak_resid} month(s), r = ${ctx.fmt(ll0.max_resid)}.`]);
  const mx = pos.find(p => p.name === "Malaysia: chip exports"), me = pos.find(p => p.name.startsWith("Malaysia: equipment")), mc = pos.find(p => p.name === "Malaysia: component exports");
  if (mx) fx.push(["Bullwhip", `Malaysia's chip exports swing ${ctx.fmt(mx.relvol)}× as much as final demand`, `${me ? `Equipment and wafer imports ${ctx.fmt(me.relvol)}×` : ""}${mc ? `, component exports ${ctx.fmt(mc.relvol)}×` : ""}. Swings that grow away from final demand are the inventory signature of upstream stages.`]);
  const mys = pos.filter(p => p.name.startsWith("Malaysia") && p.corr != null && p.corr > (p.crit ?? 0));
  if (mys.length) fx.push(["Position", mys.every(p => p.lead <= 0) ? "Malaysia's chip trade follows final demand rather than leading it" : "Malaysia's flows lead final demand", `Months of lead over world exports of computers and phones (significant flows only): ${mys.map(p => `${p.name.replace("Malaysia: ", "")} ${p.lead > 0 ? "+" : ""}${p.lead}`).join("; ")}. Consistent with a back-end stage that fills orders once demand is visible, rather than one that builds ahead of the cycle.`]);
  const L = D.links, per = Object.keys(L.periods), lastP = per[per.length - 1];
  const strongest = lab => { let b = null; L.periods[lab].corr.forEach((row, i) => row.forEach((v, j) => { const cr = L.periods[lab].crit[i][j]; if (v != null && cr != null && v > cr && (!b || v > b.v)) b = { v, s: L.sources[i], d: L.dests[j], k: L.periods[lab].lag[i][j] }; })); return b; };
  const st = strongest(lastP);
  if (st) fx.push(["Links", `Tightest link since 2023: ${st.s} → Malaysia → ${st.d}`, `Residual correlation ${ctx.fmt(st.v)} at a ${st.k}-month lag, after removing the world chip cycle.`]);
  const rs = D.rolling?.series || [], at = (s, m) => (s.points.find(p => p[0] === m) || [])[1], endv = s => s.points[s.points.length - 1];
  const cu = rs.find(s => s.name.includes("China → chip exports to the US")), wc = rs.find(s => s.name.includes("world chip cycle"));
  if (cu && at(cu, "2018-12") != null) fx.push(["Shift", `China-sourced chips now move with Malaysia's exports to the US`, `Rolling residual correlation ${ctx.fmt(at(cu, "2018-12"))} in 2016–18, ${ctx.fmt(endv(cu)[1])} in the 36 months to ${endv(cu)[0]}. Consistent with rerouting or with China becoming an input source for US-bound output; the data cannot tell which.${wc && at(wc, "2020-12") != null ? ` Meanwhile Malaysia's chip exports have decoupled from the world chip cycle (${ctx.fmt(at(wc, "2020-12"))} → ${ctx.fmt(endv(wc)[1])}).` : ""}`]);
  kf.innerHTML = fx.map(([h, b, t]) => `<div class="card finding"><span class="kicker">${h}</span><h3>${b}</h3><p>${t}</p></div>`).join("");
  host.appendChild(kf);

  const grid = document.createElement("div"); grid.className = "grid"; host.appendChild(grid);
  // growth lines
  if (D.growth?.length) {
    const c = ctx.card(grid, { title: "Malaysia's chip trade and the industry cycle", subtitle: "year-on-year growth of 3-month sums, %", wide: true, note: `World chip cycle: chip (HS 8542) exports of China, Korea, Japan, the US, Singapore and Germany. World final goods: their exports of computers and phones. ${src}` });
    ctx.lineChart(c, D.growth.map(g => ({ name: g.name, points: g.points.map(([p, v]) => ({ x: yr(p), label: p, value: v })) })), { unit: "% y-o-y", file: "chip_cycle_growth" });
  }
  // lead-lag
  const c1 = ctx.card(grid, { title: "Who moves first: lead–lag profile", subtitle: "correlation of growth in x (month t) with growth in y (month t + k)", note: `A peak at k > 0 means the first flow leads the second by k months; k < 0 means it lags. "After removing the world cycle" uses each flow's residual growth. ${src}` });
  const sel = document.createElement("div"); sel.className = "controls";
  sel.innerHTML = `<label>Pair <select>${D.lead_lag.map((p, i) => `<option value="${i}">${p.name}</option>`).join("")}</select></label>`;
  c1.querySelector(".plot").before(sel);
  const drawLL = i => {
    const p = D.lead_lag[i], plot = c1.querySelector(".plot");
    plot.innerHTML = ""; c1.querySelectorAll(".legend").forEach(e => e.remove());
    ctx.lineChart(c1, [{ name: "Raw growth", points: p.lags.map((k, j) => ({ x: k, label: `k = ${k}`, value: p.raw[j] })).filter(q => q.value != null) },
      { name: "After removing the world cycle", points: p.lags.map((k, j) => ({ x: k, label: `k = ${k}`, value: p.resid[j] })).filter(q => q.value != null) }],
      { unit: "correlation", zero: false, file: "lead_lag", height: 230 });
    c1.querySelector(".note").textContent = `Peak: k = ${p.peak_raw} (r = ${ctx.fmt(p.max_raw)}; 5% critical value ${ctx.fmt(p.crit_raw)}). After removing the world cycle: k = ${p.peak_resid} (r = ${ctx.fmt(p.max_resid)}${p.crit_resid ? `; critical ${ctx.fmt(p.crit_resid)}` : ""}). A peak at k > 0 means the first flow leads. ${src}`;
  };
  sel.querySelector("select").onchange = e => drawLL(+e.target.value);
  drawLL(0);
  // position and bullwhip
  if (pos.length) {
    const c2 = ctx.card(grid, { title: "Position in the chain: lead over final demand", subtitle: "months by which each flow's cycle leads world final-goods demand (computers, phones)", note: `Peak of the cross-correlation with world final-goods exports, lags −12 to +12. Upstream stages should lead. ${src}` });
    ctx.barChart(c2, pos.map(p => ({ name: p.name, value: p.lead, highlight: p.name.startsWith("Malaysia"), extra: `<div>Peak correlation ${ctx.fmt(p.corr)} (critical ${ctx.fmt(p.crit)})</div>` })), { unit: "months lead", file: "chain_position" });
    const c3 = ctx.card(grid, { title: "The bullwhip: volatility up the chain", subtitle: "standard deviation of growth relative to world final-goods demand (= 1)", note: `Inventory adjustments amplify swings at each step back from final demand. ${src}` });
    ctx.barChart(c3, pos.map(p => ({ name: p.name, value: p.relvol, highlight: p.name.startsWith("Malaysia") })), { unit: "× final demand", file: "bullwhip" });
  }
  // link matrix
  const c4 = ctx.card(host, { title: "Which inbound links feed which outbound links", subtitle: "residual correlation of chip imports by source (rows) with chip exports by destination (columns), best lag 0–3 months", wide: true, note: `Common chip cycle removed first, so a high value indicates co-movement beyond the shared cycle: a sign of a physical processing link (chips in, packaged chips out) rather than a common market. Bold = significant at 5%; small number = lag in months. Blank = too few months. ${src}` });
  const ctl = document.createElement("div"); ctl.className = "controls";
  ctl.innerHTML = `<label>Period <select>${per.map(p => `<option ${p === "All years" ? "selected" : ""}>${p}</option>`).join("")}</select></label>`;
  c4.querySelector(".plot").before(ctl);
  const drawM = lab => {
    const P = L.periods[lab];
    const cell = (v, k, cr) => {
      if (v == null) return `<td class="mx na"></td>`;
      const a = Math.min(1, Math.abs(v)), col = v >= 0 ? "var(--s1)" : "var(--s2)", sig = cr != null && Math.abs(v) > cr;
      return `<td class="mx" style="background:color-mix(in srgb, ${col} ${Math.round(a * 70)}%, transparent)" title="r = ${ctx.fmt(v)}, lag ${k}, critical ${ctx.fmt(cr)}">${sig ? `<b>${ctx.fmt(v)}</b>` : ctx.fmt(v)}<sup>${k ?? ""}</sup></td>`;
    };
    c4.querySelector(".plot").innerHTML = `<div class="scroll"><table class="matrix"><thead><tr><th>Imports from ↓ · exports to →</th>${L.dests.map(d => `<th>${d}</th>`).join("")}</tr></thead><tbody>${
      L.sources.map((s, i) => `<tr><td>${s}</td>${P.corr[i].map((v, j) => cell(v, P.lag[i][j], P.crit[i][j])).join("")}</tr>`).join("")}</tbody></table></div>`;
  };
  ctl.querySelector("select").onchange = e => drawM(e.target.value);
  drawM("All years"); c4.querySelector(".btns").hidden = true;
  const grid2 = document.createElement("div"); grid2.className = "grid"; host.appendChild(grid2);
  // rolling
  if (D.rolling?.series?.length) {
    const c5 = ctx.card(grid2, { title: "How the links have changed", subtitle: `rolling ${D.rolling.window}-month correlation of growth`, note: `Residual series have the world chip cycle removed, at the pair's best lag. A rising China → US correlation would be consistent with chips routed through Malaysia (the "Malaysia washing" risk); a falling one with decoupling. ${src}` });
    ctx.lineChart(c5, D.rolling.series.map(s => ({ name: s.name.replace("Chip imports from ", "").replace(" → chip exports to ", " → ").replace(" (residual)", " (resid.)"), points: s.points.map(([p, v]) => ({ x: yr(p), label: p, value: v })) })), { unit: "correlation", zero: false, file: "rolling_links" });
  }
  if (D.types?.length) {
    const c6 = ctx.card(grid2, { title: "Not one cycle: chip types", subtitle: "correlation of Malaysia's chip exports by type with the world chip cycle", note: `${D.logic_memory_corr != null ? `Malaysia's logic and memory exports correlate at ${ctx.fmt(D.logic_memory_corr)}. ` : ""}Memory, logic and analog chips follow different cycles, so the common-cycle assumption holds only partly. ${(D.qty_check || []).length ? `<b>Quantity check:</b> measured in units rather than US dollars, the import–export link is much weaker (peak correlation ${D.qty_check.map(q => `${q.type} ${ctx.fmt(q.max_qty)} against ${ctx.fmt(q.max_value)} in values`).join("; ")}), so part of the co-movement in values reflects shared price swings rather than volumes. ` : ""}${src}` });
    const sh = { "Processors and controllers (logic)": "Logic", "Memory": "Memory", "Amplifiers (analog)": "Analog", "Other integrated circuits": "Other ICs" };
    ctx.barChart(c6, D.types.flatMap(t => [{ name: `${sh[t.name] || t.name} vs all chips`, value: t.corr_chip }, ...(t.corr_own != null ? [{ name: `${sh[t.name] || t.name} vs same type`, value: t.corr_own }] : [])]), { unit: "correlation", sort: false, file: "chip_types" });
  }
  const cav = document.createElement("p"); cav.className = "note";
  cav.innerHTML = `<b>Reading these results.</b> Correlation shows co-movement, not a physical flow: pair it with the trade-flow diagram above. Values mix prices and volumes (memory prices especially), so the quantity check matters. Consignment processing, re-exports through Singapore and Hong Kong, and Taiwan's absence from Comtrade (it appears as "Other Asia, nes") blur bilateral signals. Assembly and test turnaround can be shorter than a month, so a same-month peak is still consistent with a tight link. ${D.method}`;
  host.appendChild(cav);
}


// ---- AI hardware through Malaysia (MyEcons analysis of monthly UN Comtrade data) ----
async function aiHardware(ctx, host) {
  const D = await ctx.analysis("ai_hardware.json");
  const intro = document.createElement("p"); intro.className = "lede";
  intro.innerHTML = `No trade code says "AI": a GPU or AI accelerator shares HS 854231 with ordinary processors, and an AI server shares HS 847150 with any other. This module follows the products AI hardware travels in at each stage (processors, high-bandwidth memory, accelerator boards, servers, and the networking, power and cooling equipment of data centres) and sharpens the proxies three ways: growth over 2021, before the AI build-out; value per unit, since AI servers and accelerators cost far more than ordinary ones; and mirror data, comparing what partners report importing from Malaysia with what Malaysia reports exporting to them. A before-and-after test brackets Malaysia's July 2025 permit requirement for US-origin high-performance AI chips. The method follows Epoch AI's work on AI-chip trade.`;
  host.appendChild(intro);
  if (!D || !D.index) {
    const p = document.createElement("p"); p.className = "note";
    p.textContent = "Results will appear after the next monthly Comtrade download.";
    host.appendChild(p); return;
  }
  const yr = s => +s.slice(0, 4) + (+s.slice(5, 7) - 0.5) / 12;
  const SN = Object.fromEntries(D.stages.map(s => [s.id, s.name]));
  const src = `MyEcons analysis of monthly UN Comtrade data (Malaysia's reported trade unless stated; Taiwan is "Other Asia, nes"), ${D.span[0]} to ${D.span[1]}. Latest 12 months: ${D.latest12[0]} to ${D.latest12[1]}. Proxies, not counts of AI chips. Only derived statistics are published.`;
  const mult = (k, f) => (D.multiples.find(m => m.stage === k && m.flow === f) || {}).multiple;
  const uvS = D.unit_values.servers || [], uvP = D.unit_values.processors || [];
  const pt = D.permit_test?.results || [];
  const usd = v => v == null ? "–" : "US$" + (v >= 1000 ? Math.round(v).toLocaleString("en-GB") : ctx.fmt(v));

  // findings
  const fx = [];
  if (mult("servers", "exports") != null) fx.push(["Scale", `Server exports ${ctx.fmt(mult("servers", "exports"))}× their 2021 level`, `Latest 12 months against 2021. Accelerator boards and computer parts: exports ${ctx.fmt(mult("boards", "exports"))}×, imports ${ctx.fmt(mult("boards", "imports"))}×. Processors: exports ${ctx.fmt(mult("logic", "exports"))}×.`]);
  const us = uvS.filter(u => u.base && u.latest).sort((a, b) => b.latest / b.base - a.latest / a.base)[0];
  if (us) fx.push(["Unit values", `${us.name}: ${usd(us.latest)} a unit`, `Latest 12 months, against ${usd(us.base)} in 2021: ${ctx.fmt(us.latest / us.base)}× as much. A rise of this size is what a shift towards AI servers, which cost far more per machine, would look like. ${uvS.filter(u => u !== us).map(u => `${u.name}: ${usd(u.base)} → ${usd(u.latest)}`).join("; ")}.`]);
  const rs = (D.retained || []).find(r => r.stage === "servers");
  const dc = ["network", "power", "cooling"].map(k => [k, mult(k, "imports")]).filter(([, v]) => v != null);
  if (rs) fx.push(["Stays or passes through", rs.latest > rs.base + 20 ? `Server imports ${ctx.fmt(mult("servers", "imports"))}× 2021: far more servers now stay in Malaysia` : "Most servers still pass through", `Net server imports as a share of two-way server trade: ${ctx.fmt(rs.base)}% in 2021 (Malaysia was mainly an exporter), ${ctx.fmt(rs.latest)}% in the latest 12 months. Consistent with the data-centre build-out: imports of data-centre equipment against 2021 are ${dc.map(([k, v]) => `${SN[k].toLowerCase()} ${ctx.fmt(v)}×`).join(", ")}.`]);
  const sv = pt.find(r => r.stage === "servers");
  if (sv) fx.push(["July 2025 permit", `Server exports to China and Hong Kong ${sv.china_hk >= 0 ? "+" : ""}${ctx.fmt(sv.china_hk)}% after the permit rule`, `Compared with ${sv.others >= 0 ? "+" : ""}${ctx.fmt(sv.others)}% to all other destinations (${sv.pre[0]}–${sv.pre[1]} against ${sv.post[0]}–${sv.post[1]}): a gap of ${ctx.fmt(sv.diff_logpts)} log points.${sv.china_reported != null ? ` China's own records of server imports from Malaysia: ${sv.china_reported >= 0 ? "+" : ""}${ctx.fmt(sv.china_reported)}%.` : ""}`]);
  const M = D.mirror;
  if (M?.latest?.length) {
    const si = M.stages.indexOf("servers"); let w = null;
    M.latest.forEach((r, i) => { const v = r[si]; if (v != null && (!w || Math.abs(Math.log(v)) > Math.abs(Math.log(w.v)))) w = { v, p: M.partners[i] }; });
    if (w) fx.push(["Mirror gap", `${w.p} records ${ctx.fmt(w.v)}× the servers Malaysia says it sent there`, `${M.coverage?.[w.p] ? `12 months to ${M.coverage[w.p][1]}, the latest ${w.p} has reported. ` : ""}Ratio of partner-reported imports from Malaysia to Malaysia-reported exports, latest 12 months each partner has reported. Around 1.0–1.1 is normal (freight and insurance); large gaps point to rerouting, timing or, often for computer parts and servers, the two sides declaring the same goods under different codes.`]);
  }
  const kf = document.createElement("div"); kf.className = "findings";
  kf.innerHTML = fx.map(([h, b, t]) => `<div class="card finding"><span class="kicker">${h}</span><h3>${b}</h3><p>${t}</p></div>`).join("");
  host.appendChild(kf);

  const g1 = document.createElement("div"); g1.className = "grid"; host.appendChild(g1);
  // index by stage
  const c1 = ctx.card(g1, { title: "Trade by stage of the AI hardware chain", subtitle: `12-month totals, ${D.base_year} = 100`, wide: true, note: `${D.stages.map(s => `${s.name}: ${s.note}`).join(". ")}. ${src}` });
  const ctl1 = document.createElement("div"); ctl1.className = "controls";
  ctl1.innerHTML = `<label>Flow <select><option value="exports">Malaysia's exports</option><option value="imports">Malaysia's imports</option></select></label>`;
  c1.querySelector(".plot").before(ctl1);
  const draw1 = f => { c1.querySelector(".plot").innerHTML = ""; c1.querySelectorAll(".legend").forEach(e => e.remove());
    ctx.lineChart(c1, D.index.filter(x => x.flow === f).map(x => ({ name: SN[x.stage], points: x.points.map(([p, v]) => ({ x: yr(p), label: p, value: v })) })), { unit: `${D.base_year} = 100`, file: "ai_hardware_index", events: [{ x: yr(D.permit), title: "Malaysia's permit rule for US-origin AI chips" }] }); };
  ctl1.querySelector("select").onchange = e => draw1(e.target.value); draw1("exports");
  const c2 = ctx.card(g1, { title: "How far above 2021", subtitle: "latest 12 months as a multiple of 2021", note: src });
  ctx.groupedBars(c2, D.stages.map(s => ({ name: s.name, values: [mult(s.id, "imports"), mult(s.id, "exports")] })), ["Imports", "Exports"], { unit: "× 2021", file: "ai_hardware_multiples" });
  // retained
  if (D.retained?.length) {
    const c3 = ctx.card(g1, { title: "Passing through or staying?", subtitle: "net imports as % of two-way trade, 12-month totals (−100 to +100)", note: `(Imports − exports) ÷ (imports + exports). Near zero: goods come in and go out again (assembly or transit). Towards +100: goods stay, for example servers and equipment for data centres being built in Malaysia. Towards −100: Malaysia mainly exports the product (it makes it). ${src}` });
    ctx.lineChart(c3, D.retained.map(r => ({ name: SN[r.stage], points: r.points.map(([p, v]) => ({ x: yr(p), label: p, value: v })) })), { unit: "% of imports", zero: false, file: "ai_hardware_retained" });
  }
  // unit values
  if (uvS.length) {
    const c4 = ctx.card(g1, { title: "Value per server", subtitle: "US$ per unit, 12-month average, HS 847150", note: `Units as reported to Comtrade. AI servers cost many times more than ordinary servers, so a jump in value per unit signals a change in mix towards AI machines. ${src}` });
    ctx.lineChart(c4, uvS.map(u => ({ name: u.name.replace("Server ", ""), points: u.points.map(([p, v]) => ({ x: yr(p), label: p, value: v })) })), { unit: "US$ per unit", file: "server_unit_values" });
  }
  if (uvP.length) {
    const c5 = ctx.card(g1, { title: "Value per processor", subtitle: "US$ per unit, 12-month average, HS 854231", note: `Ordinary microcontrollers cost cents to a few dollars; AI accelerators thousands. Rising value per unit means a heavier mix of high-end chips. ${src}` });
    ctx.lineChart(c5, uvP.map(u => ({ name: u.name.replace("Processor ", ""), points: u.points.map(([p, v]) => ({ x: yr(p), label: p, value: v })) })), { unit: "US$ per unit", file: "processor_unit_values" });
  }
  // partner shares
  if (D.shares?.length) {
    const c6 = ctx.card(g1, { title: "Who supplies and who buys", subtitle: `partner shares, ${D.base_year} against the latest 12 months, %`, note: src });
    const ctl = document.createElement("div"); ctl.className = "controls";
    ctl.innerHTML = `<label>Series <select>${D.shares.map((x, i) => `<option value="${i}">${SN[x.stage]}: ${x.flow === "imports" ? "imports by source" : "exports by destination"}</option>`).join("")}</select></label>`;
    c6.querySelector(".plot").before(ctl);
    const draw6 = i => { const x = D.shares[i]; c6.querySelector(".plot").innerHTML = ""; c6.querySelectorAll(".legend").forEach(e => e.remove());
      ctx.groupedBars(c6, x.rows.map(r => ({ name: r.partner, values: [r.base, r.latest] })), [String(D.base_year), "Latest 12 months"], { unit: "% share", file: "ai_partner_shares" }); };
    ctl.querySelector("select").onchange = e => draw6(+e.target.value);
    const def = D.shares.findIndex(x => x.stage === "servers" && x.flow === "exports"); ctl.querySelector("select").value = Math.max(0, def); draw6(Math.max(0, def));
  }
  // permit test
  if (D.permit_test?.lines?.length) {
    const c7 = ctx.card(g1, { title: "Before and after the July 2025 permit rule", subtitle: "Malaysia's exports, 3-month average, index: July 2024–June 2025 average = 100", note: `Since 14 July 2025, exporting, transshipping or moving in transit high-performance US-origin AI chips through Malaysia needs a Strategic Trade Permit (MITI). The rule names chips, but servers and boards carry them, so all three are shown. A fall to China and Hong Kong relative to other destinations would be consistent with the rule biting; the test cannot separate it from US tariffs, demand or rerouting through third countries. ${pt.map(r => `${SN[r.stage]}: China and Hong Kong ${r.china_hk >= 0 ? "+" : ""}${ctx.fmt(r.china_hk)}%, others ${r.others >= 0 ? "+" : ""}${ctx.fmt(r.others)}%`).join("; ")}. ${src}` });
    const ctl = document.createElement("div"); ctl.className = "controls";
    const sts = [...new Set(D.permit_test.lines.map(l => l.stage))];
    ctl.innerHTML = `<label>Product <select>${sts.map(k => `<option value="${k}">${SN[k]}</option>`).join("")}</select></label>`;
    c7.querySelector(".plot").before(ctl);
    const draw7 = k => { c7.querySelector(".plot").innerHTML = ""; c7.querySelectorAll(".legend").forEach(e => e.remove());
      ctx.lineChart(c7, D.permit_test.lines.filter(l => l.stage === k).map(l => ({ name: l.name, points: l.points.map(([p, v]) => ({ x: yr(p), label: p, value: v })) })), { unit: "index", file: "permit_test", events: [{ x: yr(D.permit), title: "Permit rule, 14 July 2025" }] }); };
    ctl.querySelector("select").onchange = e => draw7(e.target.value); draw7(sts[0]);
  }
  // mirror table
  if (M?.latest?.length) {
    const c8 = ctx.card(g1, { title: "Mirror check: do the two sides agree?", subtitle: "partner-reported imports from Malaysia ÷ Malaysia-reported exports to that partner, latest 12 months", note: `About 1.0–1.1 is normal: importers value goods including freight and insurance. Well above 1: the partner records more from Malaysia than Malaysia records sending (goods routed via third places but declared as Malaysian origin, or under-reported exports). Well below 1: goods recorded as sent to that partner but declared elsewhere on arrival. The gap for accelerator boards and computer parts is large with every partner, which points to a systematic classification difference (Malaysia declaring under other codes) rather than rerouting. Each partner's window is the latest 12 months it has reported${M.coverage ? ` (${Object.entries(M.coverage).map(([p, c]) => `${p} to ${c[1]}`).join(", ")})` : ""}. ${src}` });
    const cell = v => { if (v == null) return `<td class="mx na">–</td>`; const d = Math.log(v), a = Math.min(1, Math.abs(d) / 1.2), col = d > 0 ? "var(--s2)" : "var(--s1)";
      return `<td class="mx" style="background:color-mix(in srgb, ${col} ${Math.abs(d) < 0.1 ? 0 : Math.round(a * 70)}%, transparent)">${ctx.fmt(v)}</td>`; };
    c8.querySelector(".plot").innerHTML = `<div class="scroll"><table class="matrix"><thead><tr><th>Partner</th>${M.stages.map(k => `<th>${SN[k]}</th>`).join("")}</tr></thead><tbody>${M.partners.map((p, i) => `<tr><td>${p}</td>${M.latest[i].map(cell).join("")}</tr>`).join("")}</tbody></table></div>`;
    c8.querySelector(".btns").hidden = true;
    const an = (M.annual || []).filter(a => a.stage === "servers");
    if (an.length) {
      const c9 = ctx.card(g1, { title: "Mirror gap for servers over time", subtitle: "partner-reported ÷ Malaysia-reported, by year", note: src });
      ctx.lineChart(c9, an.map(a => ({ name: a.partner, points: a.points.map(([y, v]) => ({ x: y, label: String(y), value: v })) })), { unit: "ratio", zero: false, file: "mirror_servers" });
    }
  }
  const cav = document.createElement("p"); cav.className = "note";
  cav.innerHTML = `<b>What this can and cannot show.</b> These are proxies: every code used also carries non-AI goods, so growth over 2021 and rising unit values are evidence of AI hardware, not a count of it. Malaysia's own contribution in AI chip packaging cannot be separated, because chips enter and leave under the same code and much assembly and test work is done on consignment. Export-controlled chips cannot be told apart from others. Unit values depend on the units reported; mirror gaps also reflect timing, valuation and classification differences. References: Epoch AI, customs-based estimates of AI-chip trade (2025–26); WTO working paper ERSD-2026-09 on measuring AI-enabling goods.`;
  host.appendChild(cav);
}


// ---- Gravity (MyEcons analysis of annual and monthly UN Comtrade data) ----
async function gravity(ctx, host) {
  const D = await ctx.analysis("gravity.json");
  const intro = document.createElement("p"); intro.className = "lede";
  intro.innerHTML = `The gravity model is the workhorse of trade analysis: trade between two economies rises with their size and falls with the distance and barriers between them. Estimated for about 50 economies that trade chips, stage by stage, it shows how much geography matters for each part of the chain, what trade agreements and the US–China conflict did to trade flows, which of Malaysia's links are stronger or weaker than geography alone predicts, and how Malaysia's weight as a supplier has moved against its rivals. Estimates follow the structural gravity approach of the WTO/UNCTAD <em>Advanced Guide to Trade Policy Analysis</em> (Yotov and others, 2016): PPML with exporter-year and importer-year fixed effects, and country-pair fixed effects for policy effects.`;
  host.appendChild(intro);
  if (!D || !D.covariates) {
    const p = document.createElement("p"); p.className = "note";
    p.textContent = "Estimates will appear after the first annual Comtrade download and estimation run.";
    host.appendChild(p); return;
  }
  const ST = D.stages, SK = Object.keys(ST), NM = D.names;
  const src = `MyEcons estimates from annual UN Comtrade data for ${D.economies} economies, ${D.years[0]}–${D.years[1]}. ${D.method}`;
  const star = p => p < 0.01 ? "***" : p < 0.05 ? "**" : p < 0.1 ? "*" : "";
  const pc = c => c ? `${c.pct > 0 ? "+" : ""}${ctx.fmt(c.pct)}%${star(c.p)}` : "–";
  const cov = s => D.covariates[s]?.coef || {}, str = s => D.structural[s]?.coef || {};

  // findings
  const fx = [];
  const dist = SK.map(s => [s, cov(s).ldist]).filter(([, c]) => c);
  if (dist.length) { const lo = dist.slice().sort((a, b) => b[1].b - a[1].b)[0], hi = dist.slice().sort((a, b) => a[1].b - b[1].b)[0];
    fx.push(["Geography", `Distance matters least for ${ST[lo[0]].toLowerCase()}, most for ${ST[hi[0]].toLowerCase()}`, `Distance elasticities: ${dist.map(([s, c]) => `${ST[s].toLowerCase()} ${ctx.fmt(c.b)}`).join("; ")}. A value of −0.5 means 10% more distance cuts trade by about 5%. High-value, light goods such as chips and chip-making tools mostly travel by air, so distance weighs less on them than on bulkier finished electronics.`]); }
  const mu = SK.map(s => [s, str(s).to_usa_MYS]).filter(([, c]) => c);
  if (mu.length) fx.push(["US–China conflict", `Malaysia's exports to the US after 2019: ${mu.map(([s, c]) => `${ST[s].toLowerCase()} ${pc(c)}`).join(", ")}`, `Change in Malaysia's exports to the US from 2019, beyond what Malaysia's overall export growth and the US's overall import growth explain (pair, exporter-year and importer-year fixed effects). * p < 0.1, ** p < 0.05, *** p < 0.01.`]);
  const ec = SK.map(s => [s, str(s).export_controls]).filter(([s, c]) => c && (s === "equip" || s === "chips"));
  if (ec.length) fx.push(["Export controls", `US, Japanese and Dutch exports to China from 2023: ${ec.map(([s, c]) => `${ST[s].toLowerCase()} ${pc(c)}`).join(", ")}`, `Relative to what these exporters' and China's overall trade would predict.`]);
  const exS = D.excess?.chips?.find(x => x.role === "exports");
  if (exS?.rows?.length) { const r = exS.rows.slice().sort((a, b) => b.ratio - a.ratio); fx.push(["Malaysia's links", `Strongest chip export link against the benchmark: ${r[0].partner} (${ctx.fmt(r[0].ratio)}× predicted)`, `Weakest among the main partners: ${r[r.length - 1].partner} (${ctx.fmt(r[r.length - 1].ratio)}×). Actual trade over the last three years divided by what distance, ties and the two economies' overall trade predict.`]); }
  const kf = document.createElement("div"); kf.className = "findings";
  kf.innerHTML = fx.map(([h, b, t]) => `<div class="card finding"><span class="kicker">${h}</span><h3>${b}</h3><p>${t}</p></div>`).join("");
  host.appendChild(kf);

  const g = document.createElement("div"); g.className = "grid"; host.appendChild(g);
  // covariates table
  const ROWS_A = [["ldist", "Distance (elasticity)"], ["contig", "Shared border"], ["comlang_off", "Common official language"], ["colony", "Colonial tie"], ["rcep", "RCEP"], ["cptpp", "CPTPP"], ["rta_new", "Other agreements since 2010"]];
  const cA = ctx.card(g, { title: "What drives chip-chain trade", subtitle: "PPML gravity estimates by stage, exporter-year and importer-year fixed effects", wide: true, note: `Distance: elasticity (coefficient on log distance). Other rows: % difference in trade. Agreements are identified here partly from differences between country pairs; the next table uses within-pair changes only. Observations: ${SK.map(s => `${ST[s].toLowerCase()} ${D.covariates[s].n.toLocaleString("en-GB")}`).join(", ")}. * p < 0.1, ** p < 0.05, *** p < 0.01. ${src}` });
  cA.querySelector(".plot").innerHTML = `<div class="scroll"><table><thead><tr><th></th>${SK.map(s => `<th>${ST[s]}</th>`).join("")}</tr></thead><tbody>${ROWS_A.map(([k, l]) => `<tr><td>${l}</td>${SK.map(s => { const c = cov(s)[k]; return `<td>${!c ? "–" : k === "ldist" ? `${ctx.fmt(c.b)}${star(c.p)} <span class="tu">(${ctx.fmt(c.se)})</span>` : pc(c)}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
  cA.querySelector(".btns").hidden = true;
  // policy table
  const ROWS_B = [["rcep", "RCEP in force"], ["cptpp", "CPTPP in force"], ["rta_new", "Other new agreements"], ["brexit", "UK–EU after Brexit"], ["chn_usa", "China → US, from 2019"], ["usa_chn", "US → China, from 2019"],
    ...["MYS", "VNM", "THA", "TWN", "MEX", "IND", "SGP", "PHL", "KOR"].map(c => [`to_usa_${c}`, `${NM[c]} → US, from 2019`]),
    ...["MYS", "VNM", "THA", "MEX"].map(c => [`from_chn_${c}`, `China → ${NM[c]}, from 2019`]), ["export_controls", "US, Japan, Netherlands → China, from 2023"], ["mys_permit", "Malaysia → China and Hong Kong, 2025"]];
  const cB = ctx.card(g, { title: "Policies and shocks: effects on trade", subtitle: "% change in trade, PPML with exporter-year, importer-year and country-pair fixed effects", wide: true, note: `Each row compares a pair's trade after the event with before, beyond the exporter's and the importer's overall trade in that year. "→ US, from 2019" rows measure whether an economy gained in the US market after the US tariffs on China, relative to its other markets and to the US's other suppliers: a positive value is consistent with trade diversion ("connector" economies). "China → X" rows test whether Chinese inputs into connectors rose at the same time. The 2025 Malaysia row covers one year only. Very large percentages (several hundred or more) reflect small starting values, for example India's chip exports to the US. * p < 0.1, ** p < 0.05, *** p < 0.01. ${src}` });
  const shade = c => { if (!c || c.p >= 0.1) return ""; const a = Math.min(60, Math.round(Math.abs(Math.log1p(c.pct / 100)) * 60)); return ` style="background:color-mix(in srgb, ${c.pct > 0 ? "var(--s1)" : "var(--s2)"} ${a}%, transparent)"`; };
  cB.querySelector(".plot").innerHTML = `<div class="scroll"><table class="matrix"><thead><tr><th></th>${SK.map(s => `<th>${ST[s]}</th>`).join("")}</tr></thead><tbody>${ROWS_B.map(([k, l]) => `<tr><td>${l}</td>${SK.map(s => { const c = str(s)[k]; return `<td class="mx"${shade(c)}>${pc(c)}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
  cB.querySelector(".btns").hidden = true;
  // connectors chart
  const cC = ctx.card(g, { title: "Who gained in the US market after 2019?", subtitle: "% change in exports to the US from 2019, by stage", note: `Bars with no star are not significantly different from zero at 10%. ${src}` });
  const ctlC = document.createElement("div"); ctlC.className = "controls";
  ctlC.innerHTML = `<label>Stage <select>${SK.map(s => `<option value="${s}" ${s === "chips" ? "selected" : ""}>${ST[s]}</option>`).join("")}</select></label>`;
  cC.querySelector(".plot").before(ctlC);
  const drawC = s => { cC.querySelector(".plot").innerHTML = "";
    ctx.barChart(cC, ["MYS", "VNM", "THA", "TWN", "MEX", "IND", "SGP", "PHL", "KOR"].map(c => [c, str(s)[`to_usa_${c}`]]).filter(([, v]) => v).map(([c, v]) => ({ name: `${NM[c]}${star(v.p) ? " " + star(v.p) : ""}`, value: v.pct, highlight: c === "MYS", extra: `<div>Coefficient ${ctx.fmt(v.b)} (s.e. ${ctx.fmt(v.se)}), p = ${ctx.fmt(v.p)}</div>` })), { unit: "% change", file: "connectors_" + s }); };
  ctlC.querySelector("select").onchange = e => drawC(e.target.value); drawC("chips");
  // excess links
  if (D.excess) {
    const cE = ctx.card(g, { title: "Malaysia's links against the gravity benchmark", subtitle: "actual trade ÷ trade predicted by the gravity model, last three years (1 = as predicted)", note: `Prediction from the model with exporter-year and importer-year fixed effects, distance, shared border, language, colonial ties and agreements. Above 1: Malaysia trades more with the partner than geography and the two economies' overall trade would suggest, often the mark of multinational production networks. Malaysia's 15 largest partners in each stage. ${src}` });
    const ctl = document.createElement("div"); ctl.className = "controls";
    ctl.innerHTML = `<label>Stage <select class="s">${SK.map(s => `<option value="${s}" ${s === "chips" ? "selected" : ""}>${ST[s]}</option>`).join("")}</select></label> <label>Flow <select class="f"><option value="exports">Malaysia's exports</option><option value="imports">Malaysia's imports</option></select></label>`;
    cE.querySelector(".plot").before(ctl);
    const drawE = () => { const s = ctl.querySelector(".s").value, f = ctl.querySelector(".f").value, x = (D.excess[s] || []).find(z => z.role === f);
      cE.querySelector(".plot").innerHTML = ""; if (!x) return;
      ctx.barChart(cE, x.rows.map(r => ({ name: r.partner, value: r.ratio })).sort((a, b) => b.value - a.value), { unit: "× predicted", sort: false, file: `malaysia_vs_gravity_${s}_${f}` }); };
    ctl.querySelectorAll("select").forEach(e => e.onchange = drawE); drawE();
  }
  // hubs
  if (D.hubs && Object.keys(D.hubs).length) {
    const cH = ctx.card(g, { title: "Supplier weight, net of geography", subtitle: "exporter-year fixed effects as % of the sample total, by year", note: `The exporter-year fixed effect measures an economy's export capacity in a stage after allowing for distance, ties and each market's demand. Shown as a share of the sum across the ~50 economies in each year; the selected economies are shown. ${src}` });
    const ctl = document.createElement("div"); ctl.className = "controls";
    ctl.innerHTML = `<label>Stage <select>${SK.filter(s => D.hubs[s]).map(s => `<option value="${s}" ${s === "chips" ? "selected" : ""}>${ST[s]}</option>`).join("")}</select></label>`;
    cH.querySelector(".plot").before(ctl);
    const keep = ["MYS", "SGP", "THA", "VNM", "PHL", "CHN", "TWN", "KOR"];
    const drawH = s => { cH.querySelector(".plot").innerHTML = ""; cH.querySelectorAll(".legend").forEach(e => e.remove());
      ctx.lineChart(cH, D.hubs[s].filter(h => keep.includes(h.iso)).map(h => ({ name: h.name, points: h.points.map(([y, v]) => ({ x: y, label: String(y), value: v })) })), { unit: "% of sample", file: "hubs_" + s }); };
    ctl.querySelector("select").onchange = e => drawH(e.target.value); drawH(D.hubs.chips ? "chips" : Object.keys(D.hubs)[0]);
  }
  // event study
  if (D.event) {
    for (const [flow, title] of [["exports", "Malaysia's exports by destination"], ["imports", "Malaysia's imports by source"]]) {
      const E = D.event[flow]; if (!E) continue;
      const c = ctx.card(g, { title: `Event study: ${title}`, subtitle: `% difference from ${D.event.base}, beyond what is common to all partners in each month`, note: `${D.event.note} Converted to % (exp(b) − 1). 95% intervals are in the table view. Markers: US tariffs on China (2018), US export controls (Oct 2022), Malaysia's permit rule (July 2025). MyEcons estimates from monthly UN Comtrade data.` });
      ctx.lineChart(c, Object.entries(E).map(([gname, pts]) => ({ name: gname, points: pts.map(([y, b]) => ({ x: y, label: String(y), value: Math.round(1000 * (Math.exp(b) - 1)) / 10 })) })), { unit: "% vs " + D.event.base, file: "event_" + flow,
        events: [{ x: 2018.5, title: "US tariffs on China" }, { x: 2022.8, title: "US export controls" }, { x: 2025.5, title: "Malaysia's AI-chip permit rule" }] });
      const rows = Object.entries(E).flatMap(([gname, pts]) => pts.map(([y, b, se]) => [gname, y, Math.round(1000 * (Math.exp(b) - 1)) / 10, Math.round(1000 * (Math.exp(b - 1.96 * se) - 1)) / 10, Math.round(1000 * (Math.exp(b + 1.96 * se) - 1)) / 10]));
      const wrap = c.querySelector(".tablewrap"), plot = c.querySelector(".plot");
      c.querySelector(".btn-table").onclick = e => { const on = wrap.hidden; wrap.hidden = !on; plot.hidden = on; e.target.textContent = on ? "Chart" : "Table";
        if (on) wrap.innerHTML = `<table><thead><tr><th>Group</th><th>Year</th><th>% vs ${D.event.base}</th><th>95% low</th><th>95% high</th></tr></thead><tbody>${rows.map(r => `<tr>${r.map(v => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table>`; };
    }
  }
  const cav = document.createElement("p"); cav.className = "note";
  cav.innerHTML = `<b>Caveats.</b> Trade in parts follows where production happens rather than final demand, so standard gravity fits value-chain trade imperfectly (Baldwin and Taglioni's "gravity chains" point); the exporter-year and importer-year fixed effects absorb much of this. Most chips are tariff-free under the WTO Information Technology Agreement, so agreement effects work through rules of origin, services and investment rather than tariffs. Re-exports through Singapore and Hong Kong, consignment processing and memory price swings affect values. Comtrade has no within-country trade for these products, so policies that affect all partners alike are not identified. Taiwan's imports are taken from its partners' export reports.`;
  host.appendChild(cav);
}


// ---- Social network analysis (MyEcons analysis of annual UN Comtrade data, HS and BEC) ----
async function network(ctx, host) {
  const D = await ctx.analysis("network.json");
  const intro = document.createElement("p"); intro.className = "lede";
  intro.innerHTML = `Network analysis treats trade as a web: economies are nodes and bilateral flows are links. Instead of asking how much Malaysia trades, it asks where Malaysia sits: how central it is as a supplier and as a buyer, whether it bridges other economies, which trading community it belongs to, and which links form the backbone of the web. The same tools are applied under two classifications. <b>HS</b> follows the semiconductor chain product by product (equipment and wafers, chips, boards and components, computers and phones). <b>BEC</b> (Broad Economic Categories) groups all goods by end use; its parts-and-components category (BEC 42 and 53) is the standard measure of production-network trade, so it shows whether Malaysia's position in chips carries over to manufacturing networks more broadly.`;
  host.appendChild(intro);
  if (!D || !D.nodes) {
    const p = document.createElement("p"); p.className = "note";
    p.textContent = "Results will appear after the next annual Comtrade download and network run.";
    host.appendChild(p); return;
  }
  const NM = D.names, L = D.layers, CL = D.classification;
  const layersOf = c => Object.keys(L).filter(k => CL[k] === c);
  const yearsOf = k => Object.keys(D.nodes[k] || {}).map(Number).sort((a, b) => a - b);
  const src = `MyEcons network analysis of annual UN Comtrade data for ${Object.keys(D.layout).length} economies (HS product groups; BEC Rev.4 as converted from HS by UN Comtrade). Flows importer-reported where available, otherwise exporter-reported (always for imports into Taiwan). Only derived statistics are published.`;
  const rankOf = (k, y, m, iso) => { const N = D.nodes[k][y]; return Object.keys(N).sort((a, b) => (N[b][m] ?? -1) - (N[a][m] ?? -1)).indexOf(iso) + 1; };
  const MET = { out: "Export share (out-strength)", in: "Import share (in-strength)", pr_exp: "PageRank, export side", pr_imp: "PageRank, import side", hub: "Hub score (HITS)", auth: "Authority score (HITS)", btw: "Betweenness", clus: "Weighted clustering" };

  // findings
  const fx = [];
  const kc = "hs_chips", ky = yearsOf(kc);
  if (ky.length) {
    const y0 = ky[0], y1 = ky[ky.length - 1];
    fx.push(["Chips", `Malaysia ranks ${rankOf(kc, y1, "pr_exp", "MYS")} of ${Object.keys(D.nodes[kc][y1]).length} as a chip supplier`, `By export-side PageRank in ${y1} (${rankOf(kc, y0, "pr_exp", "MYS")} in ${y0}); ${rankOf(kc, y1, "pr_imp", "MYS")} on the import side. Export share ${ctx.fmt(100 * D.nodes[kc][y1].MYS.out)}% of chip trade among these economies.`]);
    const hr = rankOf(kc, y1, "hub", "MYS"), ar = rankOf(kc, y1, "auth", "MYS"), br = rankOf(kc, y1, "btw", "MYS");
    fx.push(["Role", hr <= ar ? "More a supplier to central buyers than a buyer from central suppliers" : "More a buyer from central suppliers than a supplier to central buyers", `Hub rank ${hr}, authority rank ${ar} in chips (${y1}). Betweenness rank ${br}: ${br <= 5 ? "one of the main bridges in the chip web" : br <= 12 ? "a secondary bridge" : "not a major bridge"}.`]);
    const cm = (D.communities[kc][y1] || []).find(c => c.includes("MYS")), c0 = (D.communities[kc][y0] || []).find(c => c.includes("MYS"));
    if (cm) fx.push(["Community", `In chips, Malaysia's trading community has ${cm.length} members`, `${y1}: ${cm.filter(x => x !== "MYS").map(x => NM[x]).slice(0, 10).join(", ")}${cm.length > 11 ? " and others" : ""}.${c0 ? ` In ${y0}: ${c0.filter(x => x !== "MYS").map(x => NM[x]).slice(0, 8).join(", ")}${c0.length > 9 ? " and others" : ""}.` : ""} Communities are groups that trade more among themselves than with the rest (Louvain method).`]);
  }
  const kp = "bec_parts", py = yearsOf(kp);
  if (py.length) { const y1 = py[py.length - 1]; fx.push(["HS against BEC", `In all parts and components (BEC), Malaysia ranks ${rankOf(kp, y1, "pr_exp", "MYS")} as a supplier`, `Against ${ky.length ? rankOf(kc, ky[ky.length - 1], "pr_exp", "MYS") : "–"} in chips (HS). ${rankOf(kp, y1, "pr_exp", "MYS") > (ky.length ? rankOf(kc, ky[ky.length - 1], "pr_exp", "MYS") : 99) ? "Malaysia's position is stronger in chips than in production-network trade overall: a specialised node." : "Malaysia's position in chips is matched by its place in production-network trade overall."}`]); }
  const kf = document.createElement("div"); kf.className = "findings";
  kf.innerHTML = fx.map(([h, b, t]) => `<div class="card finding"><span class="kicker">${h}</span><h3>${b}</h3><p>${t}</p></div>`).join("");
  host.appendChild(kf);

  // shared controls
  const ctl = document.createElement("div"); ctl.className = "controls";
  ctl.innerHTML = `<label>Classification <select class="cl"><option value="HS">HS: semiconductor chain</option>${layersOf("BEC").length ? `<option value="BEC">BEC: goods by end use</option>` : ""}</select></label> <label>Layer <select class="ly"></select></label> <label>Year <select class="yr"></select></label>`;
  host.appendChild(ctl);
  const $c = q => ctl.querySelector(q);
  const g = document.createElement("div"); g.className = "grid"; host.appendChild(g);
  const cG = ctx.card(g, { title: "The trade web", subtitle: "backbone of bilateral flows; node size = total trade, colour = community", wide: true, note: `Links shown are the backbone: flows that are large relative to both partners' other flows (disparity filter, α = ${D.alpha}; up to 120 strongest). Node size reflects exports plus imports within the layer; colours mark communities found by the Louvain method (the largest eight coloured, others grey). Positions are fixed across layers and years (force-directed layout on the latest whole-chain trade), so movements in colour and size can be compared. Hover over an economy to highlight its links. Backbones are stored for the first year, 2015, 2019, 2022 and the latest year. ${src}` });
  const cT = ctx.card(g, { title: "Centrality ranking", subtitle: "the 15 most central economies and Malaysia", wide: true, note: `Export and import shares: the economy's share of trade among the sample in the layer. PageRank: centrality that counts links to central partners more (export side: supplying central buyers; import side: buying from central suppliers). HITS hubs supply authorities; authorities buy from hubs. Betweenness: how often the economy lies on the strongest paths between others (distance = 1 ÷ flow). ${src}` });
  const ctlT = document.createElement("div"); ctlT.className = "controls";
  ctlT.innerHTML = `<label>Rank by <select>${Object.entries(MET).map(([k, v]) => `<option value="${k}" ${k === "pr_exp" ? "selected" : ""}>${v}</option>`).join("")}</select></label>`;
  cT.querySelector(".plot").before(ctlT); cT.querySelector(".btns").hidden = true;
  const cM = ctx.card(g, { title: "Malaysia's position over time", subtitle: "rank among the sample economies (1 = most central)", note: `Lower is more central. ${src}` });
  const ctlM = document.createElement("div"); ctlM.className = "controls";
  ctlM.innerHTML = `<label>Measure <select>${Object.entries(MET).map(([k, v]) => `<option value="${k}" ${k === "pr_exp" ? "selected" : ""}>${v}</option>`).join("")}</select></label>`;
  cM.querySelector(".plot").before(ctlM);
  const cN = ctx.card(g, { title: "How the web itself has changed", subtitle: "network-level indicators by layer", note: `Density: share of possible links with a flow of at least ${100 * D.threshold}% of the layer's total. Reciprocity: share of such links that run both ways. Clustering: how far an economy's partners trade with each other (weighted). Concentration: Herfindahl index of export strength (1 = a single supplier). Modularity: how sharply the web divides into communities. ${src}` });
  const NETM = { density: "Density", reciprocity: "Reciprocity", clustering: "Weighted clustering", hhi_exp: "Concentration of exports (HHI)", hhi_imp: "Concentration of imports (HHI)", modularity: "Modularity" };
  const ctlN = document.createElement("div"); ctlN.className = "controls";
  ctlN.innerHTML = `<label>Indicator <select>${Object.entries(NETM).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>`;
  cN.querySelector(".plot").before(ctlN);
  const cC = ctx.card(g, { title: "Malaysia's trading community", subtitle: "members of the community Malaysia belongs to, by year", note: `Louvain communities on the undirected, weighted web (seed fixed for reproducibility). Community boundaries can shift from year to year with small changes in flows; look for persistent members. ${src}` });
  cC.querySelector(".btns").hidden = true;
  const cH = ctx.card(g, { title: "HS against BEC: where Malaysia ranks", subtitle: "rank by PageRank in the latest year (1 = most central)", note: `Compares Malaysia's centrality in each semiconductor-chain layer (HS) with its place in trade by end use (BEC). ${src}` });

  const pal = i => i < 8 ? `var(--s${i + 1})` : "var(--text2)";
  const drawGraph = (k, y) => {
    const plot = cG.querySelector(".plot"); plot.innerHTML = "";
    const N = D.nodes[k]?.[y], E = D.edges[k]?.[y];
    if (!N || !E) { plot.innerHTML = `<p class="empty">No backbone stored for ${y}; choose ${Object.keys(D.edges[k] || {}).join(", ")}.</p>`; return; }
    const W = Math.max(plot.clientWidth || 900, 320), H = Math.min(620, Math.max(380, W * 0.6)), pad = 34;
    const X = x => pad + x * (W - 2 * pad), Y = v => pad + v * (H - 2 * pad);
    const NS = "http://www.w3.org/2000/svg", el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const [kk, v] of Object.entries(a)) e.setAttribute(kk, v); p && p.appendChild(e); return e; };
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": "Trade network" }, plot);
    const tot = iso => (N[iso]?.out || 0) + (N[iso]?.in || 0), maxT = Math.max(...Object.keys(N).map(tot));
    const rad = iso => 3 + 22 * Math.sqrt(tot(iso) / maxT), maxW = Math.max(...E.map(e => e[2]));
    const gE = el("g", {}, svg), gN = el("g", {}, svg);
    const lines = E.map(([u, v, w]) => { const a = D.layout[u], b = D.layout[v]; if (!a || !b) return null;
      const ln = el("line", { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), style: `stroke:${u === "MYS" || v === "MYS" ? "var(--s1)" : "var(--text2)"};stroke-opacity:${u === "MYS" || v === "MYS" ? 0.7 : 0.25};stroke-width:${0.5 + 5 * Math.sqrt(w / maxW)}` }, gE);
      ln.dataset.u = u; ln.dataset.v = v; return ln; }).filter(Boolean);
    const order = Object.keys(N).sort((a, b) => tot(b) - tot(a)), lab = new Set(), boxes = [];
    ["MYS", ...order.slice(0, 20)].forEach(iso => { const p = D.layout[iso]; if (!p || lab.has(iso)) return;
      const w = 6.2 * NM[iso].length, x = X(p[0]) - w / 2, y = Y(p[1]) - rad(iso) - 14;
      if (boxes.some(b => x < b[0] + b[2] && x + w > b[0] && y < b[1] + 13 && y + 13 > b[1])) return;
      boxes.push([x, y, w]); lab.add(iso); });
    order.slice().reverse().forEach(iso => { const p = D.layout[iso]; if (!p) return;
      const c = el("circle", { cx: X(p[0]), cy: Y(p[1]), r: rad(iso), style: `fill:${pal(N[iso].comm)};fill-opacity:.85;stroke:${iso === "MYS" ? "var(--text)" : "var(--surface)"};stroke-width:${iso === "MYS" ? 3 : 1}` }, gN);
      if (lab.has(iso)) { const t = el("text", { x: X(p[0]), y: Y(p[1]) - rad(iso) - 3, class: "tick", "text-anchor": "middle", style: iso === "MYS" ? "font-weight:700" : "" }, gN); t.textContent = NM[iso]; }
      c.addEventListener("mousemove", ev => { lines.forEach(l => { const on = l.dataset.u === iso || l.dataset.v === iso; l.style.strokeOpacity = on ? 0.9 : 0.05; });
        const tip = document.querySelector(".tip") || (() => { const t = document.createElement("div"); t.className = "tip"; document.body.appendChild(t); return t; })();
        const n = N[iso]; tip.innerHTML = `<div class="tt">${NM[iso]}</div><div>Export share <b>${ctx.fmt(100 * n.out)}%</b>, import share <b>${ctx.fmt(100 * n.in)}%</b></div><div>PageRank rank: export ${rankOf(k, y, "pr_exp", iso)}, import ${rankOf(k, y, "pr_imp", iso)}</div><div>Betweenness rank ${rankOf(k, y, "btw", iso)}; community ${n.comm + 1}</div><div class="tu">Backbone links: ${E.filter(e => e[0] === iso).map(e => NM[e[1]]).slice(0, 6).join(", ") || "none"} (out) · ${E.filter(e => e[1] === iso).map(e => NM[e[0]]).slice(0, 6).join(", ") || "none"} (in)</div>`;
        tip.style.display = "block"; tip.style.left = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = Math.min(ev.clientY + 14, innerHeight - tip.offsetHeight - 8) + "px"; });
      c.addEventListener("mouseleave", () => { lines.forEach(l => { const m = l.dataset.u === "MYS" || l.dataset.v === "MYS"; l.style.strokeOpacity = m ? 0.7 : 0.25; }); const t = document.querySelector(".tip"); if (t) t.style.display = "none"; });
    });
    cG.querySelectorAll(".legend").forEach(e => e.remove());
    const lg = document.createElement("div"); lg.className = "legend";
    const comms = D.communities[k][y] || [];
    lg.innerHTML = comms.slice(0, 8).map((c, i) => `<span><i style="background:${pal(i)}"></i>${c.slice().sort((a, b) => tot(b) - tot(a)).slice(0, 3).map(x => NM[x]).join(", ")}${c.length > 3 ? ` +${c.length - 3}` : ""}</span>`).join("");
    plot.after(lg);
    const rows = E.map(([u, v, w]) => [NM[u], NM[v], Math.round(1e4 * w) / 100]);
    const wrap = cG.querySelector(".tablewrap");
    cG.querySelector(".btn-table").onclick = e => { const on = wrap.hidden; wrap.hidden = !on; plot.hidden = on; e.target.textContent = on ? "Chart" : "Table";
      if (on) wrap.innerHTML = `<table><thead><tr><th>From</th><th>To</th><th>% of layer trade</th></tr></thead><tbody>${rows.map(r => `<tr>${r.map(v => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table>`; };
    cG.querySelector(".btn-csv").onclick = () => { const csv = [["from", "to", "share_pct"], ...rows].map(r => r.join(",")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `backbone_${k}_${y}.csv`; a.click(); };
  };
  const drawTable = (k, y, m) => {
    const N = D.nodes[k]?.[y]; if (!N) return;
    const order = Object.keys(N).sort((a, b) => (N[b][m] ?? -1) - (N[a][m] ?? -1));
    const top = order.slice(0, 15); if (!top.includes("MYS")) top.push("MYS");
    const f = (v, pct) => v == null ? "–" : pct ? ctx.fmt(100 * v) + "%" : ctx.fmt(v);
    cT.querySelector(".plot").innerHTML = `<div class="scroll"><table><thead><tr><th>#</th><th>Economy</th><th>Export share</th><th>Import share</th><th>PageRank (exp.)</th><th>PageRank (imp.)</th><th>Hub</th><th>Authority</th><th>Betweenness</th><th>Community</th></tr></thead><tbody>${
      top.map(iso => { const n = N[iso]; return `<tr${iso === "MYS" ? ' style="font-weight:700"' : ""}><td>${order.indexOf(iso) + 1}</td><td>${NM[iso]}</td><td>${f(n.out, 1)}</td><td>${f(n.in, 1)}</td><td>${f(n.pr_exp)}</td><td>${f(n.pr_imp)}</td><td>${f(n.hub)}</td><td>${f(n.auth)}</td><td>${f(n.btw)}</td><td><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${pal(n.comm)}"></i> ${n.comm + 1}</td></tr>`; }).join("")}</tbody></table></div>`;
  };
  const drawM = (c, m) => { const p = cM.querySelector(".plot"); p.innerHTML = ""; cM.querySelectorAll(".legend").forEach(e => e.remove());
    ctx.lineChart(cM, layersOf(c).map(k => ({ name: L[k].replace(/ \(BEC.*\)/, ""), points: yearsOf(k).map(y => ({ x: y, label: String(y), value: rankOf(k, y, m, "MYS") })) })), { unit: "rank", zero: false, file: `malaysia_rank_${m}` }); };
  const drawN = (c, m) => { const p = cN.querySelector(".plot"); p.innerHTML = ""; cN.querySelectorAll(".legend").forEach(e => e.remove());
    ctx.lineChart(cN, layersOf(c).map(k => ({ name: L[k].replace(/ \(BEC.*\)/, ""), points: Object.entries(D.net[k] || {}).map(([y, v]) => ({ x: +y, label: y, value: v[m] })).filter(q => q.value != null) })), { unit: NETM[m], zero: false, file: `network_${m}` }); };
  const drawC = k => { const ys = yearsOf(k); cC.querySelector(".plot").innerHTML = `<div class="scroll"><table><thead><tr><th>Year</th><th>Members</th></tr></thead><tbody>${ys.slice().reverse().map(y => { const c = (D.communities[k][y] || []).find(x => x.includes("MYS")) || []; return `<tr><td>${y}</td><td>${c.filter(x => x !== "MYS").map(x => NM[x]).join(", ")}</td></tr>`; }).join("")}</tbody></table></div>`; };
  const drawH = () => { cH.querySelector(".plot").innerHTML = ""; cH.querySelectorAll(".legend").forEach(e => e.remove());
    ctx.groupedBars(cH, Object.keys(L).filter(k => yearsOf(k).length).map(k => { const y = yearsOf(k).slice(-1)[0]; return { name: `${CL[k]}: ${L[k].replace(/ \(BEC.*\)/, "")}`, values: [rankOf(k, y, "pr_exp", "MYS"), rankOf(k, y, "pr_imp", "MYS")] }; }), ["Export side", "Import side"], { unit: "rank", file: "malaysia_rank_hs_bec" }); };

  const update = (what) => {
    const c = $c(".cl").value;
    if (what === "cl") { $c(".ly").innerHTML = layersOf(c).map(k => `<option value="${k}" ${k === (c === "HS" ? "hs_chips" : "bec_parts") ? "selected" : ""}>${L[k]}</option>`).join(""); }
    const k = $c(".ly").value;
    if (what !== "yr") { const ys = Object.keys(D.edges[k] || {}).map(Number).sort((a, b) => a - b); const cur = +$c(".yr").value; $c(".yr").innerHTML = ys.map(y => `<option ${y === (ys.includes(cur) ? cur : ys[ys.length - 1]) ? "selected" : ""}>${y}</option>`).join(""); }
    const y = +$c(".yr").value;
    drawGraph(k, y); drawTable(k, y, ctlT.querySelector("select").value);
    if (what !== "yr") { drawC(k); }
    if (what === "cl") { drawM(c, ctlM.querySelector("select").value); drawN(c, ctlN.querySelector("select").value); }
  };
  $c(".cl").onchange = () => update("cl"); $c(".ly").onchange = () => update("ly"); $c(".yr").onchange = () => update("yr");
  ctlT.querySelector("select").onchange = () => drawTable($c(".ly").value, +$c(".yr").value, ctlT.querySelector("select").value);
  ctlM.querySelector("select").onchange = e => drawM($c(".cl").value, e.target.value);
  ctlN.querySelector("select").onchange = e => drawN($c(".cl").value, e.target.value);
  update("cl"); drawH();
  const cav = document.createElement("p"); cav.className = "note";
  cav.innerHTML = `<b>Caveats.</b> The web covers about 50 economies that account for most semiconductor trade, not the whole world, so centralities are relative to this sample. Re-exports through Singapore and Hong Kong inflate their centrality, and trade values mix volumes with prices (especially memory). BEC categories are converted from HS by UN Comtrade; "parts and components" covers all industries, not only electronics. Community detection and the backbone depend on chosen settings (Louvain resolution 1; disparity filter α = ${D.alpha}); results that persist across years are the ones to rely on.`;
  host.appendChild(cav);
}


// ---- Fragmentation (MyEcons analysis of annual UN Comtrade data and UN voting) ----
async function fragmentation(ctx, host) {
  const D = await ctx.analysis("fragmentation.json");
  const intro = document.createElement("p"); intro.className = "lede";
  intro.innerHTML = `If geopolitics is splitting the semiconductor supply chain, trade between economies on opposite sides should fall relative to trade within each side, once each economy's overall trade and each pair's normal level are allowed for. This module runs that test, the standard one in the fragmentation literature, under three definitions of the sides: <b>UN voting</b> (the US and its allies against the Global South, from General Assembly votes); <b>technology alignment</b> (members of the US-led Pax Silica initiative against members of China's World AI Cooperation Organization, WAICO, with a third group in neither); and the <b>US–China pair</b> alone. If trade splits more along technology lines than along UN votes, fragmentation is being driven by technology policy rather than by general foreign-policy alignment.`;
  host.appendChild(intro);
  if (!D || !D.event) {
    const p = document.createElement("p"); p.className = "note";
    p.textContent = "Results will appear after the next estimation run.";
    host.appendChild(p); return;
  }
  const NM = D.names, ST = D.stages, SK = Object.keys(ST);
  const star = p => p < 0.01 ? "***" : p < 0.05 ? "**" : p < 0.1 ? "*" : "";
  const pc = c => c ? `${c.pct > 0 ? "+" : ""}${ctx.fmt(c.pct)}%${star(c.p)}` : "–";
  const DEF = { UN: "UN voting", TECH: "Technology alignment", USCN: "US–China" };
  const PT = { between: "Between blocs", pax_waico: "Pax Silica ↔ WAICO", pax_neither: "Pax Silica ↔ neither", waico_neither: "WAICO ↔ neither" };
  const src = `MyEcons estimates from annual UN Comtrade data, ${D.years[0]}–${D.years[1]}; UN voting from ${D.un_source}; Pax Silica membership from the US State Department, WAICO from its founding agreement (July 2026). Membership is fixed at its latest state and applied to all years. PPML with exporter-year, importer-year and country-pair fixed effects; standard errors clustered by pair. * p < 0.1, ** p < 0.05, *** p < 0.01.`;

  // findings
  const fx = [], P = D.pooled;
  const by = (d, k, per) => SK.map(st => [st, P[d]?.[st]?.[`${k}_x_${per}`]]).filter(([, c]) => c);
  const list = arr => arr.map(([st, c]) => `${ST[st].toLowerCase()} ${pc(c)}`).join("; ");
  const ua = P.USCN?.all?.between_x_2022_on;
  if (ua) fx.push(["US–China", `Trade between the US and China across the chain since 2022: ${pc(ua)}`, `Relative to 2010–18 and to what both economies' overall trade would predict. By stage: ${list(by("USCN", "between", "2022_on").filter(([st]) => st !== "all"))}. The cut is concentrated in boards, components and finished electronics; chips are not significantly affected.`]);
  const tw = by("TECH", "pax_waico", "2022_on");
  if (tw.length) fx.push(["Technology blocs", `Pax Silica ↔ WAICO trade since 2022: whole chain ${pc(P.TECH.all?.pax_waico_x_2022_on)}`, `By stage: ${list(tw.filter(([st]) => st !== "all"))}. Fragmentation along technology lines shows up in boards and components, not yet in chips or the chain as a whole.`]);
  const uw = by("UN", "between", "2022_on");
  if (uw.length) fx.push(["UN voting blocs", `Western ↔ Global South trade since 2022: whole chain ${pc(P.UN.all?.between_x_2022_on)}`, `By stage: ${list(uw.filter(([st]) => st !== "all"))}. Equipment trade across the UN voting divide has been falling since 2019, consistent with export controls on chip-making tools.`]);
  const my = D.connectors?.MYS;
  if (my) { const a = my.inputs_from_china.slice(-1)[0], b = my.outputs_to_pax.slice(-1)[0], a0 = my.inputs_from_china.find(x => x[0] === 2017), b0 = my.outputs_to_pax.find(x => x[0] === 2017);
    fx.push(["Malaysia as connector", `${ctx.fmt(a[1])}% of chip-chain inputs from China and Hong Kong; ${ctx.fmt(b[1])}% of output to Pax Silica economies`, `${a[0]}, against ${a0 ? ctx.fmt(a0[1]) : "–"}% and ${b0 ? ctx.fmt(b0[1]) : "–"}% in 2017. Malaysia is a WAICO founder that sells mostly to the Pax Silica side.`]); }
  const kf = document.createElement("div"); kf.className = "findings";
  kf.innerHTML = fx.map(([h, b, t]) => `<div class="card finding"><span class="kicker">${h}</span><h3>${b}</h3><p>${t}</p></div>`).join("");
  host.appendChild(kf);

  const g = document.createElement("div"); g.className = "grid"; host.appendChild(g);
  // bloc membership table
  const cB = ctx.card(g, { title: "Who is in which bloc", subtitle: "the ~50 economies of the trade panel under each definition", wide: true, note: `${Object.values(D.definitions).join(" ")} ${src}` });
  const groups = (m) => { const o = {}; Object.entries(m).forEach(([c, b]) => (o[b] = o[b] || []).push(c)); return o; };
  cB.querySelector(".plot").innerHTML = `<div class="scroll"><table><thead><tr><th>Definition</th><th>Groups and members</th></tr></thead><tbody>${Object.entries(D.blocs).map(([k, m]) => `<tr><td><b>${DEF[k]}</b></td><td>${Object.entries(groups(m)).map(([b, cs]) => `<b>${b}</b> (${cs.length}): ${cs.map(c => NM[c] || c).sort().join(", ")}`).join("<br>")}</td></tr>`).join("")}</tbody></table></div>`;
  cB.querySelector(".btns").hidden = true;
  // pooled table
  const cP = ctx.card(g, { title: "Has trade across bloc lines fallen?", subtitle: "% change in trade between blocs relative to within blocs, against 2010–18", wide: true, note: `Each cell compares trade between economies on opposite sides with trade within sides, in 2019–21 and from 2022, relative to 2010–18. Negative = fragmentation. ${src}` });
  const rows = [];
  for (const d of ["UN", "TECH", "USCN"]) for (const k of Object.keys(PT)) for (const per of ["2019_21", "2022_on"]) { const nm = `${k}_x_${per}`; if (SK.some(s => P[d]?.[s]?.[nm])) rows.push([d, k, per, nm]); }
  const shade = c => { if (!c || c.p >= 0.1) return ""; const a = Math.min(60, Math.round(Math.abs(Math.log1p(c.pct / 100)) * 90)); return ` style="background:color-mix(in srgb, ${c.pct > 0 ? "var(--s1)" : "var(--s2)"} ${a}%, transparent)"`; };
  cP.querySelector(".plot").innerHTML = `<div class="scroll"><table class="matrix"><thead><tr><th>Definition</th><th>Pairs</th><th>Period</th>${SK.map(s => `<th>${ST[s]}</th>`).join("")}</tr></thead><tbody>${rows.map(([d, k, per, nm]) => `<tr><td>${DEF[d]}</td><td>${PT[k]}</td><td>${per === "2019_21" ? "2019–21" : "2022 on"}</td>${SK.map(s => { const c = P[d]?.[s]?.[nm]; return `<td class="mx"${shade(c)}>${pc(c)}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
  cP.querySelector(".btns").hidden = true;
  // event study chart
  const cE = ctx.card(g, { title: "Fragmentation year by year", subtitle: `between-bloc trade relative to within-bloc trade, % difference from ${D.base}`, wide: true, note: `Coefficients on "between blocs × year", converted to % (exp(b) − 1); ${D.base} = 0. 95% intervals in the table view. Markers: US tariffs on China (2018), US export controls (Oct 2022), Pax Silica (Dec 2025). ${src}` });
  const ctl = document.createElement("div"); ctl.className = "controls";
  ctl.innerHTML = `<label>Stage <select class="s">${SK.map(s => `<option value="${s}" ${s === "chips" ? "selected" : ""}>${ST[s]}</option>`).join("")}</select></label>`;
  cE.querySelector(".plot").before(ctl);
  const drawE = () => { const s = ctl.querySelector(".s").value, plot = cE.querySelector(".plot"); plot.innerHTML = ""; cE.querySelectorAll(".legend").forEach(e => e.remove());
    const series = [];
    for (const d of ["UN", "TECH", "USCN"]) for (const [k, pts] of Object.entries(D.event[d]?.[s] || {})) if (k !== "pax_neither" && k !== "waico_neither")
      series.push({ name: d === "TECH" ? "Pax Silica ↔ WAICO" : d === "UN" ? "UN voting blocs" : "US ↔ China", points: pts.map(([y, b]) => ({ x: y, label: String(y), value: Math.round(1000 * (Math.exp(b) - 1)) / 10 })) });
    ctx.lineChart(cE, series, { unit: `% vs ${D.base}`, zero: false, file: "fragmentation_event_" + s, events: [{ x: 2018.5, title: "US tariffs on China" }, { x: 2022.8, title: "US export controls" }, { x: 2025.95, title: "Pax Silica launched" }] });
    const rowsT = []; for (const d of ["UN", "TECH", "USCN"]) for (const [k, pts] of Object.entries(D.event[d]?.[s] || {})) pts.forEach(([y, b, se]) => rowsT.push([DEF[d], PT[k], y, Math.round(1000 * (Math.exp(b) - 1)) / 10, Math.round(1000 * (Math.exp(b - 1.96 * se) - 1)) / 10, Math.round(1000 * (Math.exp(b + 1.96 * se) - 1)) / 10]));
    const wrap = cE.querySelector(".tablewrap");
    cE.querySelector(".btn-table").onclick = e => { const on = wrap.hidden; wrap.hidden = !on; plot.hidden = on; e.target.textContent = on ? "Chart" : "Table";
      if (on) wrap.innerHTML = `<table><thead><tr><th>Definition</th><th>Pairs</th><th>Year</th><th>%</th><th>95% low</th><th>95% high</th></tr></thead><tbody>${rowsT.map(r => `<tr>${r.map(v => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table>`; };
    cE.querySelector(".btn-csv").onclick = () => { const csv = [["definition", "pairs", "year", "pct", "low95", "high95"], ...rowsT].map(r => r.join(",")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `fragmentation_${s}.csv`; a.click(); };
  };
  ctl.querySelector("select").onchange = drawE; drawE();
  // shares
  const cS = ctx.card(g, { title: "Share of trade crossing bloc lines", subtitle: "% of chip-chain trade among the panel economies", note: `Raw shares, before allowing for growth in each economy's trade: they move with the rise of particular producers as well as with fragmentation. ${src}` });
  const ctlS = document.createElement("div"); ctlS.className = "controls";
  ctlS.innerHTML = `<label>Stage <select>${SK.map(s => `<option value="${s}" ${s === "all" ? "selected" : ""}>${ST[s]}</option>`).join("")}</select></label>`;
  cS.querySelector(".plot").before(ctlS);
  const drawS = s => { cS.querySelector(".plot").innerHTML = ""; cS.querySelectorAll(".legend").forEach(e => e.remove());
    const series = [];
    for (const d of ["UN", "TECH", "USCN"]) for (const [k, pts] of Object.entries(D.shares[d]?.[s] || {})) if (k !== "pax_neither" && k !== "waico_neither")
      series.push({ name: d === "TECH" ? "Pax Silica ↔ WAICO" : d === "UN" ? "UN voting blocs" : "US ↔ China", points: pts.map(([y, v]) => ({ x: y, label: String(y), value: v })) });
    ctx.lineChart(cS, series, { unit: "% of panel trade", file: "between_bloc_share_" + s }); };
  ctlS.querySelector("select").onchange = e => drawS(e.target.value); drawS("all");
  // connectors
  if (D.connectors) {
    const cC = ctx.card(g, { title: "Connectors: inputs from China, output to Pax Silica", subtitle: "chip-chain inputs bought from China and Hong Kong (%), and chip-chain output sold to Pax Silica economies (%)", note: `Inputs: equipment, chips, boards and components. Output: chips, boards and components, computers and phones. An economy high on both is positioned between the two sides. ${src}` });
    const ctlC = document.createElement("div"); ctlC.className = "controls";
    ctlC.innerHTML = `<label>Economy <select>${Object.entries(D.connectors).map(([c, v]) => `<option value="${c}">${v.name} (${v.tech})</option>`).join("")}</select></label>`;
    cC.querySelector(".plot").before(ctlC);
    const drawC = c => { const v = D.connectors[c]; cC.querySelector(".plot").innerHTML = ""; cC.querySelectorAll(".legend").forEach(e => e.remove());
      ctx.lineChart(cC, [{ name: "Inputs from China and HK", points: v.inputs_from_china.map(([y, x]) => ({ x: y, label: String(y), value: x })) },
        { name: "Output to Pax Silica", points: v.outputs_to_pax.map(([y, x]) => ({ x: y, label: String(y), value: x })) },
        { name: "Output to the US", points: v.outputs_to_us.map(([y, x]) => ({ x: y, label: String(y), value: x })) }], { unit: "%", file: "connector_" + c }); };
    ctlC.querySelector("select").onchange = e => drawC(e.target.value); drawC("MYS");
  }
  const cav = document.createElement("p"); cav.className = "note";
  cav.innerHTML = `<b>Reading these results.</b> Bloc membership is fixed at its latest state, so the test asks whether economies that ended up on opposite sides have been trading progressively less with each other; it does not claim that Pax Silica or WAICO caused changes before they existed (December 2025 and July 2026). Both groupings are recent, so their own effects can show only in the last year or two. UN voting mostly reflects North–South issues, which is why many US security partners fall in the Global South group. The US–China pair dominates trade between blocs under the technology definition, so the two results are not independent. Re-exports through Singapore and Hong Kong, memory price swings and the AI boom all affect values.`;
  host.appendChild(cav);
}
