export default {
  id: "distribution", title: "Distribution",
  async render(main, ctx) {
    const S = ctx.geo.states;
    main.innerHTML = `<h2 class="h">Distribution</h2>
      <p class="lede">How the gains from growth are shared: household income, poverty and inequality across states and over time, from DOSM's Household Income Survey — and whether poorer states and districts are catching up.</p>
      <div class="grid" id="g"></div>
      <h2 class="h">Are poorer states catching up? <small>MyEcons analysis</small></h2>
      <div class="findings" id="kf"></div><div class="grid" id="cv"></div>
      <h2 class="h">Districts <small>where inequality lies</small></h2><div class="grid" id="ds"></div>
      <p class="soon">Coming next: income groups (B40, M40, T20), income by ethnic group and urban/rural strata.</p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Median household income, selected states", ids: ["hh_income_median_state"], geos: ["W.P. Kuala Lumpur", "Selangor", "Johor", "Kelantan"].filter(s => S.includes(s)), subtitle: "RM a month", zero: false });
    ctx.line(g, { title: "Absolute poverty, selected states", ids: ["poverty_abs_state"], geos: ["Sabah", "Kelantan", "Kedah", "Selangor"].filter(s => S.includes(s)) });
    ctx.bars(g, { title: "Gini coefficient by state", id: "gini_state", geos: S });
    ctx.line(g, { title: "Gini index: Malaysia and peers", ids: ["SI.POV.GINI"], geos: ["MYS", "THA", "IDN", "PHL"], zero: false, note: "World Bank estimates; survey years differ." });

    const a = await ctx.analysis("states.json");
    const cv = main.querySelector("#cv"), kf = main.querySelector("#kf");
    if (!a) { cv.innerHTML = `<p class="empty">The convergence analysis appears after the next data refresh.</p>`; return; }
    const b0 = a.beta[0], last = a.beta[a.beta.length - 1];
    const sig = a.sigma.filter(x => x.set === "core"), s0 = sig[0], s1 = sig[sig.length - 1];
    const d = a.districts, dy = Object.keys(d).sort(), dl = d[dy[dy.length - 1]];
    kf.innerHTML = [
      ["Long run", `Poorer states have grown faster since ${b0.from}, but slowly`, `Each 10% lower initial income meant about ${Math.abs(b0.beta / 10).toFixed(2)} pt a year faster growth (β = ${b0.beta}, t = ${b0.t}, ${b0.n} states). At that pace income gaps halve in about ${Math.round(b0.half_life)} years.`],
      ["Recent", last.half_life ? `Convergence continued after ${last.from}` : `Convergence has stalled since ${last.from}`, `From ${last.from} to ${last.to}, β = ${last.beta} (t = ${last.t}): no significant catch-up by poorer states.`],
      ["Spread", `The richest state now earns ${s1.max_min.toFixed(1)} times the poorest`, `Among the 13 states (excluding the federal territories): ${s1.richest} against ${s1.poorest} in ${s1.year}, compared with ${s0.max_min.toFixed(1)} times in ${s0.year} (${s0.richest} against ${s0.poorest}).`],
      ["Districts", `${dl.between_share.toFixed(0)}% of district income inequality is between states`, `Theil decomposition of median household income across ${dl.n} districts in ${dy[dy.length - 1]}: gaps between states matter more than gaps within them.`],
    ].map(([k, h, p]) => `<div class="card finding"><span class="kicker">${k}</span><h3>${h}</h3><p>${p}</p></div>`).join("");

    ctx.line(cv, { title: "σ-convergence: dispersion of income across states", ids: ["conv_inc_sdlog_core", "conv_inc_sdlog_all"], names: ["13 states", "States and federal territories"], subtitle: "standard deviation of log median household income; falling = converging", bands: true, events: true, zero: false, note: "1974: Peninsular states only (Sabah and Sarawak enter the survey later)." });
    const pts = b0.points.map(p => ({ label: p.state, x: p.y0, y: p.growth }));
    const lx = pts.map(p => Math.log(p.x)), ly = pts.map(p => p.y), mx = lx.reduce((s, v) => s + v, 0) / lx.length, my = ly.reduce((s, v) => s + v, 0) / ly.length;
    const c1 = ctx.card(cv, { title: `β-convergence, ${b0.from}–${b0.to}`, subtitle: `average annual growth of median household income (%) against income in ${b0.from} (RM a month, log scale)`, note: `Slope β = ${b0.beta} (s.e. ${b0.se}), R² = ${b0.r2}; convergence speed ${b0.speed}% a year. Nominal incomes; a common deflator would not change the slope.` });
    ctx.scatter(c1, pts, { logx: true, fit: { a: my - b0.beta * mx, b: b0.beta }, xname: `Income ${b0.from} (RM)`, yname: "Growth, % a year", xlabel: `median household income in ${b0.from}, RM a month (log scale)`, file: "beta_convergence" });
    const c2 = ctx.card(cv, { title: "Convergence tests by period", subtitle: "OLS of average annual growth on log initial income, across states" });
    c2.querySelector(".plot").innerHTML = `<table><thead><tr><th>Period</th><th>States</th><th>β</th><th>t</th><th>R²</th><th>Half-life (years)</th></tr></thead><tbody>${
      a.beta.map(t => `<tr><td>${t.from}–${t.to}</td><td>${t.n}</td><td>${t.beta}</td><td>${t.t}</td><td>${t.r2}</td><td>${t.half_life ?? "no convergence"}</td></tr>`).join("")}${
      a.gdppc_beta ? `<tr><td>${a.gdppc_beta.from}–${a.gdppc_beta.to} (GDP per head)</td><td>${a.gdppc_beta.n}</td><td>${a.gdppc_beta.beta}</td><td>${a.gdppc_beta.t}</td><td>${a.gdppc_beta.r2}</td><td>${a.gdppc_beta.half_life ?? "no convergence"}</td></tr>` : ""}</tbody></table>`;
    c2.querySelector(".note").textContent = "|t| above about 2 means the relationship is statistically significant. Computed by MyEcons from DOSM data.";
    c2.querySelector(".btns").hidden = true;
    ctx.line(cv, { title: "Richest to poorest state", ids: ["conv_inc_maxmin_core", "conv_inc_maxmin_all"], names: ["13 states", "Including federal territories"], subtitle: "ratio of median household incomes", zero: false, events: true });
    ctx.line(cv, { title: "Poverty gap between states", ids: ["conv_pov_range"], subtitle: "highest minus lowest state absolute poverty rate, percentage points", bands: true, events: true });
    ctx.bars(cv, { title: "Real GDP per head by state", id: "gdppc_state_real", geos: S, note: "State real GDP divided by state population." });

    const ds = main.querySelector("#ds");
    ctx.bars(ds, { title: "How unequal are districts within each state?", id: "conv_dist_cv_state", geos: S, subtitle: `coefficient of variation of district median household incomes, ${dy[dy.length - 1]}`, note: "Higher = bigger gaps between the state's districts. States with one district are omitted." });
    const rows = Object.entries(dl.by_state).filter(([, v]) => v.n > 1).sort((x, y) => (y[1].max_min || 0) - (x[1].max_min || 0));
    const c3 = ctx.card(ds, { title: `Richest and poorest district in each state, ${dy[dy.length - 1]}`, subtitle: "median household income" });
    c3.querySelector(".plot").innerHTML = `<div class="tablewrap" style="max-height:360px"><table><thead><tr><th>State</th><th>Districts</th><th>Richest</th><th>Poorest</th><th>Ratio</th></tr></thead><tbody>${
      rows.map(([s, v]) => `<tr><td><a href="#profiles/${encodeURIComponent(s)}">${s}</a></td><td>${v.n}</td><td>${v.richest}</td><td>${v.poorest}</td><td>${v.max_min}</td></tr>`).join("")}</tbody></table></div>`;
    c3.querySelector(".note").textContent = "Computed by MyEcons from DOSM Household Income Survey district data.";
    c3.querySelector(".btns").hidden = true;
    const c4 = ctx.card(ds, { title: "Inequality across districts: between and within states", subtitle: "Theil index of district median household incomes, split into between-state and within-state parts" });
    ctx.stackedBars(c4, dy, [{ name: "Between states", values: dy.map(y => d[y].between) }, { name: "Within states", values: dy.map(y => d[y].within) }], { unit: "Theil index", file: "district_theil" });
    c4.querySelector(".note").textContent = "Districts are unweighted because household counts by district are not published with the survey. Computed by MyEcons.";
  },
};
