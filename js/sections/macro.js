export default {
  id: "macro", title: "Macro & policy",
  render(main, ctx) {
    main.innerHTML = `<h2 class="h">Macro & policy</h2>
      <p class="lede">Prices, the ringgit, the external balance, credit and the public finances, with the policy decisions that shaped them.</p>
      <div class="grid" id="g"></div><h2 class="h">Policy timeline</h2><div id="tl"></div>
      <p class="soon">Coming in the next phase: Bank Negara Malaysia series (OPR, money and credit, reserves), federal budget and debt from MOF, a tracker of industrial and competition policy.</p>`;
    const g = main.querySelector("#g");
    ctx.line(g, { title: "Inflation", ids: ["FP.CPI.TOTL.ZG"], bands: true, events: true });
    ctx.line(g, { title: "Ringgit per US dollar", ids: ["PA.NUS.FCRF"], events: true, zero: false });
    ctx.line(g, { title: "Current account balance", ids: ["BN.CAB.XOKA.GD.ZS"], events: true });
    ctx.line(g, { title: "Reserves", ids: ["FI.RES.TOTL.MO"], events: true });
    ctx.line(g, { title: "Credit to the private sector", ids: ["FS.AST.PRVT.GD.ZS"], events: true });
    ctx.line(g, { title: "Government revenue and expense", ids: ["GC.REV.XGRT.GD.ZS", "GC.XPN.TOTL.GD.ZS"], names: ["Revenue", "Expense"] });
    const ev = (ctx.events.events || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    main.querySelector("#tl").innerHTML = `<ol class="timeline">${ev.map(e => `<li class="${e.type}"><time>${e.date.slice(0, 7)}</time><span>${e.title}</span></li>`).join("")}</ol>`;
  },
};
