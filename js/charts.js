// Small SVG chart library for MyEcons: line charts (with policy-era bands and event
// markers) and horizontal bar charts, both with hover tooltips, a table view and CSV
// download. No dependencies.

const NS = "http://www.w3.org/2000/svg";
export const SERIES = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)", "var(--s6)", "var(--s7)", "var(--s8)"];

function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

export function fmt(v, unit = "") {
  if (v == null || !isFinite(v)) return "–";
  const a = Math.abs(v);
  let s;
  if (a >= 1e9) s = (v / 1e9).toFixed(1) + " bn";
  else if (a >= 1e6) s = (v / 1e6).toFixed(1) + " m";
  else if (a >= 1000) s = Math.round(v).toLocaleString("en-GB");
  else if (a >= 100) s = v.toFixed(0);
  else if (a >= 10) s = v.toFixed(1);
  else s = v.toFixed(unit.startsWith("index, 0 to 1") ? 3 : a < 1 && a > 0 ? 2 : 1);
  return s;
}

function niceTicks(lo, hi, n = 5) {
  if (lo === hi) { lo -= 1; hi += 1; }
  const span = hi - lo, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
  const out = [];
  for (let t = Math.floor(lo / step + 1e-9) * step; t <= Math.ceil(hi / step - 1e-9) * step + 1e-9; t += step) out.push(+t.toFixed(10));
  out.step = step;
  return out;
}

function tickFmt(t, step) {
  if (Math.abs(t) >= 1e4) return fmt(t);
  const frac = String(+step.toPrecision(6)).split(".")[1] || "";
  const dec = Math.min(3, frac.length);
  return t.toFixed(dec);
}

function tooltip() {
  let t = document.querySelector(".tip");
  if (!t) { t = document.createElement("div"); t.className = "tip"; document.body.appendChild(t); }
  return t;
}
function showTip(html, evt) {
  const t = tooltip();
  t.innerHTML = html; t.style.display = "block";
  const pad = 14, w = t.offsetWidth, h = t.offsetHeight;
  let x = evt.clientX + pad, y = evt.clientY + pad;
  if (x + w > innerWidth - 8) x = evt.clientX - w - pad;
  if (y + h > innerHeight - 8) y = evt.clientY - h - pad;
  t.style.left = x + "px"; t.style.top = y + "px";
}
function hideTip() { tooltip().style.display = "none"; }

// A card: title, subtitle, chart area, notes, and Table / CSV buttons.
export function card(parent, { title, subtitle = "", note = "", wide = false, id = "" }) {
  const c = document.createElement("figure");
  c.className = "card chart-card" + (wide ? " wide" : "");
  if (id) c.id = id;
  c.innerHTML = `<figcaption><h3>${title}</h3>${subtitle ? `<p class="sub">${subtitle}</p>` : ""}</figcaption>
    <div class="plot"></div><div class="tablewrap" hidden></div>
    <div class="cardfoot"><p class="note">${note}</p><div class="btns">
    <button class="btn-table" type="button">Table</button><button class="btn-csv" type="button">CSV</button></div></div>`;
  parent.appendChild(c);
  return c;
}

