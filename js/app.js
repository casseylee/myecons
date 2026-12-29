// MyEcons app shell: loads the data files, builds the navigation and routes between sections.
import { card, lineChart, barChart, stackedBars, heatmap, scatter, groupedBars, chainFlow, empty, fmt } from "./charts.js";

import home from "./sections/home.js";
import profiles from "./sections/profiles.js";
import constituencies from "./sections/constituencies.js";
import elections from "./sections/elections.js";
import longrun from "./sections/longrun.js";
import growth from "./sections/growth.js";
import distribution from "./sections/distribution.js";
import linkages from "./sections/linkages.js";
import semis from "./sections/semis.js";
import macro from "./sections/macro.js";
import finance from "./sections/finance.js";
import shocks from "./sections/shocks.js";
import current from "./sections/current.js";
import research from "./sections/research.js";
import methods from "./sections/methods.js";
import download from "./sections/download.js";

const SECTIONS = [home, profiles, constituencies, elections, longrun, growth, distribution, linkages, semis, macro, finance, shocks, current, research, methods, download];
export const GEO_NAMES = { MYS: "Malaysia", THA: "Thailand", IDN: "Indonesia", PHL: "Philippines", VNM: "Vietnam", SGP: "Singapore", KOR: "Korea", CHN: "China" };

function xOf(period, freq) {
  const y = +period.slice(0, 4);
  if (freq === "Q") return y + (+period.slice(-1) - 1) / 4;
  if (freq === "M") return y + (+period.slice(5, 7) - 1) / 12;
  return y;
}

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/), head = lines.shift().split(",");
  return lines.map(l => {
    if (!l.includes('"')) { const v = l.split(","); return Object.fromEntries(head.map((h, i) => [h, v[i]])); }
    // geo may contain commas only if quoted
    const out = []; let cur = "", q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === "," && !q) { out.push(cur); cur = ""; } else cur += ch; }
    out.push(cur);
    return Object.fromEntries(head.map((h, i) => [h, out[i]]));
  });
}

async function getJSON(path, fallback) {
  try { const r = await fetch(path, { cache: "no-cache" }); if (!r.ok) throw 0; return await r.json(); } catch { return fallback; }
}

// Adds long-format rows (geo,indicator,freq,period,value) to the series map.
function addSeries(byKey, csv) {
  const added = new Map();
  if (csv) for (const r of parseCSV(csv)) {
    const k = r.indicator + "|" + r.geo;
    if (!added.has(k)) added.set(k, []);
    added.get(k).push({ x: xOf(r.period, r.freq), label: r.period, value: +r.value });
  }
  for (const [k, arr] of added) byKey.set(k, arr.sort((a, b) => a.x - b.x));
}

async function load() {
  const [cat, meta, events, geo, csv] = await Promise.all([
    getJSON("data/indicators.json", { indicators: [], comparators: [] }),
    getJSON("data/meta.json", null),
    getJSON("data/events.json", { eras: [], events: [] }),
    getJSON("data/geo.json", { states: [], districts: {} }),
    fetch("data/series.csv", { cache: "no-cache" }).then(r => r.ok ? r.text() : "").catch(() => ""),
  ]);
  const byKey = new Map();
  addSeries(byKey, csv);
  const ind = Object.fromEntries(cat.indicators.map(s => [s.id, s]));
  return { cat, ind, meta, events, geo, byKey };
}

