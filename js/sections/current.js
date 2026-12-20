export default {
  id: "current", title: "Current conditions",
  async render(main, ctx) {
    const ids = ["gdp_real_q_yoy", "cpi_infl_m", "ipi_yoy_m", "u_rate_m", "p_rate_m", "exports_yoy_m"];
    const tiles = ids.map(id => {
      const a = ctx.get(id), p = a[a.length - 1], q = a[a.length - 2];
      if (!p) return `<div class="tile"><b>–</b><span>${ctx.ind[id].label}</span></div>`;
      const ch = q ? p.value - q.value : null;
      return `<div class="tile"><b>${ctx.fmt(p.value)}%</b><span>${ctx.ind[id].label}<br><small>${p.label}${ch != null ? ` · ${ch >= 0 ? "▲" : "▼"} ${ctx.fmt(Math.abs(ch))} pt on ${q.label}` : ""}</small></span></div>`;
    }).join("");
    main.innerHTML = `<h2 class="h">Current conditions</h2>
      <p class="lede">The latest monthly and quarterly readings from DOSM, refreshed every week.</p>
      <div class="tiles">${tiles}</div><div class="grid" id="g"></div>
      <h2 class="h">Is anything shifting? <small>break tests on DOSM monthly and quarterly data</small></h2><div id="hf"></div>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Real GDP growth by sector", ids: ["gdp_real_q_yoy", "gdp_mfg_q_yoy", "gdp_srv_q_yoy", "gdp_con_q_yoy"], names: ["GDP", "Manufacturing", "Services", "Construction"], subtitle: "% on the same quarter a year earlier", wide: true });
    ctx.line(g, { title: "Headline inflation", ids: ["cpi_infl_m"], from: 2010, subtitle: "% on the same month a year earlier" });
    ctx.line(g, { title: "Industrial production", ids: ["ipi_yoy_m"], subtitle: "% on the same month a year earlier" });
    ctx.line(g, { title: "Unemployment rate", ids: ["u_rate_m"] });
    ctx.line(g, { title: "Exports", ids: ["exports_yoy_m"], from: 2010, subtitle: "% on the same month a year earlier" });
      const br = await ctx.analysis("dosm_breaks.json"), hfEl = main.querySelector("#hf");
    if (br?.series?.length) {
      const tx = l => l.includes("Q") ? +l.slice(0, 4) + (+l.slice(-1) - 1) / 4 : +l.slice(0, 4) + (+l.slice(5, 7) - 1) / 12;
      const summary = br.series.map(r => {
        const e = r.end.find(x => x.m === (r.freq === "M" ? 6 : 4)) || r.end[0];
        const st = e ? (e.p < 0.05 ? `<span class="st st-watch">Shift?</span> last ${e.m} ${r.freq === "M" ? "months" : "quarters"} ${e.dev > 0 ? "above" : "below"} the regime average (p = ${e.p})` : `<span class="st st-ok">In line</span> p = ${e.p}`) : "–";
        return `<tr><td>${r.label}</td><td>${r.breaks.map(b => `${b.date} <span class="muted">(${ctx.fmt(b.before)} → ${ctx.fmt(b.after)})</span>`).join("<br>") || "none found"}</td><td>${ctx.fmt(r.regimes[r.regimes.length - 1].mean)} <span class="muted">since ${r.regimes[r.regimes.length - 1].from}</span></td><td>${st}</td></tr>`;
      }).join("");
      hfEl.innerHTML = `<div class="card"><div class="scroll"><table><thead><tr><th>Series</th><th>Breaks (average before → after)</th><th>Current regime average</th><th>Latest months or quarters</th></tr></thead><tbody>${summary}</tbody></table></div>
        <p class="note">Bai–Perron tests for shifts in the average of each series (growth rates after seasonal adjustment; levels for the unemployment and participation rates), with one-off shocks such as the 2020 lockdowns removed first; minimum regime two years. "Latest" asks whether the most recent months or quarters already depart from the current regime. MyEcons analysis of DOSM data, method adapted from SEASC. Flags for analysts, not findings.</p></div><div class="grid" id="hfg"></div>`;
      const gg = hfEl.querySelector("#hfg");
      br.series.forEach(r => {
        let pts = r.series.map(([l, v]) => ({ x: tx(l), label: l, value: v }));
        const smooth = r.freq === "M" && r.tested === "growth";
        if (smooth) pts = pts.map((p, i) => i < 5 ? null : { ...p, value: +(pts.slice(i - 5, i + 1).reduce((a, q) => a + q.value, 0) / 6).toFixed(3) }).filter(Boolean);
        const step = []; r.regimes.forEach(g => { step.push({ x: tx(g.from), label: g.from, value: g.mean }); step.push({ x: tx(g.to), label: g.to, value: g.mean }); });
        const oo = r.one_offs.map(o => o.date === o.end ? o.date : o.date + " to " + o.end);
        const c = ctx.card(gg, { title: r.label, subtitle: `${r.unit}${smooth ? ", 6-month moving average shown" : ""}; ${r.first}–${r.last}`, note: oo.length ? `One-off shocks removed before testing: ${oo.length > 6 ? oo.length + " episodes, latest " + oo.slice(-3).join(", ") : oo.join(", ")}.` : "" });
        ctx.lineChart(c, [{ name: smooth ? r.label + " (6-month average)" : r.label, points: pts, color: "var(--s1)" }, { name: "Regime average", points: step, color: "var(--s2)" }], { unit: r.unit, zero: r.tested === "growth", gap: 1, events: r.breaks.map(b => ({ x: tx(b.date), title: `${b.date} · break (95% interval ${b.ci[0]} to ${b.ci[1]})` })), eventTol: 0.05, file: "breaks_" + r.id });
      });
    }
  },
};