function attachTableAndCsv(c, rows, header, filename) {
  const wrap = c.querySelector(".tablewrap"), plot = c.querySelector(".plot");
  c.querySelector(".btn-table").onclick = (e) => {
    const on = wrap.hidden;
    wrap.hidden = !on; plot.hidden = on;
    e.target.textContent = on ? "Chart" : "Table";
    if (on && !wrap.innerHTML) {
      wrap.innerHTML = `<table><thead><tr>${header.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${
        rows.map(r => `<tr>${r.map(v => `<td>${typeof v === "number" ? fmt(v) : v}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }
  };
  c.querySelector(".btn-csv").onclick = () => {
    const csv = [header, ...rows].map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = filename + ".csv"; a.click();
  };
}

export function empty(c, msg = "Data will appear after the first data refresh.") {
  c.querySelector(".plot").innerHTML = `<p class="empty">${msg}</p>`;
  c.querySelector(".btns").hidden = true;
}

// series: [{name, points:[{x, label, value}]}]; opts: unit, bands, events, zero, height
export function lineChart(c, series, opts = {}) {
  series = series.filter(s => s.points && s.points.length);
  if (!series.length) return empty(c);
  const plot = c.querySelector(".plot");
  const draw = () => {
    plot.innerHTML = "";
    const W = Math.max(plot.clientWidth || 600, 280), H = opts.height || 260;
    const direct = series.length > 1 && series.length <= 4;
    const m = { l: 46, r: direct ? Math.min(130, 10 + Math.max(...series.map(s => s.name.length * (s.name === s.name.toUpperCase() ? 8.5 : 6.4)))) : 14, t: opts.bands ? 18 : 10, b: 26 };
    const xs = series.flatMap(s => s.points.map(p => p.x)), ys = series.flatMap(s => s.points.map(p => p.value));
    let x0 = Math.min(...xs), x1 = Math.max(...xs);
    if (x0 === x1) { x0 -= 1; x1 += 1; }
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (opts.zero !== false && y0 > 0 && y0 < (y1 - y0) * 0.6) y0 = 0;
    if (y1 < 0) y1 = 0;
    const yt = niceTicks(y0, y1); y0 = Math.min(y0, yt[0]); y1 = Math.max(y1, yt[yt.length - 1]);
    const X = x => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r);
    const Y = y => H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": c.querySelector("h3").textContent }, plot);

    (opts.bands || []).forEach((b, i) => {
      const a = Math.max(b.start, x0), z = Math.min(b.end + 1, x1);
      if (z <= a) return;
      el("rect", { x: X(a), y: m.t, width: X(z) - X(a), height: H - m.t - m.b, class: i % 2 ? "band b2" : "band b1" }, svg);
      if (X(z) - X(a) > 34) { const t = el("text", { x: (X(a) + X(z)) / 2, y: m.t - 5, class: "bandlab", "text-anchor": "middle" }, svg); t.textContent = b.label; }
    });
    yt.forEach(t => {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: t === 0 ? "zero" : "grid" }, svg);
      const tx = el("text", { x: m.l - 6, y: Y(t) + 4, class: "tick", "text-anchor": "end" }, svg); tx.textContent = tickFmt(t, yt.step);
    });
    const xt = niceTicks(x0, x1, Math.max(3, Math.floor((W - m.l - m.r) / 70))).filter(t => t >= x0 && t <= x1 && (Number.isInteger(t) || x1 - x0 < 1.5));
    xt.forEach(t => { const tx = el("text", { x: X(t), y: H - 8, class: "tick", "text-anchor": "middle" }, svg); tx.textContent = Number.isInteger(t) ? t : t.toFixed(1); });
    (opts.events || []).forEach(e => {
      if (e.x < x0 || e.x > x1) return;
      el("line", { x1: X(e.x), x2: X(e.x), y1: m.t, y2: H - m.b, class: "event" }, svg);
    });
    const labs = [];
    series.forEach((s, i) => {
      const pts = [...s.points].sort((a, b) => a.x - b.x);
      let d = "", prev = null;
      const diffs = pts.slice(1).map((p, k) => p.x - pts[k].x).sort((a, b) => a - b);
      const step = diffs.length ? diffs[Math.floor(diffs.length / 2)] * 2 : 1; // join gaps up to 3x the median spacing
      pts.forEach((p, k) => {
        const joinPrev = prev && p.x - prev.x <= step * 1.5 + 1e-9, nx = pts[k + 1], joinNext = nx && nx.x - p.x <= step * 1.5 + 1e-9;
        d += (joinPrev ? "L" : "M") + X(p.x).toFixed(1) + "," + Y(p.value).toFixed(1);
        if (!joinPrev && !joinNext && pts.length > 1) el("circle", { cx: X(p.x), cy: Y(p.value), r: 3, style: `fill:${s.color || SERIES[i % 8]}` }, svg);
        prev = p;
      });
      el("path", { d, class: "line", style: `stroke:${s.color || SERIES[i % 8]}` }, svg);
      if (pts.length === 1) el("circle", { cx: X(pts[0].x), cy: Y(pts[0].value), r: 4, style: `fill:${s.color || SERIES[i % 8]}` }, svg);
      if (direct) { const last = pts[pts.length - 1]; labs.push({ x: X(last.x) + 5, y: Y(last.value) + 4, name: s.name }); }
    });
    labs.sort((a, b) => a.y - b.y);
    for (let k = 1; k < labs.length; k++) if (labs[k].y - labs[k - 1].y < 13) labs[k].y = labs[k - 1].y + 13;
    for (let k = labs.length - 2; k >= 0; k--) if (labs[k].y > labs[k + 1].y - 13) labs[k].y = labs[k + 1].y - 13;
    const lmax = Math.floor((m.r - 6) / 6.0);
    labs.forEach(l => { const t = el("text", { x: l.x, y: l.y, class: "dlabel" }, svg); t.textContent = l.name.length > lmax ? l.name.slice(0, lmax - 1) + "…" : l.name; });
    // hover layer
    const cross = el("line", { y1: m.t, y2: H - m.b, class: "cross", visibility: "hidden" }, svg);
    const dots = series.map((s, i) => el("circle", { r: 4, class: "hdot", style: `fill:${s.color || SERIES[i % 8]}`, visibility: "hidden" }, svg));
    const hit = el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" }, svg);
    hit.addEventListener("mousemove", evt => {
      const r = svg.getBoundingClientRect(), px = (evt.clientX - r.left) * W / r.width;
      const xv = x0 + (px - m.l) / (W - m.l - m.r) * (x1 - x0);
      let best = null;
      series.forEach(s => s.points.forEach(p => { if (!best || Math.abs(p.x - xv) < Math.abs(best.x - xv)) best = p; }));
      if (!best) return;
      cross.setAttribute("x1", X(best.x)); cross.setAttribute("x2", X(best.x)); cross.setAttribute("visibility", "visible");
      const rows = [];
      series.forEach((s, i) => {
        const p = s.points.find(q => Math.abs(q.x - best.x) < 1e-6);
        if (p) { dots[i].setAttribute("cx", X(p.x)); dots[i].setAttribute("cy", Y(p.value)); dots[i].setAttribute("visibility", "visible");
          rows.push(`<div><i style="background:${s.color || SERIES[i % 8]}"></i>${series.length > 1 ? s.name + ": " : ""}<b>${fmt(p.value, opts.unit || "")}</b></div>`); }
        else dots[i].setAttribute("visibility", "hidden");
      });
      const ev = (opts.events || []).find(e => Math.abs(e.x - best.x) < (opts.eventTol || 0.5));
      showTip(`<div class="tt">${best.label}</div>${rows.join("")}${opts.unit ? `<div class="tu">${opts.unit}</div>` : ""}${ev ? `<div class="te">${ev.title}</div>` : ""}`, evt);
    });
    hit.addEventListener("mouseleave", () => { hideTip(); cross.setAttribute("visibility", "hidden"); dots.forEach(d => d.setAttribute("visibility", "hidden")); });
  };
  draw();
  new ResizeObserver(() => { if (!plot.hidden) draw(); }).observe(plot);
  // legend when more than one series
  if (series.length > 1) {
    const lg = document.createElement("div"); lg.className = "legend";
    const seen = new Set();
    lg.innerHTML = series.map((s, i) => { const k = s.name.trim(); if (seen.has(k)) return ""; seen.add(k); return `<span><i style="background:${s.color || SERIES[i % 8]}"></i>${k}</span>`; }).join("");
    plot.after(lg);
  }
  const labels = [...new Set(series.flatMap(s => s.points.map(p => p.label)))].sort();
  const rows = labels.map(l => [l, ...series.map(s => (s.points.find(p => p.label === l) || {}).value ?? "")]);
  attachTableAndCsv(c, rows, ["Period", ...series.map(s => s.name)], (opts.file || "myecons"));
}

// items: [{name, value, highlight}] sorted as given
export function barChart(c, items, opts = {}) {
  items = items.filter(d => d.value != null && isFinite(d.value));
  if (!items.length) return empty(c);
  const plot = c.querySelector(".plot");
  const draw = () => {
    plot.innerHTML = "";
    const W = Math.max(plot.clientWidth || 600, 280), bh = 18, gap = 4;
    const m = { l: Math.min(Math.max(120, W * 0.36), Math.max(...items.map(d => d.name.length)) * 6.2 + 12), r: 52, t: 4, b: 4 };
    const maxc = Math.floor((m.l - 12) / 6.0), cut = t => t.length > maxc ? t.slice(0, maxc - 1) + "…" : t;
    const H = m.t + m.b + items.length * (bh + gap);
    const lo = Math.min(0, ...items.map(d => d.value)), hi = Math.max(0, ...items.map(d => d.value));
    const X = v => m.l + (v - lo) / ((hi - lo) || 1) * (W - m.l - m.r);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": c.querySelector("h3").textContent }, plot);
    items.forEach((d, i) => {
      const y = m.t + i * (bh + gap), a = X(Math.min(0, d.value)), z = X(Math.max(0, d.value));
      const nm = el("text", { x: m.l - 6, y: y + bh / 2 + 4, class: "tick" + (d.highlight ? " strong" : ""), "text-anchor": "end" }, svg); nm.textContent = cut(d.name);
      const r = el("rect", { x: a, y, width: Math.max(1, z - a), height: bh, rx: 3, class: "bar" + (d.highlight ? " hl" : "") }, svg);
      const v = el("text", { x: z + 4, y: y + bh / 2 + 4, class: "tick" }, svg); v.textContent = fmt(d.value, opts.unit || "");
      const show = evt => showTip(`<div class="tt">${d.name}</div><div><b>${fmt(d.value, opts.unit || "")}</b> ${opts.unit || ""}</div>${d.extra || ""}`, evt);
      r.addEventListener("mousemove", show); nm.addEventListener("mousemove", show);
      r.addEventListener("mouseleave", hideTip); nm.addEventListener("mouseleave", hideTip);
    });
    el("line", { x1: X(0), x2: X(0), y1: 0, y2: H, class: "zero" }, svg);
  };
  draw();
  new ResizeObserver(() => { if (!plot.hidden) draw(); }).observe(plot);
  attachTableAndCsv(c, items.map(d => [d.name, d.value]), ["Name", opts.unit || "Value"], opts.file || "myecons");
}

// Stacked columns with positive and negative parts (growth contributions).
// cats: ["1971-80", ...]; parts: [{name, values:[...]}]; total: optional [{name, values}] drawn as a dot
export function stackedBars(c, cats, parts, opts = {}) {
  if (!cats.length) return empty(c);
  const plot = c.querySelector(".plot");
  const draw = () => {
    plot.innerHTML = "";
    const W = Math.max(plot.clientWidth || 600, 280), H = opts.height || 260, m = { l: 40, r: 10, t: 10, b: 26 };
    let lo = 0, hi = 0;
    cats.forEach((_, j) => {
      let p = 0, n = 0;
      parts.forEach(s => { const v = s.values[j] || 0; if (v > 0) p += v; else n += v; });
      hi = Math.max(hi, p, opts.total ? opts.total.values[j] ?? 0 : 0); lo = Math.min(lo, n, opts.total ? opts.total.values[j] ?? 0 : 0);
    });
    if (opts.max) hi = Math.min(hi, opts.max); // shares that add to 100.01 after rounding
    const yt = niceTicks(lo, hi); lo = Math.min(lo, yt[0]); hi = Math.max(hi, yt[yt.length - 1]);
    const Y = v => H - m.b - (v - lo) / (hi - lo) * (H - m.t - m.b);
    const bw = (W - m.l - m.r) / cats.length, w = Math.min(46, bw * 0.62), every = Math.ceil((Math.max(...cats.map(t => String(t).length)) * 6 + 4) / bw);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": c.querySelector("h3").textContent }, plot);
    yt.forEach(t => {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: t === 0 ? "zero" : "grid" }, svg);
      const tx = el("text", { x: m.l - 6, y: Y(t) + 4, class: "tick", "text-anchor": "end" }, svg); tx.textContent = tickFmt(t, yt.step);
    });
    cats.forEach((cat, j) => {
      const cx = m.l + bw * (j + 0.5);
      let p = 0, n = 0;
      const g = el("g", {}, svg);
      parts.forEach((s, i) => {
        const v = s.values[j]; if (v == null || !v) return;
        const a = v > 0 ? p : n + v, b = v > 0 ? p + v : n;
        if (v > 0) p += v; else n += v;
        el("rect", { x: cx - w / 2, y: Y(b) + 1, width: w, height: Math.max(0, Y(a) - Y(b) - 2), style: `fill:${s.color || SERIES[i % 8]}` }, g);
      });
      if (opts.total && opts.total.values[j] != null) el("circle", { cx, cy: Y(opts.total.values[j]), r: 4.5, class: "totdot" }, g);
      if ((cats.length - 1 - j) % every === 0) { const tx = el("text", { x: cx, y: H - 8, class: "tick", "text-anchor": "middle" }, svg); tx.textContent = cat; }
      const hit = el("rect", { x: cx - bw / 2, y: m.t, width: bw, height: H - m.t - m.b, fill: "transparent" }, svg);
      hit.addEventListener("mousemove", evt => showTip(`<div class="tt">${cat}</div>${opts.total ? `<div><b>${opts.total.name}: ${fmt(opts.total.values[j])}</b></div>` : ""}${
        parts.map((s, i) => `<div><i style="background:${s.color || SERIES[i % 8]}"></i>${s.name}: ${fmt(s.values[j])}</div>`).join("")}${opts.unit ? `<div class="tu">${opts.unit}</div>` : ""}`, evt));
      hit.addEventListener("mouseleave", hideTip);
    });
  };
  draw();
  new ResizeObserver(() => { if (!plot.hidden) draw(); }).observe(plot);
  const lg = document.createElement("div"); lg.className = "legend";
  lg.innerHTML = parts.map((s, i) => `<span><i style="background:${s.color || SERIES[i % 8]}"></i>${s.name}</span>`).join("") + (opts.total ? `<span><i class="dot"></i>${opts.total.name}</span>` : "");
  plot.after(lg);
  const header = ["Period", ...(opts.total ? [opts.total.name] : []), ...parts.map(s => s.name)];
  attachTableAndCsv(c, cats.map((cat, j) => [cat, ...(opts.total ? [opts.total.values[j]] : []), ...parts.map(s => s.values[j] ?? "")]), header, opts.file || "myecons");
}

// Break heatmap: rows = indicators, columns = years. cells: {row: {year: level}} with level 1 (flag) or 2 (significant)
export function heatmap(c, rows, years, cells, opts = {}) {
  if (!rows.length) return empty(c);
  const plot = c.querySelector(".plot");
  const draw = () => {
    plot.innerHTML = "";
    const W = Math.max(plot.clientWidth || 600, 300), lw = Math.min(230, W * 0.34), rh = 15, m = { t: 6, b: 22 };
    const cw = (W - lw - 6) / years.length, H = m.t + m.b + rows.length * rh;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": c.querySelector("h3").textContent }, plot);
    (opts.marks || []).forEach(mk => {
      const j = years.indexOf(mk.year); if (j < 0) return;
      el("line", { x1: lw + cw * (j + 0.5), x2: lw + cw * (j + 0.5), y1: m.t, y2: H - m.b, class: "event" }, svg);
    });
    rows.forEach((r, i) => {
      const y = m.t + i * rh;
      const t = el("text", { x: lw - 6, y: y + rh - 4, class: "tick" + (opts.onClick ? " link" : ""), "text-anchor": "end" }, svg);
      t.textContent = r.name.length > 38 ? r.name.slice(0, 36) + "…" : r.name;
      if (opts.onClick) t.addEventListener("click", () => opts.onClick(r));
      years.forEach((yr, j) => {
        const lv = (cells[r.id] || {})[yr];
        const has = (r.first ?? 0) <= yr && yr <= (r.last ?? 9999);
        const rc = el("rect", { x: lw + cw * j + 0.5, y: y + 1, width: Math.max(1, cw - 1), height: rh - 2, rx: 2, class: "hm " + (lv === 2 ? "hm2" : lv === 1 ? "hm1" : has ? "hm0" : "hmna") }, svg);
        if (lv) {
          rc.addEventListener("mousemove", evt => showTip(`<div class="tt">${r.name}</div><div>${yr}: ${lv === 2 ? "significant break (Bai–Perron, 5%)" : "candidate break, not significant"}</div>${(opts.marks || []).find(mk => mk.year === yr) ? `<div class="te">${opts.marks.find(mk => mk.year === yr).title}</div>` : ""}`, evt));
          rc.addEventListener("mouseleave", hideTip);
          if (opts.onClick) rc.addEventListener("click", () => opts.onClick(r));
        }
      });
    });
    years.forEach((yr, j) => { if (yr % 10 === 0) { const t = el("text", { x: lw + cw * (j + 0.5), y: H - 6, class: "tick", "text-anchor": "middle" }, svg); t.textContent = yr; } });
  };
  draw();
  new ResizeObserver(() => { if (!plot.hidden) draw(); }).observe(plot);
  const lg = document.createElement("div"); lg.className = "legend";
  lg.innerHTML = `<span><i class="hm2"></i>Significant break</span><span><i class="hm1"></i>Candidate break (not significant)</span><span><i class="hm0"></i>No break</span><span><i class="hmna"></i>No data</span>`;
  plot.after(lg);
  const flat = rows.flatMap(r => Object.entries(cells[r.id] || {}).map(([y, l]) => [r.name, r.id, +y, l === 2 ? "significant" : "candidate"]));
  attachTableAndCsv(c, flat, ["Indicator", "Code", "Break year", "Status"], opts.file || "breaks");
}

// quiet: many points, so smaller dots named only on hover; points may carry a color and an extra tooltip line,
// and legend: [{name, color}] explains the colors.
// Scatter with labelled points and an optional fitted line {a, b} (y = a + b*x on the x scale given by xf).
export function scatter(c, pts, opts = {}) {
  if (!pts.length) return empty(c);
  const plot = c.querySelector(".plot");
  const xf = opts.logx ? Math.log : (v => v);
  const draw = () => {
    plot.innerHTML = "";
    const W = Math.max(plot.clientWidth || 600, 280), H = opts.height || 300, m = { l: 46, r: opts.quiet ? 14 : 80, t: 10, b: 34 };
    const xs = pts.map(p => xf(p.x)), ys = pts.map(p => p.y);
    let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const px = (x1 - x0) * 0.06, py = (y1 - y0) * 0.1 || 1; x0 -= px; x1 += px; y0 -= py; y1 += py;
    const yt = niceTicks(y0, y1); y0 = Math.min(y0, yt[0]); y1 = Math.max(y1, yt[yt.length - 1]);
    const X = v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r), Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": c.querySelector("h3").textContent }, plot);
    yt.forEach(t => { el("line", { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), class: t === 0 ? "zero" : "grid" }, svg); const tx = el("text", { x: m.l - 6, y: Y(t) + 4, class: "tick", "text-anchor": "end" }, svg); tx.textContent = tickFmt(t, yt.step); });
    const raw = opts.logx ? niceTicks(Math.exp(x0), Math.exp(x1), 4) : niceTicks(x0, x1, 5);
    raw.forEach(t => { const v = xf(t); if (v < x0 || v > x1 || t <= 0) return; const tx = el("text", { x: X(v), y: H - 16, class: "tick", "text-anchor": "middle" }, svg); tx.textContent = fmt(t); });
    if (opts.xlabel) { const t = el("text", { x: (m.l + W - m.r) / 2, y: H - 2, class: "tick", "text-anchor": "middle" }, svg); t.textContent = opts.xlabel; }
    if (opts.fit) el("line", { x1: X(x0), x2: X(x1), y1: Y(opts.fit.a + opts.fit.b * x0), y2: Y(opts.fit.a + opts.fit.b * x1), class: "fit" }, svg);
    pts.forEach(p => {
      const cx = X(xf(p.x)), cy = Y(p.y);
      const d = el("circle", { cx, cy, r: opts.quiet ? 4.5 : 5, class: "sdot" + (opts.quiet ? " quiet" : ""), ...(p.color ? { style: `fill:${p.color}` } : {}) }, svg);
      if (!opts.quiet) { const t = el("text", { x: cx + 7, y: cy + 4, class: "tick small" }, svg); t.textContent = p.label.replace("W.P. ", ""); }
      d.addEventListener("mousemove", evt => showTip(`<div class="tt">${p.label}</div><div>${opts.xname || "x"}: <b>${fmt(p.x)}</b></div><div>${opts.yname || "y"}: <b>${fmt(p.y)}</b></div>${p.extra ? `<div class="tu">${p.extra}</div>` : ""}`, evt));
      d.addEventListener("mouseleave", hideTip);
    });
  };
  draw();
  new ResizeObserver(() => { if (!plot.hidden) draw(); }).observe(plot);
  if (opts.legend) {
    const lg = document.createElement("div"); lg.className = "legend";
    lg.innerHTML = opts.legend.map(k => `<span><i style="background:${k.color}"></i>${k.name}</span>`).join("");
    plot.after(lg);
  }
  attachTableAndCsv(c, pts.map(p => [p.label, p.x, p.y]), ["Name", opts.xname || "x", opts.yname || "y"], opts.file || "scatter");
}

// Horizontal grouped bars: items [{name, values:[v1, v2, ...]}], groups ["2010", "2022"]
export function groupedBars(c, items, groups, opts = {}) {
  if (!items.length) return empty(c);
  const plot = c.querySelector(".plot");
  const draw = () => {
    plot.innerHTML = "";
    const W = Math.max(plot.clientWidth || 600, 280), bh = 9, gap = 8, G = groups.length;
    const m = { l: Math.min(Math.max(120, W * 0.4), Math.max(...items.map(d => d.name.length)) * 6.2 + 12), r: 60, t: 4, b: 4 };
    const maxc = Math.floor((m.l - 12) / 6.0), cut = t => t.length > maxc ? t.slice(0, maxc - 1) + "…" : t;
    const H = m.t + m.b + items.length * (G * bh + gap);
    const all = items.flatMap(d => d.values).filter(v => v != null);
    const lo = Math.min(0, ...all), hi = Math.max(0, ...all);
    const X = v => m.l + (v - lo) / ((hi - lo) || 1) * (W - m.l - m.r);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": c.querySelector("h3").textContent }, plot);
    items.forEach((d, i) => {
      const y0 = m.t + i * (G * bh + gap);
      const nm = el("text", { x: m.l - 6, y: y0 + G * bh / 2 + 4, class: "tick", "text-anchor": "end" }, svg); nm.textContent = cut(d.name);
      d.values.forEach((v, j) => {
        if (v == null) return;
        const y = y0 + j * bh, a = X(Math.min(0, v)), z = X(Math.max(0, v));
        const r = el("rect", { x: a, y, width: Math.max(1, z - a), height: bh - 1, rx: 2, style: `fill:${SERIES[j % 8]}` }, svg);
        const t = el("text", { x: z + 4, y: y + bh - 1, class: "tick small" }, svg); t.textContent = fmt(v, opts.unit || "");
        r.addEventListener("mousemove", evt => showTip(`<div class="tt">${d.name}</div>${d.values.map((w, k) => `<div><i style="background:${SERIES[k % 8]}"></i>${groups[k]}: <b>${fmt(w, opts.unit || "")}</b></div>`).join("")}${opts.unit ? `<div class="tu">${opts.unit}</div>` : ""}`, evt));
        r.addEventListener("mouseleave", hideTip);
      });
    });
    el("line", { x1: X(0), x2: X(0), y1: 0, y2: H, class: "zero" }, svg);
  };
  draw();
  new ResizeObserver(() => { if (!plot.hidden) draw(); }).observe(plot);
  const lg = document.createElement("div"); lg.className = "legend";
  lg.innerHTML = groups.map((g, i) => `<span><i style="background:${SERIES[i % 8]}"></i>${g}</span>`).join("");
  plot.after(lg);
  attachTableAndCsv(c, items.map(d => [d.name, ...d.values]), ["Name", ...groups], opts.file || "grouped");
}

// Supply-chain flow diagram: suppliers (left) → Malaysia's stages (centre) → buyers (right).
// flows: [[stage, exporter, importer, size]], hub: code of the centre economy.
export function chainFlow(c, { flows, stages, hub, names, k, topN = 7, unit = "" }) {
  const plot = c.querySelector(".plot");
  const inF = flows.filter(f => f[2] === hub && f[1] !== hub), outF = flows.filter(f => f[1] === hub && f[2] !== hub);
  const side = (F, key) => {
    const tot = {}; F.forEach(f => tot[f[key]] = (tot[f[key]] || 0) + f[3]);
    const top = Object.entries(tot).filter(([p]) => p !== "ROW").sort((a, b) => b[1] - a[1]).slice(0, topN).map(([p]) => p);
    const agg = {}; F.forEach(f => { const p = top.includes(f[key]) ? f[key] : "OTH"; const kk = p + "|" + f[0]; agg[kk] = (agg[kk] || 0) + f[3]; });
    const nodes = [...top, "OTH"].map(p => ({ p, v: Object.entries(agg).filter(([kk]) => kk.startsWith(p + "|")).reduce((s, [, v]) => s + v, 0) })).filter(n => n.v > 0);
    const links = Object.entries(agg).map(([kk, v]) => { const [p, s] = kk.split("|"); return { p, s: +s, v }; });
    return { nodes, links, total: nodes.reduce((s, n) => s + n.v, 0) };
  };
  const L = side(inF, 1), R = side(outF, 2);
  let narrow = false;
  const SHORT = { USA: "US", EU: "EU", OTH: "Others", HKG: "Hong Kong" };
  const nm = p => narrow && SHORT[p] ? SHORT[p] : p === "OTH" ? "All others" : (names[p] || p);
  const SST = ["Materials", "Wafers, tools", "Chips", "Components", "Final goods"];
  const draw = () => {
    plot.innerHTML = "";
    const W = Math.max(plot.clientWidth || 800, 480); narrow = W < 760;
    const lw = narrow ? 90 : 150, cw = narrow ? 96 : 190, nw = 10, gap = 7, sg = 14, minBox = 24;
    const cx0 = (W - cw) / 2, xL = lw, xR = W - lw - nw;
    const stIn = stages.map((_, i) => L.links.filter(l => l.s === i).reduce((s, l) => s + l.v, 0));
    const stOut = stages.map((_, i) => R.links.filter(l => l.s === i).reduce((s, l) => s + l.v, 0));
    const boxH = stages.map((_, i) => Math.max(minBox, k * Math.max(stIn[i], stOut[i])));
    const H = Math.max(boxH.reduce((a, b) => a + b, 0) + sg * (stages.length - 1), ...[L, R].map(S => S.nodes.reduce((s, n) => s + Math.max(2, n.v * k), 0) + gap * (S.nodes.length - 1))) + 30;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", "aria-label": c.querySelector("h3").textContent }, plot);
    const head = (x, t, a) => { const e = el("text", { x, y: 11, class: "tick", "text-anchor": a, style: "font-weight:600" }, svg); e.textContent = t; };
    head(xL + nw, narrow ? "From" : "Where inputs come from", "end"); head(W / 2, names[hub] || hub, "middle"); head(xR, narrow ? "To" : "Where output goes", "start");
    const top = 22;
    // centre boxes
    let y = top + (H - top - boxH.reduce((a, b) => a + b, 0) - sg * (stages.length - 1)) / 2;
    const box = stages.map((s, i) => { const b = { y, h: boxH[i], inY: y + (boxH[i] - stIn[i] * k) / 2, outY: y + (boxH[i] - stOut[i] * k) / 2 }; y += boxH[i] + sg; return b; });
    // side nodes
    const place = S => { const hs = S.nodes.map(n => Math.max(2, n.v * k)); let yy = top + (H - top - hs.reduce((a, b) => a + b, 0) - gap * (hs.length - 1)) / 2; return S.nodes.map((n, i) => { const o = { ...n, y: yy, h: hs[i], cur: yy }; yy += hs[i] + gap; return o; }); };
    const LN = place(L), RN = place(R);
    const ribbon = (x1, a1, b1, x2, a2, b2) => { const m = (x1 + x2) / 2; return `M${x1},${a1}C${m},${a1} ${m},${a2} ${x2},${a2}L${x2},${b2}C${m},${b2} ${m},${b1} ${x1},${b1}Z`; };
    const bands = el("g", {}, svg);
    const tip = (l, dir, tot) => `<div class="tt">${dir === "in" ? `${nm(l.p)} → ${names[hub]}` : `${names[hub]} → ${nm(l.p)}`}</div><div><i style="background:${SERIES[l.s % 8]}"></i>${stages[l.s]}</div><div>Size: <b>${fmt(l.v)}</b> <span class="tu">${unit}</span></div><div>${fmt(100 * l.v / tot)}% of ${names[hub]}'s ${dir === "in" ? "imports" : "exports"} in the chain</div>`;
    const drawSide = (S, NN, dir) => {
      const cur = box.map(b => dir === "in" ? b.inY : b.outY);
      NN.forEach(n => {
        S.links.filter(l => l.p === n.p).sort((a, b) => a.s - b.s).forEach(l => {
          const h = l.v * k; if (h < 0.15) return;
          const d = dir === "in" ? ribbon(xL + nw, n.cur, n.cur + h, cx0, cur[l.s], cur[l.s] + h) : ribbon(cx0 + cw, cur[l.s], cur[l.s] + h, xR, n.cur, n.cur + h);
          const p = el("path", { d, style: `fill:${SERIES[l.s % 8]};fill-opacity:.42` }, bands);
          p.addEventListener("mousemove", e => { p.style.fillOpacity = .8; showTip(tip(l, dir, S.total), e); });
          p.addEventListener("mouseleave", () => { p.style.fillOpacity = .42; hideTip(); });
          n.cur += h; cur[l.s] += h;
        });
        const x = dir === "in" ? xL : xR;
        el("rect", { x, y: n.y, width: nw, height: n.h, rx: 2, style: "fill:var(--text2);opacity:.55" }, svg);
        const t = el("text", { x: dir === "in" ? x - 6 : x + nw + 6, y: n.y + n.h / 2 + 4, class: "tick", "text-anchor": dir === "in" ? "end" : "start" }, svg);
        t.innerHTML = `${nm(n.p)} <tspan class="small" style="fill:var(--text2)">${Math.round(100 * n.v / S.total)}%</tspan>`;
      });
    };
    drawSide(L, LN, "in"); drawSide(R, RN, "out");
    box.forEach((b, i) => {
      el("rect", { x: cx0, y: b.y, width: cw, height: b.h, rx: 5, style: `fill:var(--surface);stroke:${SERIES[i % 8]};stroke-width:2` }, svg);
      const t = el("text", { x: cx0 + cw / 2, y: b.y + b.h / 2 + 4, class: "tick", "text-anchor": "middle", style: "font-weight:600" }, svg);
      t.textContent = narrow && stages.length === SST.length ? SST[i] : stages[i].replace(/ \(.*\)/, "");
      const r = el("rect", { x: cx0, y: b.y, width: cw, height: b.h, style: "fill:transparent" }, svg);
      r.addEventListener("mousemove", e => showTip(`<div class="tt">${stages[i]}</div><div>Imports: <b>${fmt(stIn[i])}</b></div><div>Exports: <b>${fmt(stOut[i])}</b></div><div>Net: <b>${fmt(stOut[i] - stIn[i])}</b></div><div class="tu">${unit}</div>`, e));
      r.addEventListener("mouseleave", hideTip);
    });
  };
  draw();
  new ResizeObserver(() => { if (!plot.hidden) draw(); }).observe(plot);
  plot.parentElement.querySelectorAll(".legend").forEach(e => e.remove());
  const lg = document.createElement("div"); lg.className = "legend";
  lg.innerHTML = stages.map((s, i) => `<span><i style="background:${SERIES[i % 8]}"></i>${s.replace(/ \(.*\)/, "")}</span>`).join("");
  plot.after(lg);
  const rows = [...inF.map(f => ["import", stages[f[0]], names[f[1]] || f[1], f[3]]), ...outF.map(f => ["export", stages[f[0]], names[f[2]] || f[2], f[3]])];
  attachTableAndCsv(c, rows, ["Direction", "Stage", "Partner", "Size"], "malaysia_chip_chain_flows");
}
