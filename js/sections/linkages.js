const NAMES = {
  MYS: "Malaysia", THA: "Thailand", IDN: "Indonesia", PHL: "Philippines", VNM: "Vietnam", SGP: "Singapore", BRN: "Brunei", KHM: "Cambodia", LAO: "Laos",
  CHN: "China", USA: "United States", JPN: "Japan", KOR: "Korea", TWN: "Taiwan", HKG: "Hong Kong", IND: "India", AUS: "Australia",
  EU: "European Union", DEU: "Germany", FRA: "France", GBR: "United Kingdom", NLD: "Netherlands", ASEAN: "Rest of ASEAN", OTHER: "Other",
};
const nm = c => NAMES[c] || c;
const LALL = { HT: "High technology", MT: "Medium technology", LT: "Low technology", RB: "Resource-based", PP: "Primary products", OT: "Other" };
const TECH = ["ic", "semi", "epart", "cpart", "hdd", "server", "comp", "solar", "tin"];
const PEERS = ["MYS", "THA", "VNM", "SGP", "PHL", "IDN"];

const latestYear = rows => Math.max(...rows.map(r => +r.year));
const pts = (rows, col) => rows.map(r => ({ x: +r.year, label: r.year, value: +r[col] })).filter(p => r0(p)).sort((a, b) => a.x - b.x);
const r0 = p => p.value !== null && Number.isFinite(p.value) && !isNaN(p.value);

