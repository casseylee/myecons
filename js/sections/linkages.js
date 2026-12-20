export default {
  id: "linkages", title: "Linkages",
  render(main, ctx) {
    main.innerHTML = `<h2 class="h">Linkages</h2>
      <p class="lede">Malaysia's ties to the world economy: trade, technology content of exports, and foreign direct investment.</p>
      <div class="grid" id="g"></div><p class="soon">Coming in the next phase: trade by product and partner, global value chain participation and services embodied in manufacturing (ADB MRIO), FDI by source.</p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Trade openness", ids: ["NE.TRD.GNFS.ZS"], geos: ["MYS", "THA", "VNM", "IDN"] });
    ctx.line(g, { title: "High-technology exports", ids: ["TX.VAL.TECH.MF.ZS"], geos: ["MYS", "THA", "PHL", "VNM"] });
    ctx.line(g, { title: "FDI net inflows", ids: ["BX.KLT.DINV.WD.GD.ZS"], bands: true, events: true });
    ctx.line(g, { title: "Monthly exports and imports", ids: ["exports_m", "imports_m"], names: ["Exports", "Imports"], from: 2010, events: true });
  },
};
