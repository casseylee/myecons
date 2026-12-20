export default {
  id: "current", title: "Current conditions",
  render(main, ctx) {
    const ids = ["gdp_real_q_yoy", "cpi_infl_m", "ipi_yoy_m", "u_rate_m", "p_rate_m", "exports_yoy_m"];
    const tiles = ids.map(id => {
      const a = ctx.get(id), p = a[a.length - 1], q = a[a.length - 2];
      if (!p) return `<div class="tile"><b>–</b><span>${ctx.ind[id].label}</span></div>`;
      const ch = q ? p.value - q.value : null;
      return `<div class="tile"><b>${ctx.fmt(p.value)}%</b><span>${ctx.ind[id].label}<br><small>${p.label}${ch != null ? ` · ${ch >= 0 ? "▲" : "▼"} ${ctx.fmt(Math.abs(ch))} pt on ${q.label}` : ""}</small></span></div>`;
    }).join("");
    main.innerHTML = `<h2 class="h">Current conditions</h2>
      <p class="lede">The latest monthly and quarterly readings from DOSM, refreshed every week.</p>
      <div class="tiles">${tiles}</div><div class="grid" id="g"></div>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Real GDP growth by sector", ids: ["gdp_real_q_yoy", "gdp_mfg_q_yoy", "gdp_srv_q_yoy", "gdp_con_q_yoy"], names: ["GDP", "Manufacturing", "Services", "Construction"], subtitle: "% on the same quarter a year earlier", wide: true });
    ctx.line(g, { title: "Headline inflation", ids: ["cpi_infl_m"], from: 2010, subtitle: "% on the same month a year earlier" });
    ctx.line(g, { title: "Industrial production", ids: ["ipi_yoy_m"], subtitle: "% on the same month a year earlier" });
    ctx.line(g, { title: "Unemployment rate", ids: ["u_rate_m"] });
    ctx.line(g, { title: "Exports", ids: ["exports_yoy_m"], from: 2010, subtitle: "% on the same month a year earlier" });
  },
};
