const PEERS = { THA: "Thailand", IDN: "Indonesia", PHL: "Philippines", VNM: "Vietnam", SGP: "Singapore" };

export default {
  id: "longrun", title: "Long-run change",
  async render(main, ctx, [focus]) {
    main.innerHTML = `<h2 class="h">Long-run change</h2>
      <p class="lede">How the structure of the Malaysian economy has shifted since the 1960s: from tin, rubber and farming to manufacturing and services. Shading marks the policy eras; vertical lines mark major events (hover for details).</p>
      <div class="grid" id="g"></div>
      <h2 class="h" id="breaks">Structural breaks <small>where the trend of each series changed</small></h2>
      <p class="lede">Each row is one indicator for Malaysia; a dark cell marks a year in which its trend shifted significantly (Bai–Perron test, 5% level), a light cell a candidate break that is not significant. Dashed lines mark major shocks. Click a row to see the series with its breaks.</p>
      <div id="hm"></div><div class="panel" id="ex"></div>
      <h2 class="h">Speed of change <small>Malaysia relative to its ASEAN peers</small></h2>
      <div class="grid" id="sp"></div>
      <p class="from-seasc" id="src"></p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Output by sector", ids: ["NV.AGR.TOTL.ZS", "NV.IND.TOTL.ZS", "NV.IND.MANF.ZS", "NV.SRV.TOTL.ZS"], names: ["Agriculture", "Industry", "Manufacturing", "Services"], bands: true, events: true, wide: true, note: "Industry includes mining, manufacturing, utilities and construction; manufacturing is shown separately." });
    ctx.line(g, { title: "Jobs by sector", ids: ["SL.AGR.EMPL.ZS", "SL.IND.EMPL.ZS", "SL.SRV.EMPL.ZS"], names: ["Agriculture", "Industry", "Services"], bands: true });
    ctx.line(g, { title: "Manufacturing share of GDP: Malaysia and peers", ids: ["NV.IND.MANF.ZS"], geos: ["MYS", "THA", "IDN", "PHL"] });
    ctx.line(g, { title: "Urbanisation", ids: ["SP.URB.TOTL.IN.ZS"], bands: true });
    ctx.line(g, { title: "Natural resource rents", ids: ["NY.GDP.TOTL.RT.ZS"], bands: true, events: true, note: "Oil, gas, mineral and forest rents." });

    const [br, cat, tp, meta] = await Promise.all([ctx.seasc("breaks.json"), ctx.seasc("indicators.json"), ctx.seasc("turning_points.json"), ctx.seasc("meta.json")]);
    if (!br || !cat) { main.querySelector("#hm").innerHTML = `<p class="empty">Break tests appear after the first sync with SEASC.</p>`; return; }
    const info = Object.fromEntries(cat.indicators.map(i => [i.id, i]));
    const res = br.results.filter(r => r.country === "MYS" && r.bp && r.bp.breaks && r.bp.breaks.length);
    res.sort((a, b) => ((info[a.indicator]?.submodule || "") + (info[a.indicator]?.name || "")).localeCompare((info[b.indicator]?.submodule || "") + (info[b.indicator]?.name || "")));
    const rows = res.map(r => ({ id: r.indicator, name: info[r.indicator]?.name || r.indicator, first: r.first, last: r.last, r }));
    const cells = {};
    res.forEach(r => { cells[r.indicator] = {}; r.bp.breaks.forEach(y => cells[r.indicator][y] = r.bp.significant ? 2 : 1); });
    const yrs = []; const y0 = Math.min(...res.map(r => r.first)), y1 = Math.max(...res.map(r => r.last));
    for (let y = y0; y <= y1; y++) yrs.push(y);
    const marks = Object.entries(br.known_dates).map(([y, t]) => ({ year: +y, title: `${y} · ${t}` }));
    const nsig = res.filter(r => r.bp.significant).length;
    const hm = main.querySelector("#hm");
    const drawHm = (allRows) => {
      hm.innerHTML = `<div class="controls"><label><input type="checkbox" id="allr" ${allRows ? "checked" : ""}> Also show the ${res.length - nsig} indicators that have only candidate breaks</label></div>`;
      hm.querySelector("#allr").onchange = e => drawHm(e.target.checked);
      const rr = allRows ? rows : rows.filter(r => r.r.bp.significant);
      const c = ctx.card(hm, { title: "Structural breaks in Malaysian indicators", subtitle: `${nsig} of ${res.length} indicators with a significant break${allRows ? "; candidate breaks also shown" : ""}`, note: br.note + " Analysis: SEASC.", wide: true });
      ctx.heatmap(c, rr, yrs, cells, { marks, onClick: r => show(r.id), file: "malaysia_structural_breaks" });
    };
    drawHm(false);

    const ex = main.querySelector("#ex");
    const all = [...new Set((await ctx.seasc("series.csv")).filter(r => r.country === "MYS").map(r => r.indicator))].filter(i => info[i]).sort((a, b) => info[a].name.localeCompare(info[b].name));
    async function show(id, peer = "") {
      const r = br.results.find(x => x.country === "MYS" && x.indicator === id);
      ex.innerHTML = `<div class="controls"><label>Indicator <select id="sel">${all.map(i => `<option value="${i}" ${i === id ? "selected" : ""}>${info[i].name}</option>`).join("")}</select></label>
        <label>Compare with <select id="peer"><option value="">none</option>${Object.entries(PEERS).map(([k, v]) => `<option value="${k}" ${k === peer ? "selected" : ""}>${v}</option>`).join("")}</select></label></div><div id="exc"></div>`;
      ex.querySelector("#sel").onchange = e => show(e.target.value, ex.querySelector("#peer").value);
      ex.querySelector("#peer").onchange = e => show(ex.querySelector("#sel").value, e.target.value);
      const s = [{ name: "Malaysia", points: await ctx.seascSeries(id) }];
      if (peer) s.push({ name: PEERS[peer], points: await ctx.seascSeries(id, peer) });
      const brk = r && r.bp ? r.bp.breaks.map(y => ({ x: y, title: `${y} · ${r.bp.significant ? "significant" : "candidate"} trend break (Bai–Perron)` })) : [];
      if (r && r.za && r.za.p < 0.05) brk.push({ x: r.za.year, title: `${r.za.year} · Zivot–Andrews break (p = ${r.za.p})` });
      const chow = r && r.chow ? r.chow.filter(k => k.p < 0.05).map(k => `${k.event} (${k.year})`).join(", ") : "";
      const cc = ctx.card(ex.querySelector("#exc"), { title: info[id].name, subtitle: info[id].unit + " · dashed lines mark breaks in Malaysia's series", note: `${chow ? "Chow test also finds a significant change at: " + chow + ". " : ""}Source: ${info[id].source}; break tests by SEASC.`, wide: true });
      ctx.lineChart(cc, s, { unit: info[id].unit, events: brk, eventTol: 0.6, file: id });
      if (ex.dataset.scroll) ex.scrollIntoView({ behavior: "smooth", block: "start" });
      ex.dataset.scroll = "1";
    }
    show(focus && info[focus] ? focus : (rows.find(r => r.r.bp.significant) || rows[0]).id);

    if (tp && tp.speed_country && tp.speed_country.MYS) {
      const sc = tp.speed_country.MYS, sp = main.querySelector("#sp");
      const c1 = ctx.card(sp, { title: "How fast Malaysia changes, by area", subtitle: "pace relative to the ASEAN median; below 1 = faster than the region", note: "Pace: years the typical annual change takes to cover one cross-country standard deviation. Analysis: SEASC." });
      ctx.barChart(c1, Object.entries(sc.groups).map(([k, v]) => ({ name: k, value: v })).sort((a, b) => a.value - b.value), { unit: "× regional pace", file: "speed_by_area" });
      const nm = id => info[id]?.name || id;
      const c2 = ctx.card(sp, { title: "Fastest and slowest movers", subtitle: "years to move one regional standard deviation: Malaysia against the region" });
      c2.querySelector(".plot").innerHTML = `<table><thead><tr><th></th><th>Indicator</th><th>Malaysia</th><th>Region</th></tr></thead><tbody>${
        sc.faster.map(f => `<tr><td>Faster</td><td>${nm(f[0])}</td><td>${f[1]}</td><td>${f[2]}</td></tr>`).join("")}${
        sc.slower.map(f => `<tr><td>Slower</td><td>${nm(f[0])}</td><td>${f[1]}</td><td>${f[2]}</td></tr>`).join("")}</tbody></table>
        <p class="note" style="margin-top:8px">Overall, Malaysia moves at ${sc.overall}× the regional pace. ${sc.stalled.length} indicators are effectively stalled.</p>`;
      c2.querySelector(".btns").hidden = true;
    }
    const tc = await ctx.seasc("tech_cycles.csv"), tin = (tc || []).filter(r => r.series === "tin" && r.country === "WLD");
    if (tin.length) {
      const sp2 = main.querySelector("#sp");
      const c3 = ctx.card(sp2, { title: "The tin super-cycle", subtitle: "real tin price, deviation from long-run trend, %: super-cycle (20–70 years) and short cycle (2–8 years)", note: "Tin was the backbone of Malaysia's colonial and early post-independence economy. Christiano–Fitzgerald filter on World Bank real prices. Computed by SEASC.", wide: true });
      ctx.lineChart(c3, [{ name: "Super-cycle", points: tin.map(r => ({ x: +r.year, label: r.year, value: +r.long * 100 })) }, { name: "Short cycle", points: tin.map(r => ({ x: +r.year, label: r.year, value: +r.short * 100 })), color: "var(--text2)" }], { unit: "% from trend", events: ctx.eventMarks(), file: "tin_cycle" });
    }
    if (meta) main.querySelector("#src").textContent = `Break tests and speed of change are computed by SEASC (seasc.org) and synced to MyEcons on ${meta.synced}.`;
  },
};
