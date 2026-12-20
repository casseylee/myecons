export default {
  id: "distribution", title: "Distribution",
  render(main, ctx) {
    const S = ctx.geo.states;
    main.innerHTML = `<h2 class="h">Distribution</h2>
      <p class="lede">How the gains from growth are shared: household income, poverty and inequality across states and over time, from DOSM's Household Income Survey.</p>
      <div class="grid" id="g"></div><p class="soon">Coming in the next phase: income groups (B40, M40, T20), income by ethnic group and urban/rural strata, convergence across states and districts.</p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Median household income, selected states", ids: ["hh_income_median_state"], geos: ["W.P. Kuala Lumpur", "Selangor", "Johor", "Kelantan"].filter(s => S.includes(s)), subtitle: "RM a month", zero: false });
    ctx.line(g, { title: "Absolute poverty, selected states", ids: ["poverty_abs_state"], geos: ["Sabah", "Kelantan", "Kedah", "Selangor"].filter(s => S.includes(s)) });
    ctx.bars(g, { title: "Gini coefficient by state", id: "gini_state", geos: S });
    ctx.line(g, { title: "Gini index: Malaysia and peers", ids: ["SI.POV.GINI"], geos: ["MYS", "THA", "IDN", "PHL"], zero: false, note: "World Bank estimates; survey years differ." });
  },
};
