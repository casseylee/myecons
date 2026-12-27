// Parliamentary constituencies. #constituencies compares the 222 seats;
// #constituencies/P.140 Segamat (or just P.140) shows one seat against its state.
import { placeTable, ranking, compare, tile } from "../places.js";

const CHOICES = [
  { id: "hh_income_median_parlimen", label: "Median household income" },
  { id: "poverty_abs_parlimen", label: "Absolute poverty" },
  { id: "lfs_u_parlimen", label: "Unemployment rate" },
  { id: "lfs_p_parlimen", label: "Labour force participation" },
  { id: "pop_parlimen", label: "Population", note: "Residents of all ages, not registered voters." },
  { id: "gini_parlimen", label: "Inequality (Gini)" },
  { id: "hh_exp_mean_parlimen", label: "Mean household spending" },
  { id: "pop_noncit_share_parlimen", label: "Non-citizens in the population" },
];
const COLS = [
  ["pop_parlimen", "Population (’000)"], ["lfs_u_parlimen", "Unemployment (%)"], ["lfs_p_parlimen", "Participation (%)"], ["hh_income_median_parlimen", "Median income (RM)"],
  ["hh_exp_mean_parlimen", "Mean spending (RM)"], ["poverty_abs_parlimen", "Poverty (%)"], ["gini_parlimen", "Gini"],
].map(([id, label]) => ({ id, label }));
const LIMITS = `<p class="soon">Published for constituencies: population, labour force, household income, spending, poverty and inequality. GDP, births and deaths, schools, crime and crops are not published at this level. All years use the current boundaries (2015 for Sabah, 2017 for Sarawak, 2018 for Peninsular Malaysia). Labour and household figures come from surveys, so small differences between seats, or from one year to the next, may not be meaningful.</p>`;

export default {
  id: "constituencies", title: "Constituencies",
  async render(main, ctx, [want]) {
    main.innerHTML = `<div id="c"><h2 class="h">Parliamentary constituencies</h2><p class="empty">Loading constituency data…</p></div>`;
    const root = main.querySelector("#c");
    const ok = await ctx.local("parlimen");
    const keys = ok ? [...ctx.byKey.keys()].filter(k => k.startsWith("pop_parlimen|")).map(k => k.slice("pop_parlimen|".length)) : [];
    if (!keys.length) { root.innerHTML = `<h2 class="h">Parliamentary constituencies</h2><p class="empty">Constituency data could not be loaded. Reload the page to try again.</p>`; return; }
    const seats = keys.map(key => { const [state, name] = key.split("|"); return { key, state, name, href: "#constituencies/" + encodeURIComponent(name) }; })
      .sort((a, b) => a.name.localeCompare(b.name));
    const seat = want && seats.find(s => s.name === want || s.name.split(" ")[0] === want);
    seat ? one(root, ctx, seats, seat) : all(root, ctx, seats);
  },
};

function chooser(seats, current) {
  const states = [...new Set(seats.map(s => s.state))].sort();
  return `<div class="controls"><label>Go to a seat <select id="goto"><option value="">choose</option>${states.map(st => `<optgroup label="${st}">${
    seats.filter(s => s.state === st).map(s => `<option value="${s.href}"${s === current ? " selected" : ""}>${s.name}</option>`).join("")}</optgroup>`).join("")}</select></label></div>`;
}
const wire = root => { root.querySelector("#goto").onchange = e => { if (e.target.value) location.hash = e.target.value; }; };

