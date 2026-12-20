// Home: headline, stat tiles, automatically computed findings and two anchor charts.
export default {
  id: "home", title: "Home",
  render(main, ctx) {
    const n = ctx.cat.indicators.length, states = ctx.geo.states.length;
    const nd = Object.values(ctx.geo.districts || {}).reduce((a, d) => a + d.length, 0);
    const tile = (v, l) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`;
    const lt = (id) => ctx.latest(id);
    const t = [
      ["gdp_real_q_yoy", "real GDP growth, y-o-y"], ["cpi_infl_m", "headline inflation, y-o-y"],
      ["u_rate_m", "unemployment rate"], ["exports_yoy_m", "exports, y-o-y"]];
    const pulse = t.map(([id, l]) => { const p = lt(id); return tile(p ? ctx.fmt(p.value) + "%" : "–", `${l}${p ? `<br><small>${p.label}</small>` : ""}`); }).join("");

    main.innerHTML = `
      <section class="hero">
        <div>
          <h2>How Malaysia's economy is changing, from the nation to the district</h2>
          <p class="lede">Long-run data on the structure of the Malaysian economy, the sources of its growth, how its gains are shared across states and districts, and how exposed it is to the next shock. Updated automatically from DOSM, Bank Negara Malaysia and international sources.</p>
          <p class="chips">${["longrun", "growth", "distribution", "profiles", "current"].map(s => `<a class="chip" href="#${s}">${{ longrun: "Long-run change", growth: "Growth & productivity", distribution: "Distribution", profiles: "States & districts", current: "Current conditions" }[s]}</a>`).join("")}</p>
        </div>
        <div id="hero-chart"></div>
      </section>
      <h2 class="h">The economy now</h2>
      <div class="tiles">${pulse}</div>
      <div class="tiles small">${tile(n, "indicators")}${tile(states || "16", "states and federal territories")}${tile(nd || "–", "districts with household data")}${tile(ctx.meta ? ctx.meta.last_refresh : "pending", "last data refresh")}</div>
      <h2 class="h">Key findings <small>computed from the latest data</small></h2>
      <div class="findings" id="findings"></div>
      <h2 class="h">Long-run picture</h2>
      <div class="grid" id="anchor"></div>`;

    ctx.line(main.querySelector("#hero-chart"), { title: "Real GDP growth since 1961", ids: ["NY.GDP.MKTP.KD.ZG"], bands: true, events: true, subtitle: "% a year; shading marks policy eras, lines mark major events" });

    // Findings: each is a sentence computed from the data, shown only when the data exist.
    const F = [];
    const mf = ctx.get("NV.IND.MANF.ZS");
    if (mf.length > 10) {
      const pk = mf.reduce((a, b) => b.value > a.value ? b : a), last = mf[mf.length - 1];
      F.push(["Structural change", `Manufacturing peaked at ${ctx.fmt(pk.value)}% of GDP in ${pk.label}`, `It was ${ctx.fmt(last.value)}% in ${last.label}. Services were ${ctx.fmt(ctx.latest("NV.SRV.TOTL.ZS")?.value)}% of GDP.`, "longrun"]);
    }
    const ag = ctx.get("SL.AGR.EMPL.ZS");
    if (ag.length > 5) F.push(["Jobs", `Farm employment ${ag[ag.length - 1].value < ag[0].value ? "fell" : "rose"} from ${ctx.fmt(ag[0].value)}% to ${ctx.fmt(ag[ag.length - 1].value)}% of jobs`, `Between ${ag[0].label} and ${ag[ag.length - 1].label} (ILO modelled estimates).`, "longrun"]);
    const inc = ctx.geo.states.map(s => ({ s, p: ctx.latest("hh_income_median_state", s) })).filter(d => d.p);
    if (inc.length > 3) {
      inc.sort((a, b) => b.p.value - a.p.value);
      const hi = inc[0], lo = inc[inc.length - 1];
      F.push(["Regional gaps", `Median household income in ${hi.s} is ${ctx.fmt(hi.p.value / lo.p.value)} times that in ${lo.s}`, `RM${ctx.fmt(hi.p.value)} against RM${ctx.fmt(lo.p.value)} a month (${hi.p.label}).`, "distribution"]);
    }
    const g = ctx.get("NY.GDP.MKTP.KD.ZG");
    if (g.length > 20) {
      const avg = (a, b) => { const v = g.filter(p => p.x >= a && p.x <= b).map(p => p.value); return v.reduce((s, x) => s + x, 0) / v.length; };
      const a1 = avg(1971, 1996), a2 = avg(2000, 2019);
      F.push(["Growth", `Average growth ${a2 < a1 ? "slowed" : "rose"} from ${ctx.fmt(avg(1971, 1996))}% (1971–96) to ${ctx.fmt(avg(2000, 2019))}% (2000–19)`, "Real GDP growth, annual averages excluding the 1997–99 crisis years and the pandemic.", "growth"]);
    }
    main.querySelector("#findings").innerHTML = F.length
      ? F.map(([k, h, b, s]) => `<a class="card finding" href="#${s}"><span class="kicker">${k}</span><h3>${h}</h3><p>${b}</p></a>`).join("")
      : `<p class="empty">Findings appear once the first data refresh has run.</p>`;

    const a = main.querySelector("#anchor");
    ctx.line(a, { title: "What the economy produces", ids: ["NV.AGR.TOTL.ZS", "NV.IND.MANF.ZS", "NV.SRV.TOTL.ZS"], names: ["Agriculture", "Manufacturing", "Services"], bands: true });
    ctx.line(a, { title: "GDP per capita: Malaysia and peers", ids: ["NY.GDP.PCAP.KD"], geos: ["MYS", "THA", "IDN", "KOR"], from: 1960 });
  },
};
