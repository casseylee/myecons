export default {
  id: "longrun", title: "Long-run change",
  render(main, ctx) {
    main.innerHTML = `<h2 class="h">Long-run change</h2>
      <p class="lede">How the structure of the Malaysian economy has shifted since the 1960s: from tin, rubber and farming to manufacturing and services. Shading marks the policy eras; vertical lines mark major events (hover for details).</p>
      <div class="grid" id="g"></div><p class="soon">Coming in the next phase: structural-break tests on every series, speed of change and turning points, and colonial-era series to 1957.</p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Output by sector", ids: ["NV.AGR.TOTL.ZS", "NV.IND.TOTL.ZS", "NV.IND.MANF.ZS", "NV.SRV.TOTL.ZS"], names: ["Agriculture", "Industry", "Manufacturing", "Services"], bands: true, events: true, wide: true, note: "Industry includes mining, manufacturing, utilities and construction; manufacturing is shown separately." });
    ctx.line(g, { title: "Jobs by sector", ids: ["SL.AGR.EMPL.ZS", "SL.IND.EMPL.ZS", "SL.SRV.EMPL.ZS"], names: ["Agriculture", "Industry", "Services"], bands: true });
    ctx.line(g, { title: "Manufacturing share of GDP: Malaysia and peers", ids: ["NV.IND.MANF.ZS"], geos: ["MYS", "THA", "IDN", "PHL"] });
    ctx.line(g, { title: "Urbanisation", ids: ["SP.URB.TOTL.IN.ZS"], bands: true });
    ctx.line(g, { title: "Natural resource rents", ids: ["NY.GDP.TOTL.RT.ZS"], bands: true, events: true, note: "Oil, gas, mineral and forest rents." });
  },
};
