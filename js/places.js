// Shared pieces for the district and constituency pages: a sortable table of places, a ranking
// chart with an indicator picker, and a line chart comparing one place with its state.

const num = td => { const v = td.dataset.v; return v === undefined ? NaN : parseFloat(v); };

// cols: [{id, label}], or {label, unit, get: key => ({value, label})} for data kept outside the catalogue; places: [{key, name, href, extra: [text, ...]}]; extraCols: headings for extra
export function placeTable(ctx, parent, { title, places, cols, extraCols = [], first = "District", note = "", search = "", file = "places" }) {
  const box = document.createElement("div");
  box.className = "card";
  const latest = places.map(p => cols.map(c => c.get ? c.get(p.key) : ctx.latest(c.id, p.key)));
  const years = cols.map((_, j) => latest.map(r => r[j]?.label).filter(Boolean).sort().pop() || "");
  const cell = (p, c, j) => p ? `<td data-v="${p.value}">${ctx.fmt(p.value, c.unit ?? ctx.ind[c.id].unit)}${p.label !== years[j] ? ` <small>(${p.label})</small>` : ""}</td>` : `<td data-v="">–</td>`;
  box.innerHTML = `<h3>${title}</h3>
    ${search ? `<input class="search" placeholder="${search}" aria-label="${search}">` : ""}
    <div class="tablewrap places"><table class="sortable"><thead><tr><th>${first}</th>${extraCols.map(h => `<th>${h}</th>`).join("")}${
      cols.map((c, j) => `<th>${c.label}<br><small>${years[j]}</small></th>`).join("")}</tr></thead><tbody>${
      places.map((p, i) => `<tr><td>${p.href ? `<a href="${p.href}">${p.name}</a>` : p.name}</td>${(p.extra || []).map(e => `<td>${e}</td>`).join("")}${latest[i].map((v, j) => cell(v, cols[j], j)).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="cardfoot"><p class="note">Click a column heading to sort. ${note} ${ctx.sourceNote(cols.map(c => c.id))}</p><div class="btns"><button type="button" class="btn-csv">CSV</button></div></div>`;
  parent.appendChild(box);
  const body = box.querySelector("tbody");
  box.querySelectorAll("th").forEach((th, i) => th.onclick = () => {
    const text = i <= extraCols.length && i < 1 + extraCols.length;
    const dir = th.dataset.dir === (text ? "asc" : "desc") ? (text ? "desc" : "asc") : (text ? "asc" : "desc");
    th.dataset.dir = dir;
    const s = dir === "asc" ? 1 : -1;
    [...body.rows].sort((a, b) => {
      if (text) return s * a.cells[i].textContent.localeCompare(b.cells[i].textContent);
      const x = num(a.cells[i]), y = num(b.cells[i]);
      if (isNaN(x) || isNaN(y)) return isNaN(x) - isNaN(y); // blanks last either way
      return s * (x - y);
    }).forEach(r => body.appendChild(r));
  });
  const q = box.querySelector("input.search");
  if (q) q.oninput = () => { const v = q.value.trim().toLowerCase(); [...body.rows].forEach(r => r.hidden = !(r.cells[0].textContent + " " + (extraCols.length ? r.cells[1].textContent : "")).toLowerCase().includes(v)); };
  box.querySelector(".btn-csv").onclick = () => {
    const head = [first, ...extraCols, ...cols.map((c, j) => `${c.label} ${years[j]}`)];
    const rows = places.map((p, i) => [p.name, ...(p.extra || []), ...latest[i].map((v, j) => v && v.label === years[j] ? v.value : "")]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([[head, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" }));
    a.download = file + ".csv"; a.click();
  };
  return box;
}

// Ranking of places on one indicator chosen from a list. choices: [{id, label, note}]
// Places come from placesOf(state) as [{key, name}]; with no state picked only the top and bottom 12 are drawn.
export function ranking(ctx, parent, { title, choices, placesOf, states = null, highlight = null, noun = "districts" }) {
  const wrap = document.createElement("div");
  const N = 12;
  wrap.innerHTML = `<div class="controls"><label>Show <select class="pick">${choices.map((c, i) => `<option value="${i}">${c.label}</option>`).join("")}</select></label>${
    states ? `<label>in <select class="in-state"><option value="">all states</option>${states.map(s => `<option>${s}</option>`).join("")}</select></label>` : ""}</div><div class="grid"></div>`;
  parent.appendChild(wrap);
  const pick = wrap.querySelector(".pick"), st = wrap.querySelector(".in-state"), g = wrap.querySelector(".grid");
  const draw = () => {
    g.innerHTML = "";
    const c = choices[+pick.value], unit = ctx.ind[c.id].unit, state = st ? st.value : "";
    const all = placesOf(state).map(p => ({ p, v: ctx.latest(c.id, p.key) })).filter(d => d.v);
    const yr = all.map(d => d.v.label).sort().pop() || "";
    // Compare places in the same year only.
    const items = all.filter(d => d.v.label === yr).sort((a, b) => b.v.value - a.v.value)
      .map((d, i) => ({ name: d.p.name, value: d.v.value, highlight: highlight === d.p.key, extra: `<div class="tu">${yr}, rank ${i + 1} of ${all.filter(x => x.v.label === yr).length}</div>` }));
    const note = [c.note, ctx.sourceNote([c.id])].filter(Boolean).join(" ");
    const one = (t, list) => ctx.barChart(ctx.card(g, { title: t, subtitle: `${unit}, ${yr}`, note }), list, { unit, file: t.replace(/\W+/g, "_") });
    if (state || title || items.length <= 2 * N + 6) one(`${c.label}${state ? ", " + state : title ? ", " + title : ""}`, items);
    else { one(`${c.label}: ${N} highest of ${items.length} ${noun}`, items.slice(0, N)); one(`${c.label}: ${N} lowest`, items.slice(-N).reverse()); }
  };
  pick.onchange = draw; if (st) st.onchange = draw;
  draw();
  return wrap;
}

// One line per item [{name, id, geo}], limited to the years the first item covers.
export function compare(ctx, parent, { title, subtitle, items, note = "", zero }) {
  const pts = items.map(it => ctx.get(it.id, it.geo));
  if (!pts[0].length) return null;
  const x0 = pts[0][0].x, unit = ctx.ind[items[0].id].unit;
  const c = ctx.card(parent, { title, subtitle: subtitle ?? unit, note: [note, ctx.sourceNote(items.map(i => i.id))].filter(Boolean).join(" ") });
  ctx.lineChart(c, items.map((it, i) => ({ name: it.name, points: pts[i].filter(p => p.x >= x0) })), { unit, zero, file: title.replace(/\W+/g, "_") });
  return c;
}

export const tile = (value, label) => `<div class="tile"><b>${value}</b><span>${label}</span></div>`;
