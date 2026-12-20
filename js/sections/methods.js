export default {
  id: "methods", title: "Methods & sources",
  render(main, ctx) {
    const src = { DOSM: "Department of Statistics Malaysia, via the OpenDOSM / data.gov.my open API", WDI: "World Bank, World Development Indicators (CC BY 4.0)", BNM: "Bank Negara Malaysia, open data catalogue (data.bnm.gov.my); ratios computed by MyEcons", MyEcons: "Computed by MyEcons from the sources above" };
    const by = {};
    ctx.cat.indicators.forEach(s => (by[s.source] = by[s.source] || []).push(s));
    main.innerHTML = `<h2 class="h">Methods & sources</h2>
      <div class="card prose">
        <h3>How the data are built</h3>
        <p>Every series is pulled automatically from its official source by scripts that run on GitHub. DOSM data (monthly, quarterly, state and district) refresh every Monday; World Bank data refresh on the same run. If a source is unavailable, the previous values are kept.</p>
        <p>Growth rates marked <em>y-o-y</em> are computed by the observatory as the percentage change on the same month, quarter or year a year earlier, from the levels DOSM publishes. Policy eras and events are hand-coded.</p>
        <p>District figures come from DOSM's Household Income Survey, which is run every few years; between surveys no district values exist.</p>
        <h3>Sources</h3>
        ${Object.entries(by).map(([k, v]) => `<h4>${src[k] || k}</h4><ul>${v.map(s => `<li>${s.label} <span class="muted">(${s.unit}${s.freq !== "A" ? ", " + { M: "monthly", Q: "quarterly" }[s.freq] : ""}${s.source === "WDI" ? "; " + s.id : s.dataset ? "; dataset " + s.dataset : ""})</span></li>`).join("")}</ul>`).join("")}
      </div>`;
  },
};
