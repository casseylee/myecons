export default {
  id: "shocks", title: "Shocks & resilience",
  render(main, ctx) {
    main.innerHTML = `<h2 class="h">Shocks & resilience</h2>
      <p class="lede">How the major downturns of 1985–86, 1997–98, 2008–09 and 2020 played out, and how exposed the economy is today.</p>
      <div class="grid" id="g"></div><p class="soon">Coming in the next phase: crisis look-back (how each episode unfolded across output, trade, prices and jobs), a vulnerability dashboard, and a shock watch on commodity prices, partner growth and financial conditions.</p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Real GDP growth through the crises", ids: ["NY.GDP.MKTP.KD.ZG"], events: true, wide: true, from: 1980 });
    ctx.line(g, { title: "Quarterly real GDP growth", ids: ["gdp_real_q_yoy"], events: true, subtitle: "% on the same quarter a year earlier" });
    ctx.line(g, { title: "Unemployment rate (monthly)", ids: ["u_rate_m"], events: true });
  },
};
