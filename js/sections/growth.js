export default {
  id: "growth", title: "Growth & productivity",
  render(main, ctx) {
    main.innerHTML = `<h2 class="h">Growth & productivity</h2>
      <p class="lede">Where Malaysia's growth has come from, how it compares with its neighbours, and the demographic and investment foundations under it.</p>
      <div class="grid" id="g"></div><p class="soon">Coming in the next phase: growth accounting (capital, labour, TFP) from the Penn World Table, demand-side contributions, potential-growth scenarios and a binding-constraints screen.</p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Real GDP growth", ids: ["NY.GDP.MKTP.KD.ZG"], bands: true, events: true, wide: true });
    ctx.line(g, { title: "GDP per capita", ids: ["NY.GDP.PCAP.KD"], geos: ["MYS", "THA", "CHN", "KOR"] });
    ctx.line(g, { title: "Investment and saving", ids: ["NE.GDI.TOTL.ZS", "NY.GNS.ICTR.ZS"], names: ["Investment", "National saving"], bands: true, events: true });
    ctx.line(g, { title: "Population aged 65 and over", ids: ["SP.POP.65UP.TO.ZS"], geos: ["MYS", "THA", "SGP", "KOR"] });
    ctx.line(g, { title: "Female labour force participation", ids: ["SL.TLF.CACT.FE.ZS"], geos: ["MYS", "THA", "IDN", "PHL"] });
  },
};
