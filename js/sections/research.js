export default {
  id: "research", title: "Research",
  render(main) {
    const mods = [
      ["Structural breaks", "Bai–Perron, Chow and Zivot–Andrews tests on every series, with analysts' verdicts on each flag.", "Long-run change", "#longrun"],
      ["GDP nowcast", "A bridge-equation estimate of the current quarter's GDP growth from monthly industrial production and trade, with real-time accuracy tests.", "Current conditions", "#current", "MyEcons"],
      ["Income groups and growth incidence", "B40, M40 and T20 shares and thresholds, growth by percentile, and median income in every parliament seat.", "Distribution", "#distribution", "MyEcons"],
      ["Breaks in current data", "Monthly and quarterly break tests on DOSM's GDP, trade, prices and labour series, with a check on whether the latest months depart from the current regime.", "Current conditions", "#current", "MyEcons"],
      ["Speed of change and turning points", "How fast each indicator is moving and when growth regimes turned.", "Long-run change", "#longrun"],
      ["Growth accounting and demand contributions", "Contributions of capital, labour and productivity; and of consumption, investment and net exports.", "Growth & productivity", "#growth"],
      ["Potential growth scenarios", "Medium-term growth under demographic, investment and productivity scenarios.", "Growth & productivity", "#growth"],
      ["Growth diagnostics", "A screen for the binding constraints on growth.", "Growth & productivity", "#growth"],
      ["Sub-national convergence", "Whether poorer states and districts are catching up, and how fast: σ and β convergence since 1974, and a between/within-state decomposition across 160 districts.", "Distribution", "#distribution", "MyEcons"],
      ["Trade, technology goods and value chains", "What Malaysia exports, its share of world electronics trade, its place in Asian production networks and its exposure to demand abroad.", "Linkages", "#linkages"],
      ["Semiconductors", "Malaysia's position along the chip value chain, upgrading, trading partners, the electronics industry in the input–output tables, and exposure to Taiwan.", "Semiconductors", "#semis"],
      ["Servicification", "Services embodied in Malaysian manufacturing (ADB MRIO).", "Linkages"],
      ["Crisis look-back and shock watch", "How past crises unfolded, how exposed the economy is now, and how current shocks reach Malaysia.", "Shocks & resilience", "#shocks"],
    ];
    main.innerHTML = `<h2 class="h">Research</h2>
      <p class="lede">The analysis behind the observatory. Each module is documented here with its method, data and findings, and feeds one or more sections of the site.</p>
      <div class="findings">${mods.map(([t, d, s, href, who]) => href
        ? `<a class="card finding" href="${href}"><span class="kicker">${s}</span><h3>${t}</h3><p>${d}</p><p class="note">Live · ${who === "MyEcons" ? "MyEcons analysis of DOSM data" : "computed with SEASC (seasc.org)"}</p></a>`
        : `<div class="card finding"><span class="kicker">${s}</span><h3>${t}</h3><p>${d}</p><p class="note">In preparation</p></div>`).join("")}</div>`;
  },
};