function all(root, ctx, seats) {
  const states = [...new Set(seats.map(s => s.state))].sort();
  const top = (id, dir) => seats.map(s => ({ s, p: ctx.latest(id, s.key) })).filter(d => d.p).sort((a, b) => dir * (a.p.value - b.p.value))[0];
  const f = (id, dir, label, pre = "", suf = "") => { const d = top(id, dir); return d ? tile(pre + ctx.fmt(d.p.value, ctx.ind[id].unit) + suf, `${label}: <a href="${d.s.href}">${d.s.name}</a><br><small>${d.p.label}</small>`) : ""; };
  root.innerHTML = `<h2 class="h">Parliamentary constituencies</h2>
    <p class="lede">Population, jobs, household income, poverty and inequality in Malaysia's ${seats.length} parliamentary constituencies. Pick a seat to compare it with its state.</p>
    ${chooser(seats)}
    <div class="tiles">${f("hh_income_median_parlimen", -1, "highest median household income a month", "RM")}${f("hh_income_median_parlimen", 1, "lowest median household income a month", "RM")}${
      f("poverty_abs_parlimen", -1, "highest absolute poverty", "", "%")}${f("lfs_u_parlimen", -1, "highest unemployment", "", "%")}${f("pop_parlimen", -1, "largest population, thousand")}${f("pop_parlimen", 1, "smallest population, thousand")}</div>
    <h2 class="h">Compare seats</h2><div id="rank"></div>
    <h2 class="h">All ${seats.length} seats</h2><div id="tab"></div>${LIMITS}`;
  wire(root);
  ranking(ctx, root.querySelector("#rank"), { choices: CHOICES, states, noun: "seats", placesOf: st => seats.filter(s => !st || s.state === st) });
  placeTable(ctx, root.querySelector("#tab"), { title: "Constituency table <small>latest year for each measure</small>", first: "Seat", extraCols: ["State"], cols: COLS,
    places: seats.map(s => ({ ...s, extra: [s.state] })), search: "Filter by seat or state…", file: "constituencies" });
}

function one(root, ctx, seats, s) {
  const rank = id => {
    const v = seats.map(x => ({ x, p: ctx.latest(id, x.key) })).filter(d => d.p).sort((a, b) => b.p.value - a.p.value);
    return `${v.findIndex(d => d.x === s) + 1} of ${v.length}`;
  };
  const t = (id, label, pre = "", suf = "") => { const p = ctx.latest(id, s.key); return p ? tile(pre + ctx.fmt(p.value, ctx.ind[id].unit) + suf, `${label}<br><small>${p.label} · rank ${rank(id)}, highest first</small>`) : ""; };
  root.innerHTML = `<p class="crumb"><a href="#constituencies">Constituencies</a> › <a href="#profiles/${encodeURIComponent(s.state)}">${s.state}</a> › ${s.name}</p>
    <h2 class="h">${s.name} <small>${s.state}</small></h2>${chooser(seats, s)}
    <div class="tiles">${t("pop_parlimen", "population, thousand")}${t("lfs_u_parlimen", "unemployment rate", "", "%")}${t("lfs_p_parlimen", "labour force participation", "", "%")}${t("hh_income_median_parlimen", "median household income a month", "RM")}${
      t("hh_exp_mean_parlimen", "mean household spending a month", "RM")}${t("poverty_abs_parlimen", "households in absolute poverty", "", "%")}${t("gini_parlimen", "Gini coefficient")}${t("pop_noncit_share_parlimen", "non-citizens in the population", "", "%")}</div>
    <div class="grid" id="g"></div><h2 class="h">Among the seats of ${s.state}</h2><div id="rank"></div>${LIMITS}`;
  wire(root);
  const g = root.querySelector("#g"), me = s.name.replace(/^P\.\d+ /, "");
  const vs = (title, id, stateId, opt = {}) => compare(ctx, g, { title: `${title}, ${me}`, items: [{ name: me, id, geo: s.key }, { name: s.state, id: stateId, geo: s.state }], ...opt });
  vs("Median household income", "hh_income_median_parlimen", "hh_income_median_state", { subtitle: "RM a month, not adjusted for inflation", zero: false });
  vs("Unemployment", "lfs_u_parlimen", "lfs_u_state_a");
  vs("Absolute poverty", "poverty_abs_parlimen", "poverty_abs_state");
  vs("Labour force participation", "lfs_p_parlimen", "lfs_p_state_a", { zero: false });
  vs("Inequality (Gini)", "gini_parlimen", "gini_state", { zero: false });
  ctx.line(g, { title: `Population, ${me}`, ids: ["pop_parlimen"], geos: [s.key], zero: false, note: "2020 is from the census; later years are DOSM estimates." });
  ranking(ctx, root.querySelector("#rank"), { title: s.state, choices: CHOICES, highlight: s.key, noun: "seats", placesOf: () => seats.filter(x => x.state === s.state) });
}
