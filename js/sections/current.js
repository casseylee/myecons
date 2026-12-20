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
      <h2 class="h">Is anything shifting? <small>quarterly break tests</small></h2><div id="hf"></div>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Real GDP growth by sector", ids: ["gdp_real_q_yoy", "gdp_mfg_q_yoy", "gdp_srv_q_yoy", "gdp_con_q_yoy"], names: ["GDP", "Manufacturing", "Services", "Construction"], subtitle: "% on the same quarter a year earlier", wide: true });
    ctx.line(g, { title: "Headline inflation", ids: ["cpi_infl_m"], from: 2010, subtitle: "% on the same month a year earlier" });
    ctx.line(g, { title: "Industrial production", ids: ["ipi_yoy_m"], subtitle: "% on the same month a year earlier" });
    ctx.line(g, { title: "Unemployment rate", ids: ["u_rate_m"] });
    ctx.line(g, { title: "Exports", ids: ["exports_yoy_m"], from: 2010, subtitle: "% on the same month a year earlier" });
      const hf = await ctx.seasc("hf_breaks.json"), rows = (hf?.series || []).filter(r => r.country === "MYS");
    if (rows.length) {
      const reg = r => r.regimes.map(g => `${g.from}–${g.to}: <b>${ctx.fmt(g.mean)}</b>`).join("<br>");
      const end = r => { const e = (r.end_q || []).find(x => x.m === 4) || (r.end_q || [])[0]; return e ? (e.p < 0.05 ? `<span class="st st-watch">Shift?</span> last ${e.m} quarters ${e.dev > 0 ? "above" : "below"} the regime average (p = ${e.p})` : `<span class="st st-ok">In line</span> p = ${e.p}`) : "–"; };
      main.querySelector("#hf").innerHTML = `<div class="card"><div class="scroll"><table><thead><tr><th>Series</th><th>Measure</th><th>Average by regime (breaks found)</th><th>One-off shocks (quarters removed)</th><th>Latest quarters</th></tr></thead><tbody>${
        rows.map(r => `<tr><td>${r.label}<br><span class="muted">${r.first}–${r.last}</span></td><td class="muted">${r.unit}</td><td>${reg(r)}</td><td>${(r.one_offs || []).map(o => o.end && o.end !== o.date ? `${o.date} to ${o.end}` : o.date).join("<br>") || "–"}</td><td>${end(r)}</td></tr>`).join("")}</tbody></table></div>
        <p class="note">Bai–Perron tests for shifts in the average quarterly growth rate after seasonal adjustment; one-off shocks are removed first. "Latest quarters" checks whether the most recent quarters differ from the current regime's average. Computed by SEASC; next phase adds the same tests on DOSM's own monthly series.</p></div>`;
    }
  },
};