export default {
  id: "linkages", title: "Linkages",
  async render(main, ctx) {
    main.innerHTML = `<h2 class="h">Linkages</h2>
      <p class="lede">Malaysia's ties to the world economy: what it trades and with whom, where it sits in Asian production networks, how exposed it is to demand in its partners, and who invests in it.</p>
      <div class="grid" id="g"></div>
      <h2 class="h">What Malaysia exports</h2><div class="grid" id="tr"></div>
      <h2 class="h">Electronics and technology goods</h2><div class="grid" id="tk"></div>
      <h2 class="h">Global value chains <small>ADB multiregional input–output tables</small></h2><div class="grid" id="gv"></div>
      <h2 class="h">Investment and trade agreements</h2><div class="grid" id="fd"></div>
      <h2 class="h">Geoeconomics <small>Malaysia between the major powers</small></h2><div class="grid" id="ge"></div>
      <p class="from-seasc" id="src"></p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Trade openness", ids: ["NE.TRD.GNFS.ZS"], geos: ["MYS", "THA", "VNM", "IDN"] });
    ctx.line(g, { title: "Monthly exports and imports", ids: ["exports_m", "imports_m"], names: ["Exports", "Imports"], from: 2010, events: true });

    const F = ["trade_composition.csv", "trade_series.csv", "trade_top_partners.csv", "tech_trade.csv", "tech_meta.json", "gvc.csv", "gvc_sectors.csv", "gvc_partners.csv", "gvc_meta.json", "net_partners.csv", "ext_fdi.csv", "agreement_members.csv", "agreements.csv", "trade_meta.json", "meta.json", "geoecon.json", "geoecon_unga.csv"];
    const [tc, ts, tp, tt, tm, gvc, gsec, gpar, gm, np, fdi, am, ag, trm, meta, geo, unga] = await Promise.all(F.map(f => ctx.seasc(f)));
    const my = rows => (rows || []).filter(r => r.country === "MYS");
    const srcTrade = `Source: ${trm?.source || "UN Comtrade"}; computed by SEASC.`;

    // --- Trade structure
    const tr = main.querySelector("#tr");
    const comp = my(tc);
    if (comp.length) {
      const c = ctx.card(tr, { title: "Exports by technology content", subtitle: "% of merchandise exports (Lall classification)", note: srcTrade, wide: true });
      ctx.lineChart(c, Object.keys(LALL).map(k => ({ name: LALL[k], points: pts(comp.filter(r => r.group === k), "share") })), { unit: "% of exports", events: ctx.eventMarks(), file: "exports_by_technology" });
    }
    const ser = my(ts), sp = id => pts(ser.filter(r => r.indicator === id), "value");
    if (ser.length) {
      const c = ctx.card(tr, { title: "Where exports go", subtitle: "% of merchandise exports", note: srcTrade });
      ctx.lineChart(c, [["TRD.X.CHN", "China"], ["TRD.X.USA", "United States"], ["TRD.X.ASEAN", "Rest of ASEAN"]].map(([k, n]) => ({ name: n, points: sp(k) })), { unit: "% of exports", file: "export_destinations" });
      const c2 = ctx.card(tr, { title: "Where imports come from", subtitle: "% of merchandise imports", note: srcTrade });
      ctx.lineChart(c2, [["TRD.M.CHN", "China"], ["TRD.M.USA", "United States"], ["TRD.M.ASEAN", "Rest of ASEAN"]].map(([k, n]) => ({ name: n, points: sp(k) })), { unit: "% of imports", file: "import_sources" });
      const c3 = ctx.card(tr, { title: "Export concentration", subtitle: "Herfindahl–Hirschman index across products (higher = more concentrated)", note: srcTrade });
      ctx.lineChart(c3, [{ name: "Malaysia", points: sp("TRD.HHI") }], { events: ctx.eventMarks(), file: "export_concentration" });
    }
    const top = my(tp);
    if (top.length) {
      const y = latestYear(top), t = f => top.filter(r => +r.year === y && r.flow === f).sort((a, b) => a.rank - b.rank).slice(0, 10);
      const c = ctx.card(tr, { title: `Top trading partners, ${y}`, subtitle: "% of merchandise exports and imports" });
      const X = t("X"), M = t("M");
      c.querySelector(".plot").innerHTML = `<table><thead><tr><th>#</th><th>Export market</th><th>%</th><th>Import source</th><th>%</th></tr></thead><tbody>${
        X.map((r, i) => `<tr><td>${r.rank}</td><td>${r.partner}</td><td>${(+r.share).toFixed(1)}</td><td>${M[i]?.partner || ""}</td><td>${M[i] ? (+M[i].share).toFixed(1) : ""}</td></tr>`).join("")}</tbody></table>`;
      c.querySelector(".note").textContent = srcTrade;
      c.querySelector(".btns").hidden = true;
    }

    // --- Technology goods
    const tk = main.querySelector("#tk"), tech = my(tt), basket = tm?.basket || {};
    if (tech.length) {
      const y = latestYear(tech);
      const items = tech.filter(r => +r.year === y && basket[r.item] && !basket[r.item].sub && r.xw !== "")
        .map(r => ({ name: basket[r.item].label, value: +r.xw, extra: `<div class="tu">RCA ${r.rca || "–"}; ${(+r.xs).toFixed(1)}% of Malaysia's exports</div>` }))
        .sort((a, b) => b.value - a.value).slice(0, 16);
      const c = ctx.card(tk, { title: `Malaysia's share of world exports, ${y}`, subtitle: "% of world exports of each product; hover for revealed comparative advantage", note: `Source: ${tm.source}; computed by SEASC.` });
      ctx.barChart(c, items, { unit: "% of world exports", file: "world_export_shares" });
      const c2 = ctx.card(tk, { title: "Share of world exports over time", subtitle: "% of world exports", note: "Source: UN Comtrade; computed by SEASC." });
      const cyc = await ctx.seasc("tech_cycles.csv"), cy = k => (cyc || []).filter(r => r.series === "ict_x" && r.country === k).map(r => ({ x: +r.year, label: r.year, value: +r.short * 100 }));
      if (cy("MYS").length) {
        const c3 = ctx.card(tk, { title: "The electronics cycle", subtitle: "electronics and ICT exports, short-cycle component (2–8 years), % deviation from trend", note: "Christiano–Fitzgerald band-pass filter on real export values. Computed by SEASC from UN Comtrade." });
        ctx.lineChart(c3, [{ name: "Malaysia", points: cy("MYS") }, { name: "World", points: cy("WLD"), color: "var(--text2)" }], { unit: "% from trend", events: ctx.eventMarks(), file: "electronics_cycle" });
      }
      ctx.lineChart(c2, ["ic", "semi", "hdd", "solar"].filter(k => basket[k]).map(k => ({ name: basket[k].label.replace(/ \(.*\)/, ""), points: pts(tech.filter(r => r.item === k && r.xw !== ""), "xw") })), { unit: "% of world exports", file: "world_export_share_trend" });
    }

    // --- GVCs
    const gv = main.querySelector("#gv"), gattr = gm?.attribution ? `Source: ${gm.attribution} Computed by SEASC.` : "Source: ADB MRIO; computed by SEASC.";
    if ((gvc || []).length) {
      const m = my(gvc);
      const c = ctx.card(gv, { title: "Malaysia in global value chains", subtitle: "% of gross exports", note: "Participation = backward + forward. Backward: foreign value added in Malaysia's exports. Forward: Malaysian value added in other countries' exports. " + gattr });
      ctx.lineChart(c, [{ name: "Participation", points: pts(m, "gvc_part") }, { name: "Backward", points: pts(m, "fva_share") }, { name: "Forward", points: pts(m, "dvx_share") }], { unit: "% of gross exports", file: "gvc_malaysia" });
      const c2 = ctx.card(gv, { title: "GVC participation: Malaysia and peers", subtitle: "% of gross exports", note: gattr });
      ctx.lineChart(c2, PEERS.filter(k => gvc.some(r => r.country === k)).slice(0, 4).map(k => ({ name: nm(k), points: pts(gvc.filter(r => r.country === k), "gvc_part") })), { unit: "% of gross exports", file: "gvc_peers" });
    }
    const gs = my(gsec);
    if (gs.length) {
      const y = latestYear(gs), secs = gm?.sectors || {};
      const rows = gs.filter(r => +r.year === y).sort((a, b) => +b.exports - +a.exports).slice(0, 12);
      const c = ctx.card(gv, { title: `Foreign content of exports by sector, ${y}`, subtitle: "foreign value added, % of the sector's gross exports; 12 largest export sectors", note: gattr });
      ctx.barChart(c, rows.map(r => ({ name: (secs[r.sector] || r.sector).replace(/, nec.*$/, "").slice(0, 34), value: +r.fva_share, extra: `<div class="tu">exports US$${Math.round(+r.exports / 1000)} bn</div>` })).sort((a, b) => b.value - a.value), { unit: "% of sector exports", file: "fva_by_sector" });
    }
    const gp = my(gpar);
    if (gp.length) {
      const y = latestYear(gp), rows = gp.filter(r => +r.year === y);
      const c = ctx.card(gv, { title: `Whose value added is in Malaysia's exports, ${y}`, subtitle: "% of the foreign value added in Malaysia's gross exports", note: gattr });
      ctx.barChart(c, rows.map(r => ({ name: nm(r.partner), value: +r.fva_from_share })).sort((a, b) => b.value - a.value).slice(0, 10), { unit: "% of foreign value added", file: "fva_origin" });
    }
    const npm = my(np);
    if (npm.length) {
      const y = latestYear(npm);
      const c = ctx.card(gv, { title: `How much of Malaysia's GDP depends on demand abroad, ${y}`, subtitle: "Malaysian value added absorbed by final demand in each partner, % of GDP", note: "Counts indirect routes too (e.g. Malaysian parts in Chinese exports to the US count towards US demand). " + gattr });
      ctx.barChart(c, npm.filter(r => +r.year === y).map(r => ({ name: nm(r.partner), value: +r.demand_gdp })).sort((a, b) => b.value - a.value).slice(0, 10), { unit: "% of GDP", file: "demand_exposure" });
      const c2 = ctx.card(gv, { title: "Exposure to China, the US and Japan over time", subtitle: "Malaysian GDP absorbed by final demand in each, %", note: gattr });
      ctx.lineChart(c2, ["CHN", "USA", "JPN", "EU"].map(k => ({ name: nm(k), points: pts(npm.filter(r => r.partner === k), "demand_gdp") })), { unit: "% of GDP", file: "demand_exposure_trend" });
    }

    // --- FDI and agreements
    const fd = main.querySelector("#fd");
    ctx.line(fd, { title: "FDI net inflows", ids: ["BX.KLT.DINV.WD.GD.ZS"], bands: true, events: true });
    const f = my(fdi).filter(r => r.share !== "" && r.source !== "TOTAL");
    if (f.length) {
      const y = latestYear(f), rows = f.filter(r => +r.year === y && r.source !== "OTHER");
      const basis = rows[0]?.basis === "O" ? "reported by Malaysia" : "mirror data from investor economies";
      const c = ctx.card(fd, { title: `Who owns the FDI stock in Malaysia, ${y}`, subtitle: `% of inward direct investment position (${basis})`, note: "Source: IMF Direct Investment Positions; computed by SEASC." });
      ctx.barChart(c, rows.map(r => ({ name: nm(r.source), value: +r.share, extra: `<div class="tu">US$${(+r.usd_m / 1000).toFixed(1)} bn</div>` })).sort((a, b) => b.value - a.value), { unit: "% of FDI stock", file: "fdi_by_source" });
    }
    const mem = (am || []).filter(r => r.economy === "MYS"), info = Object.fromEntries((ag || []).map(a => [a.id, a]));
    if (mem.length) {
      const rows = mem.map(r => ({ ...info[r.id], in_force: r.in_force || info[r.id]?.in_force })).filter(a => a.name)
        .sort((a, b) => (a.in_force || "9999").localeCompare(b.in_force || "9999"));
      const c = ctx.card(fd, { title: "Malaysia's trade agreements", subtitle: `${rows.length} agreements, by date in force`, wide: true, note: "Compiled by SEASC from ASEAN, WTO and government records." });
      c.querySelector(".plot").innerHTML = `<div class="scroll tablewrap" style="max-height:360px"><table><thead><tr><th>In force</th><th>Agreement</th><th>Type</th><th>Status</th></tr></thead><tbody>${
        rows.map(a => `<tr><td>${(a.in_force || "–").slice(0, 7)}</td><td><b>${a.short_name}</b> · ${a.name}</td><td>${a.type || ""}</td><td>${a.status || ""}</td></tr>`).join("")}</tbody></table></div>`;
      c.querySelector(".btns").hidden = true;
    }
    // --- Geoeconomics
    const ge = main.querySelector("#ge");
    if (geo?.index?.MYS) {
      const P = ["CHN", "USA", "JPN", "EU", "ASEAN"], idx = geo.index.MYS;
      const comp = (geo.index_components || []).map(c => c[1].replace(/^\w/, ch => ch.toLowerCase())).join(", ");
      const c = ctx.card(ge, { title: "Who matters most to Malaysia's economy", subtitle: "economic weight of each power in Malaysia's external ties, %", note: `Composite of ${comp}, as available each year. Computed by SEASC.`, wide: true });
      ctx.lineChart(c, P.map(k => ({ name: nm(k), points: Object.entries(idx).filter(([, v]) => v.w[k] != null).map(([y, v]) => ({ x: +y, label: y, value: v.w[k] })) })), { unit: "% weight", events: ctx.eventMarks(), file: "power_weights" });
      const S = geo.series.MYS, CH = { x: "Exports", m: "Imports", vsrc: "Foreign value added in Malaysia's exports", vdst: "Final demand absorbing Malaysian value added", fdi: "Inward FDI positions" };
      const box = document.createElement("div"); ge.appendChild(box);
      const draw = ch => {
        box.innerHTML = "";
        const cc = ctx.card(box, { title: "China against the US, channel by channel", subtitle: `${CH[ch]}, % share of Malaysia's total` });
        const sel = document.createElement("div"); sel.className = "controls";
        sel.innerHTML = `<label>Channel <select>${Object.entries(CH).map(([k, v]) => `<option value="${k}" ${k === ch ? "selected" : ""}>${v}</option>`).join("")}</select></label>`;
        cc.querySelector("figcaption").after(sel);
        sel.querySelector("select").onchange = e => draw(e.target.value);
        cc.querySelector(".note").textContent = "Sources: UN Comtrade, ADB MRIO, IMF; computed by SEASC.";
        ctx.lineChart(cc, ["CHN", "USA", "JPN", "EU"].filter(k => S[k]?.[ch]).map(k => ({ name: nm(k), points: S[k][ch][0].map((y, i) => ({ x: y, label: String(y), value: S[k][ch][1][i] })).filter(p => p.value != null) })), { unit: "% share", file: "china_us_" + ch });
      };
      draw("x");
    }
    const un = (unga || []).filter(r => r.country === "MYS");
    if (un.length) {
      const c = ctx.card(ge, { title: "Voting with the powers at the UN", subtitle: "share of UN General Assembly votes on which Malaysia voted the same way", note: "Source: UN General Assembly recorded votes (UN Digital Library; Voeten dataset); computed by SEASC." });
      ctx.lineChart(c, ["CHN", "RUS", "USA", "JPN"].map(k => ({ name: k === "RUS" ? "Russia" : nm(k), points: un.filter(r => r.partner === k && r.agree !== "").map(r => ({ x: +r.year, label: r.year, value: +r.agree * 100 })) })), { unit: "% of votes", zero: false, file: "unga_alignment" });
    }
    const fo = geo?.survey?.forced;
    if (fo) {
      const yrs = Object.keys(fo).sort();
      const c = ctx.card(ge, { title: "If forced to choose: China or the US?", subtitle: "% of respondents who would align with China (ISEAS State of Southeast Asia survey)", note: "The ASEAN average weights member states equally. Source: ISEAS–Yusof Ishak Institute, The State of Southeast Asia survey reports; compiled by SEASC." });
      ctx.lineChart(c, [{ name: "Malaysia", points: yrs.map(y => ({ x: +y, label: y, value: fo[y].v.MYS })) }, { name: "ASEAN average", points: yrs.map(y => ({ x: +y, label: y, value: fo[y].v.ASEAN })), color: "var(--text2)" }], { unit: "% choosing China", zero: false, file: "forced_choice" });
    }
    if (meta) main.querySelector("#src").textContent = `Trade, value-chain, investment, agreement and geoeconomic analysis is computed by SEASC (seasc.org) and synced to MyEcons on ${meta.synced}.`;
  },
};
