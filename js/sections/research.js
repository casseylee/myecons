export default {
  id: "research", title: "Research",
  render(main) {
    const mods = [
      ["Structural breaks", "Bai–Perron, Chow and Zivot–Andrews tests on every series, with analysts' verdicts on each flag.", "Long-run change"],
      ["Speed of change and turning points", "How fast each indicator is moving and when growth regimes turned.", "Long-run change"],
      ["Growth accounting and diagnostics", "Contributions of capital, labour and productivity; a screen for binding constraints.", "Growth & productivity"],
      ["Potential growth scenarios", "Medium-term growth under demographic, investment and productivity scenarios.", "Growth & productivity"],
      ["Sub-national convergence", "Whether poorer states and districts are catching up, and how fast.", "Distribution"],
      ["Value chains and servicification", "Malaysia's place in Asian production networks; services embodied in manufacturing.", "Linkages"],
      ["Crisis look-back and shock watch", "How past crises unfolded and how exposed the economy is now.", "Shocks & resilience"],
    ];
    main.innerHTML = `<h2 class="h">Research</h2>
      <p class="lede">The analysis behind the observatory. Each module is documented here with its method, data and findings, and feeds one or more sections of the site.</p>
      <div class="findings">${mods.map(([t, d, s]) => `<div class="card finding"><span class="kicker">${s}</span><h3>${t}</h3><p>${d}</p><p class="note">In preparation</p></div>`).join("")}</div>`;
  },
};
