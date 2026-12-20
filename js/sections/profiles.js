// State & district profiles. #profiles shows the state chooser and comparisons;
// #profiles/<State> shows one state with its districts.
export default {
  id: "profiles", title: "States & districts",
  render(main, ctx, [state]) {
    const states = ctx.geo.states;
    if (!states.length) {
      main.innerHTML = `<h2 class="h">States & districts</h2><p class="empty">State and district profiles appear after the first data refresh.</p>`;
      return;
    }
    const chips = states.map(s => `<a class="chip ${s === state ? "on" : ""}" href="#profiles/${encodeURIComponent(s)}">${s}</a>`).join("");
    if (!state || !states.includes(state)) {
      main.innerHTML = `<h2 class="h">States & districts</h2>
        <p class="lede">Pick a state or federal territory to see its output, household income, poverty and inequality, down to district level.</p>
        <p class="chips">${chips}</p><div class="grid" id="g"></div>`;
      const g = main.querySelector("#g");
      ctx.bars(g, { title: "Median household income by state", id: "hh_income_median_state", geos: states });
      ctx.bars(g, { title: "Absolute poverty by state", id: "poverty_abs_state", geos: states });
      ctx.bars(g, { title: "Real GDP growth by state", id: "gdp_state_real_yoy", geos: states, subtitle: "% on the previous year, latest year" });
      ctx.bars(g, { title: "Income inequality by state", id: "gini_state", geos: states });
      ctx.bars(g, { title: "Unemployment by state", id: "lfs_u_state_q", geos: states, subtitle: "% of labour force, latest quarter" });
      ctx.line(g, { title: "Unemployment rates: are states moving together?", ids: ["lfs_u_range_q", "lfs_u_dispersion_q"], names: ["Highest minus lowest state", "Standard deviation across states"], subtitle: "percentage points", note: "Computed by MyEcons from DOSM quarterly Labour Force Survey." });
      ctx.bars(g, { title: "Where bank lending goes", id: "bnm_loans_state_share_m", geos: states, note: "Loans outstanding by location of the borrower." });
      return;
    }
    const dists = (ctx.geo.districts[state] || []).map(d => state + "|" + d);
    main.innerHTML = `<p class="crumb"><a href="#profiles">States & districts</a> › ${state}</p>
      <h2 class="h">${state}</h2><p class="chips">${chips}</p>
      <div class="tiles" id="t"></div><div class="grid" id="g"></div>
      <h2 class="h">Districts of ${state}</h2><div class="grid" id="d"></div><div id="dt"></div>`;
    const tile = (id, l, pre = "", suf = "") => { const p = ctx.latest(id, state); return `<div class="tile"><b>${p ? pre + ctx.fmt(p.value, ctx.ind[id].unit) + suf : "–"}</b><span>${l}${p ? `<br><small>${p.label}</small>` : ""}</span></div>`; };
    main.querySelector("#t").innerHTML = tile("gdp_state_real_yoy", "real GDP growth", "", "%") + tile("gdppc_state_real", "real GDP per head", "RM") + tile("hh_income_median_state", "median household income a month", "RM") + tile("poverty_abs_state", "households in absolute poverty", "", "%") + tile("gini_state", "Gini coefficient") + tile("bnm_loans_state_share_m", "share of Malaysia's bank loans", "", "%") + tile("lfs_u_state_q", "unemployment rate", "", "%") + tile("inc_b40_max_state", "B40 threshold a month", "RM");
    const g = main.querySelector("#g");
    ctx.line(g, { title: `Real GDP, ${state}`, ids: ["gdp_state_real"], geos: [state] });
    ctx.line(g, { title: `What ${state} produces`, ids: ["share_state_agr", "share_state_min", "share_state_mfg", "share_state_con", "share_state_srv"], geos: [state], names: ["Agriculture", "Mining", "Manufacturing", "Construction", "Services"], subtitle: "% of state real GDP", note: "Computed by MyEcons from DOSM state GDP." });
    ctx.line(g, { title: `Real GDP per head, ${state}`, ids: ["gdppc_state_real"], geos: [state], subtitle: "RM, 2015 prices", zero: false });
    ctx.line(g, { title: `Labour market, ${state}`, ids: ["lfs_u_state_q"], geos: [state], subtitle: "unemployment rate, %, quarterly" });
    ctx.line(g, { title: `Jobs, ${state}`, ids: ["lfs_emp_state_q"], geos: [state], subtitle: "employed persons, thousand", zero: false });
    ctx.line(g, { title: `Household income, ${state}`, ids: ["hh_income_mean_state", "hh_income_median_state"], geos: [state], names: ["Mean", "Median"], subtitle: "RM a month" });
    if (dists.length) {
      const d = main.querySelector("#d");
      ctx.bars(d, { title: "Median household income by district", id: "hh_income_median_district", geos: dists });
      ctx.bars(d, { title: "Absolute poverty by district", id: "poverty_abs_district", geos: dists });
      const cols = [["hh_income_median_district", "Median income (RM)"], ["hh_income_mean_district", "Mean income (RM)"], ["poverty_abs_district", "Absolute poverty (%)"], ["gini_district", "Gini"]];
      const rows = dists.map(k => [ctx.name(k), ...cols.map(([id]) => ctx.latest(id, k))]);
      const yr = rows.flatMap(r => r.slice(1)).filter(Boolean).map(p => p.label).sort().pop() || "";
      main.querySelector("#dt").innerHTML = `<div class="card"><h3>District table <small>latest survey, ${yr}</small></h3><div class="scroll"><table class="sortable"><thead><tr><th>District</th>${cols.map(c => `<th>${c[1]}</th>`).join("")}</tr></thead><tbody>${
        rows.map(r => `<tr><td>${r[0]}</td>${r.slice(1).map((p, j) => `<td data-v="${p ? p.value : ""}">${p ? ctx.fmt(p.value, ctx.ind[cols[j][0]].unit) : "–"}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="note">Click a column heading to sort. ${ctx.sourceNote(["hh_income_median_district"])}, Household Income Survey.</p></div>`;
      main.querySelectorAll("table.sortable th").forEach((th, i) => th.onclick = () => {
        const tb = th.closest("table").tBodies[0], asc = th.dataset.dir !== "asc"; th.dataset.dir = asc ? "asc" : "desc";
        [...tb.rows].sort((a, b) => {
          const x = a.cells[i].dataset.v ?? a.cells[i].textContent, y = b.cells[i].dataset.v ?? b.cells[i].textContent;
          const nx = parseFloat(x), ny = parseFloat(y);
          const c = isNaN(nx) || isNaN(ny) ? String(x).localeCompare(y) : nx - ny; return asc ? c : -c;
        }).forEach(r => tb.appendChild(r));
      });
    }
  },
};
