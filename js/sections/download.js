export default {
  id: "data", title: "Data & download",
  async render(main, ctx) {
    main.innerHTML = `<h2 class="h">Data & download</h2><p class="empty">Loading…</p>`;
    const at = location.hash;
    await Promise.all([ctx.local("district"), ctx.local("parlimen")]);
    if (location.hash !== at) return; // the reader moved to another tab meanwhile
    const rows = ctx.cat.indicators.map(s => {
      const keys = [...ctx.byKey.keys()].filter(k => k.startsWith(s.id + "|"));
      const pts = keys.flatMap(k => ctx.byKey.get(k));
      const lab = pts.map(p => p.label).sort();
      return { s, n: pts.length, geos: keys.length, span: lab.length ? `${lab[0]} – ${lab[lab.length - 1]}` : "–" };
    });
    main.innerHTML = `<h2 class="h">Data & download</h2>
      <p class="lede">Every series on the site, in long format: <code>geo, indicator, freq, period, value</code>. National and state series are in one file; most district series and all constituency series have their own.</p>
      <p><a class="btn" href="data/series.csv" download>National and state data (CSV)</a> <a class="btn" href="data/local_district_series.csv" download>District data (CSV)</a> <a class="btn" href="data/local_parlimen_series.csv" download>Constituency data (CSV)</a> <a class="btn" href="data/elections/federal_seats.csv" download>Federal election results by seat (CSV)</a> <a class="btn ghost" href="data/indicators.json" download>Indicator catalogue (JSON)</a></p>
      <input id="q" class="search" placeholder="Filter indicators…" aria-label="Filter indicators">
      <div class="card scroll"><table id="t"><thead><tr><th>Indicator</th><th>Unit</th><th>Frequency</th><th>Coverage</th><th>Geographies</th><th>Values</th><th>Source</th><th></th></tr></thead><tbody>${
        rows.map(r => `<tr data-q="${(r.s.label + " " + r.s.id + " " + r.s.section).toLowerCase()}"><td>${r.s.label}</td><td>${r.s.unit}</td><td>${{ A: "Annual", Q: "Quarterly", M: "Monthly" }[r.s.freq]}</td><td>${r.span}</td><td>${r.geos}</td><td>${r.n}</td><td>${r.s.source}</td><td>${r.n ? `<button data-id="${r.s.id}">CSV</button>` : ""}</td></tr>`).join("")}</tbody></table></div>`;
    main.querySelector("#q").oninput = e => { const q = e.target.value.toLowerCase(); main.querySelectorAll("#t tbody tr").forEach(tr => tr.hidden = !tr.dataset.q.includes(q)); };
    main.querySelectorAll("button[data-id]").forEach(b => b.onclick = () => {
      const id = b.dataset.id, f = ctx.ind[id].freq;
      const lines = ["geo,indicator,freq,period,value"];
      for (const [k, pts] of ctx.byKey) if (k.startsWith(id + "|")) pts.forEach(p => lines.push(`"${k.split("|").slice(1).join("|")}",${id},${f},${p.label},${p.value}`));
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })); a.download = id + ".csv"; a.click();
    });
  },
};