export function makeCtx(D) {
  const ctx = {
    ...D,
    get: (id, geo = "MYS") => D.byKey.get(id + "|" + geo) || [],
    latest: (id, geo = "MYS") => { const a = D.byKey.get(id + "|" + geo); return a && a.length ? a[a.length - 1] : null; },
    name: g => GEO_NAMES[g] || (g.includes("|") ? g.split("|")[1] : g),
    bands: () => D.events.eras || [],
    eventMarks: () => (D.events.events || []).map(e => ({ x: +e.date.slice(0, 4) + (+e.date.slice(5, 7) - 1) / 12, title: `${e.date.slice(0, 7)} · ${e.title}` })),
    sourceNote: ids => {
      const src = [...new Set(ids.map(i => D.ind[i]?.source).filter(Boolean))].map(s => s === "DOSM" ? "DOSM (OpenDOSM)" : s === "WDI" ? "World Bank WDI" : s === "BNM" ? "Bank Negara Malaysia" : s === "MOE" ? "Ministry of Education (data.gov.my)" : s === "PDRM" ? "Royal Malaysia Police and DOSM (data.gov.my)" : s === "DOA" ? "Department of Agriculture and DOSM (data.gov.my)" : s === "MyEcons" ? "MyEcons analysis of " + ([...new Set(ids.map(i => D.ind[i]).filter(i => i?.source === "MyEcons").map(i => i.basis || "DOSM data"))].join(" and ")) : s);
      return src.length ? "Source: " + src.join("; ") : "";
    },
    // A line chart card for one indicator across geographies, or several indicators for one geography.
    line(parent, { title, ids, geos = ["MYS"], subtitle, note = "", bands = false, events = false, from, wide, names, zero }) {
      const s0 = D.ind[ids[0]] || {};
      const c = card(parent, { title, subtitle: subtitle ?? (s0.unit || ""), note: [note, ctx.sourceNote(ids)].filter(Boolean).join(" "), wide });
      const series = [];
      for (const id of ids) for (const g of (ids.length > 1 ? geos.slice(0, 1) : geos)) {
        let pts = ctx.get(id, g);
        if (from) pts = pts.filter(p => p.x >= from);
        series.push({ name: names ? names[series.length] : (ids.length > 1 ? (D.ind[id]?.label || id) : ctx.name(g)), points: pts });
      }
      lineChart(c, series, { unit: s0.unit, bands: bands ? ctx.bands() : null, events: events ? ctx.eventMarks() : null, file: title.replace(/\W+/g, "_"), zero });
      return c;
    },
    // A bar chart card ranking geographies on the latest value of one indicator.
    bars(parent, { title, id, geos, subtitle, note = "", highlight, sort = "desc", year }) {
      const s0 = D.ind[id] || {};
      const items = geos.map(g => {
        const pts = ctx.get(id, g);
        const p = year ? pts.find(q => q.label === year) : pts[pts.length - 1];
        return p ? { name: ctx.name(g), value: p.value, highlight: highlight && highlight(g), extra: `<div class="tu">${p.label}</div>` } : null;
      }).filter(Boolean);
      if (sort) items.sort((a, b) => sort === "desc" ? b.value - a.value : a.value - b.value);
      const yrs = [...new Set(geos.map(g => (year ? year : ctx.latest(id, g)?.label)).filter(Boolean))];
      const c = card(parent, { title, subtitle: subtitle ?? `${s0.unit || ""}${yrs.length === 1 ? ", " + yrs[0] : ""}`, note: [note, ctx.sourceNote([id])].filter(Boolean).join(" ") });
      barChart(c, items, { unit: s0.unit, file: title.replace(/\W+/g, "_") });
      return c;
    },
    card, lineChart, barChart, stackedBars, heatmap, scatter, groupedBars, chainFlow, empty, fmt,
    // District ("district") or constituency ("parlimen") series: loaded on demand, then available through get/latest.
    local: (() => {
      const cache = {};
      return level => cache[level] || (cache[level] = fetch(`data/local_${level}_series.csv`, { cache: "no-cache" })
        .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(t => { addSeries(D.byKey, t); return true; })
        .catch(() => { delete cache[level]; return false; }));
    })(),
    // Federal election results (data/elections/, built by scripts/build_elections.py).
    elections: f => fetch("data/elections/" + f, { cache: "no-cache" }).then(async r => !r.ok ? Promise.reject(r.status) : f.endsWith(".csv") ? parseCSV(await r.text()) : r.json())
      .catch(() => (f.endsWith(".csv") ? [] : null)),
    manual: f => fetch("data/manual/" + f).then(r => r.ok ? r.json() : null).catch(() => null),
    analysis: f => fetch("data/analysis/" + f).then(r => r.ok ? r.json() : null).catch(() => null),
    // Results synced from SEASC (data/seasc/); loaded on demand and cached.
    seasc: (() => {
      const cache = {};
      return f => cache[f] || (cache[f] = (f.endsWith(".csv")
        ? fetch("data/seasc/" + f).then(r => r.ok ? r.text() : "").then(t => t ? parseCSV(t) : [])
        : fetch("data/seasc/" + f).then(r => r.ok ? r.json() : null)).catch(() => (f.endsWith(".csv") ? [] : null)));
    })(),
    // SEASC series as points for one country and indicator
    async seascSeries(ind, country = "MYS") {
      const rows = await ctx.seasc("series.csv");
      return rows.filter(r => r.indicator === ind && r.country === country).map(r => ({ x: +r.year, label: r.year, value: +r.value })).sort((a, b) => a.x - b.x);
    },
  };
  return ctx;
}

function buildNav(active) {
  const nav = document.getElementById("nav");
  nav.innerHTML = SECTIONS.map(s => `<a href="#${s.id}" class="${s.id === active ? "on" : ""}">${s.title}</a>`).join("");
}

async function main() {
  const D = await load();
  const ctx = makeCtx(D);
  const main = document.getElementById("main");
  const foot = document.getElementById("refresh");
  foot.textContent = D.meta ? `Data refreshed ${D.meta.last_refresh}` : "Awaiting first data refresh";
  const route = () => {
    const [id, ...rest] = (location.hash.slice(1) || "home").split("/");
    const sec = SECTIONS.find(s => s.id === id) || home;
    buildNav(sec.id);
    main.innerHTML = "";
    document.title = (sec.id === "home" ? "" : sec.title + " · ") + "MyEcons: Malaysia Economic Observatory";
    sec.render(main, ctx, rest.map(decodeURIComponent));
    if (!rest.length || sec.id === "profiles" || sec.id === "constituencies") window.scrollTo(0, 0);
  };
  addEventListener("hashchange", route);
  route();
}

main();
