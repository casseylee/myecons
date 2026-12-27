// State & district profiles. #profiles shows the state chooser and comparisons;
// #profiles/<State> shows one state with its districts; #profiles/<State>/<District> one district.
import { placeTable, ranking, compare, tile as box } from "../places.js";

const DISTRICT_CHOICES = [
  { id: "hh_income_median_district", label: "Median household income" },
  { id: "poverty_abs_district", label: "Absolute poverty" },
  { id: "lfs_u_district", label: "Unemployment rate" },
  { id: "lfs_p_district", label: "Labour force participation" },
  { id: "gdppc_district", label: "Real GDP per head", note: "Output is counted where it is produced, so it can far exceed residents' income. 2020 was a pandemic year. Kuala Lumpur includes Putrajaya." },
  { id: "gdp_district", label: "Real GDP", note: "Kuala Lumpur includes Putrajaya." },
  { id: "share_district_mfg", label: "Manufacturing share of GDP", note: "Districts whose manufacturing output is below RM5 million are not published." },
  { id: "pop_district", label: "Population" },
  { id: "pop65_share_district", label: "Share of people aged 65 and over" },
  { id: "birth_rate_district", label: "Birth rate" },
  { id: "death_rate_district", label: "Death rate", note: "Not adjusted for age: districts with older residents have higher rates." },
  { id: "life_exp_district", label: "Life expectancy at birth" },
  { id: "water_district", label: "Households with piped water" },
  { id: "gini_district", label: "Inequality (Gini)" },
  { id: "crop_area_district", label: "Crop area", note: "Excludes paddy, flowers, oil palm and rubber." },
];
const DISTRICT_COLS = [
  ["pop_district", "Population (’000)"], ["gdp_district", "Real GDP (RM m)"], ["gdppc_district", "GDP per head (RM)"], ["lfs_u_district", "Unemployment (%)"], ["hh_income_median_district", "Median income (RM)"],
  ["hh_income_mean_district", "Mean income (RM)"], ["poverty_abs_district", "Poverty (%)"], ["gini_district", "Gini"], ["birth_rate_district", "Births per 1,000"], ["life_exp_district", "Life expectancy"],
].map(([id, label]) => ({ id, label }));
const SECTORS = ["agr", "min", "mfg", "con", "srv"], SECTOR_NAMES = ["Agriculture", "Mining", "Manufacturing", "Construction", "Services"];
const BOUNDARIES = "New districts have been created over time (13 in Sabah, Sarawak, Kelantan and Perak around 2020–21, 6 in Sabah and Sarawak from 2025), and the districts they were carved from shrink at that point.";
const link = (state, d) => `#profiles/${encodeURIComponent(state)}/${encodeURIComponent(d)}`;
const districtsOf = (ctx, state) => (ctx.geo.districts[state] || []).map(d => ({ key: state + "|" + d, name: d, state, href: link(state, d) }));
// Places that have data for an indicator, for police and education districts, which are not administrative districts.
const unitsOf = (ctx, id, state) => [...ctx.byKey.keys()].filter(k => k.startsWith(`${id}|${state}|`)).map(k => ({ key: k.slice(id.length + 1), name: k.split("|")[2] })).sort((a, b) => a.name.localeCompare(b.name));

export default {
  id: "profiles", title: "States & districts",
  async render(main, ctx, [state, district]) {
    const states = ctx.geo.states;
    if (!states.length) {
      main.innerHTML = `<h2 class="h">States & districts</h2><p class="empty">State and district profiles appear after the first data refresh.</p>`;
      return;
    }
    const chips = states.map(s => `<a class="chip ${s === state ? "on" : ""}" href="#profiles/${encodeURIComponent(s)}">${s}</a>`).join("");
    if (!state || !states.includes(state)) {
      main.innerHTML = `<h2 class="h">States & districts</h2>
        <p class="lede">Pick a state or federal territory to see its output, jobs, people, household income, schools, crime and farming, down to district level. For parliamentary seats, see <a href="#constituencies">Constituencies</a>.</p>
        <p class="chips">${chips}</p><div class="grid" id="g"></div>
        <h2 class="h">Compare districts <small>across Malaysia</small></h2><div id="dr"><p class="empty">Loading district data…</p></div>`;
      const g = main.querySelector("#g");
      ctx.bars(g, { title: "Median household income by state", id: "hh_income_median_state", geos: states });
      ctx.bars(g, { title: "Absolute poverty by state", id: "poverty_abs_state", geos: states });
      ctx.bars(g, { title: "Real GDP growth by state", id: "gdp_state_real_yoy", geos: states, subtitle: "% on the previous year, latest year" });
      ctx.bars(g, { title: "Income inequality by state", id: "gini_state", geos: states });
      ctx.bars(g, { title: "Unemployment by state", id: "lfs_u_state_q", geos: states, subtitle: "% of labour force, latest quarter" });
      ctx.line(g, { title: "Unemployment rates: are states moving together?", ids: ["lfs_u_range_q", "lfs_u_dispersion_q"], names: ["Highest minus lowest state", "Standard deviation across states"], subtitle: "percentage points", note: "Computed by MyEcons from DOSM quarterly Labour Force Survey." });
      ctx.bars(g, { title: "Population by state", id: "pop_state", geos: states });
      ctx.bars(g, { title: "Share of people aged 65 and over", id: "pop65_share_state", geos: states });
      ctx.bars(g, { title: "Life expectancy at birth", id: "life_exp_state", geos: states });
      ctx.bars(g, { title: "Recorded crime by state", id: "crime_rate_state", geos: states, note: "Labuan is counted under Sabah and Putrajaya under Kuala Lumpur." });
      ctx.bars(g, { title: "Where bank lending goes", id: "bnm_loans_state_share_m", geos: states, note: "Loans outstanding by location of the borrower." });
      const dr = main.querySelector("#dr");
      if (!await ctx.local("district")) { dr.innerHTML = `<p class="empty">District data could not be loaded. Reload the page to try again.</p>`; return; }
      dr.innerHTML = "";
      ranking(ctx, dr, { choices: DISTRICT_CHOICES, states, placesOf: st => (st ? [st] : states).flatMap(s => districtsOf(ctx, s)) });
      placeTable(ctx, dr, { title: "All districts <small>latest year for each measure</small>", places: states.flatMap(s => districtsOf(ctx, s)).map(p => ({ ...p, extra: [p.state] })),
        extraCols: ["State"], cols: DISTRICT_COLS, search: "Filter by district or state…", note: BOUNDARIES, file: "districts" });
      return;
    }
    if (district && (ctx.geo.districts[state] || []).includes(district)) return oneDistrict(main, ctx, state, district);
    main.innerHTML = `<p class="crumb"><a href="#profiles">States & districts</a> › ${state}</p>
      <h2 class="h">${state}</h2><p class="chips">${chips}</p>
      <div class="tiles" id="t"></div><div class="grid" id="g"></div>
      <h2 class="h">People</h2><div class="grid" id="people"></div>
      <h2 class="h">Schools</h2><div class="grid" id="edu"></div>
      <h2 class="h">Crime</h2><div class="grid" id="crime"></div>
      <h2 class="h">Farming</h2><div class="grid" id="farm"></div>
      <h2 class="h">Districts of ${state}</h2><div id="d"><p class="empty">Loading district data…</p></div>`;
    const tile = (id, l, pre = "", suf = "") => { const p = ctx.latest(id, state); return `<div class="tile"><b>${p ? pre + ctx.fmt(p.value, ctx.ind[id].unit) + suf : "–"}</b><span>${l}${p ? `<br><small>${p.label}</small>` : ""}</span></div>`; };
    main.querySelector("#t").innerHTML = tile("gdp_state_real_yoy", "real GDP growth", "", "%") + tile("gdppc_state_real", "real GDP per head", "RM") + tile("hh_income_median_state", "median household income a month", "RM") + tile("poverty_abs_state", "households in absolute poverty", "", "%") + tile("gini_state", "Gini coefficient") + tile("bnm_loans_state_share_m", "share of Malaysia's bank loans", "", "%") + tile("lfs_u_state_q", "unemployment rate", "", "%") + tile("inc_b40_max_state", "B40 threshold a month", "RM") + tile("pop_state", "population, thousand") + tile("life_exp_state", "life expectancy at birth, years");
    const g = main.querySelector("#g");
    ctx.line(g, { title: `Real GDP, ${state}`, ids: ["gdp_state_real"], geos: [state] });
    ctx.line(g, { title: `What ${state} produces`, ids: ["share_state_agr", "share_state_min", "share_state_mfg", "share_state_con", "share_state_srv"], geos: [state], names: ["Agriculture", "Mining", "Manufacturing", "Construction", "Services"], subtitle: "% of state real GDP", note: "Computed by MyEcons from DOSM state GDP." });
    ctx.line(g, { title: `Real GDP per head, ${state}`, ids: ["gdppc_state_real"], geos: [state], subtitle: "RM, 2015 prices", zero: false, note: "Population was reset to the census in 2020, so the change from 2019 to 2020 is partly a break in the data." });
    ctx.line(g, { title: `Labour market, ${state}`, ids: ["lfs_u_state_q"], geos: [state], subtitle: "unemployment rate, %, quarterly" });
    ctx.line(g, { title: `Jobs, ${state}`, ids: ["lfs_emp_state_q"], geos: [state], subtitle: "employed persons, thousand", zero: false });
    ctx.line(g, { title: `Household income, ${state}`, ids: ["hh_income_mean_state", "hh_income_median_state"], geos: [state], names: ["Mean", "Median"], subtitle: "RM a month" });
    ctx.line(g, { title: `Unemployment since 1982, ${state}`, ids: ["lfs_u_state_a"], geos: [state], subtitle: "% of labour force, annual" });
    ctx.line(g, { title: `Labour force participation, ${state}`, ids: ["lfs_p_state_a"], geos: [state], zero: false });

    const q = id => main.querySelector(id);
    const people = q("#people"), edu = q("#edu"), crime = q("#crime"), farm = q("#farm"), d = q("#d");
    const early = { Selangor: "Includes Kuala Lumpur before 1980 and Putrajaya before 2010.", Sabah: "Includes Labuan before 1991." }[state] || "";
    ctx.line(people, { title: `Population, ${state}`, ids: ["pop_state"], geos: [state], note: (early + " Census years are 1970, 1980, 1991, 2000, 2010 and 2020; other years are estimates, so the line can step at a census.").trim() });
    ctx.line(people, { title: `Ageing, ${state}`, ids: ["pop65_share_state"], geos: [state], subtitle: "people aged 65 and over, % of population" });
    ctx.line(people, { title: `Births and deaths, ${state}`, ids: ["birth_rate_state", "death_rate_state"], geos: [state], names: ["Births", "Deaths"], subtitle: "per 1,000 people" });
    ctx.line(people, { title: `Life expectancy, ${state}`, ids: ["life_exp_state"], geos: [state], subtitle: "years at birth", zero: false });
    ctx.line(people, { title: `Households with piped water, ${state}`, ids: ["water_state"], geos: [state], zero: false });
    ctx.line(edu, { title: `Pupils in government schools, ${state}`, ids: ["students_state"], geos: [state], subtitle: "primary, secondary and Form 6", zero: false });
    ctx.line(edu, { title: `Pupils per teacher, ${state}`, ids: ["pupils_per_teacher_state"], geos: [state], zero: false });
    ctx.line(edu, { title: `School completion, ${state}`, ids: ["completion_primary_state", "completion_secondary_lower_state", "completion_secondary_upper_state"], geos: [state], names: ["Primary", "Lower secondary", "Upper secondary"], subtitle: "% of the cohort that started the stage", zero: false, note: "Can exceed 100% when pupils repeat a year or move between states." });
    const PDRM = { "W.P. Labuan": "Police figures count Labuan under Sabah.", "W.P. Putrajaya": "Police figures count Putrajaya under Kuala Lumpur." }[state];
    if (PDRM) crime.innerHTML = `<p class="empty">${PDRM}</p>`;
    else {
      const incl = { Sabah: " Includes Labuan.", "W.P. Kuala Lumpur": " Includes Putrajaya." }[state] || "";
      ctx.line(crime, { title: `Crimes, ${state}`, ids: ["crime_property_state", "crime_assault_state"], geos: [state], names: ["Property", "Violent"], subtitle: "number a year", note: "Unreported crime is not included." + incl });
      ctx.line(crime, { title: `Crime rate, ${state}`, ids: ["crime_rate_state"], geos: [state], note: incl.trim() });
    }
    if (ctx.latest("crop_area_state", state)?.value) {
      const crops = ["paddy", "fruit", "veg", "industrial", "cash"], names = ["Paddy", "Fruit", "Vegetables", "Industrial crops", "Cash crops"];
      ctx.line(farm, { title: `Planted area, ${state}`, ids: crops.map(c => `crop_area_${c}_state`), geos: [state], names, subtitle: "hectares", note: "Industrial crops include coconut, coffee, tea and sago. Oil palm and rubber are not in this dataset." });
      ctx.line(farm, { title: `Crop production, ${state}`, ids: crops.map(c => `crop_prod_${c}_state`), geos: [state], names, subtitle: "tonnes" });
    } else farm.innerHTML = `<p class="empty">No crop farming is recorded for ${state}.</p>`;

    if (!await ctx.local("district")) { d.innerHTML = `<p class="empty">District data could not be loaded. Reload the page to try again.</p>`; return; }
    d.innerHTML = "";
    const places = districtsOf(ctx, state);
    if (places.length < 2) {
      d.innerHTML = `<p class="soon">${state} is not divided into administrative districts.</p>`;
    } else {
      placeTable(ctx, d, { title: "District table <small>latest year for each measure; pick a district for its own page</small>", places, cols: DISTRICT_COLS, note: BOUNDARIES, file: "districts_" + state.replace(/\W+/g, "_") });
      ranking(ctx, d, { title: state, choices: DISTRICT_CHOICES, placesOf: () => places });
    }
    const other = (h, note, choices) => {
      const has = choices.filter(c => unitsOf(ctx, c.id, state).length > 1);
      if (!has.length) return;
      const s = document.createElement("div");
      s.innerHTML = `<h2 class="h">${h}</h2><p class="lede">${note}</p>`;
      d.appendChild(s);
      ranking(ctx, s, { title: state, choices: has, placesOf: () => [...new Map(has.flatMap(c => unitsOf(ctx, c.id, state)).map(u => [u.key, u])).values()] });
    };
    other("Schools by district", "Pupils, teachers and completion rates follow the Ministry of Education's District Education Offices, some of which cover two districts or part of one.", [
      { id: "pupils_per_teacher_district", label: "Pupils per teacher" }, { id: "students_district", label: "Pupils" }, { id: "teachers_district", label: "Teachers" },
      { id: "schools_pri_district", label: "Primary schools" }, { id: "schools_sec_district", label: "Secondary schools" },
      { id: "completion_secondary_upper_district", label: "Upper secondary completion", note: "Can exceed 100% when pupils repeat a year or move between districts." },
      { id: "completion_primary_district", label: "Primary completion", note: "Can exceed 100% when pupils repeat a year or move between districts." }]);
    other("Crime by police district", "Police districts are not the same as administrative districts, even where the names match, so these counts are not divided by population.", [
      { id: "crime_district", label: "All recorded crimes" }, { id: "crime_property_district", label: "Property crimes" }, { id: "crime_assault_district", label: "Violent crimes" }]);
  },
};

async function oneDistrict(main, ctx, state, name) {
  main.innerHTML = `<p class="crumb"><a href="#profiles">States & districts</a> › <a href="#profiles/${encodeURIComponent(state)}">${state}</a> › ${name}</p>
    <h2 class="h">${name} <small>${state}</small></h2>
    <p class="chips">${districtsOf(ctx, state).map(p => `<a class="chip ${p.name === name ? "on" : ""}" href="${p.href}">${p.name}</a>`).join("")}</p>
    <div class="tiles" id="t"><p class="empty">Loading district data…</p></div><div class="grid" id="g"></div><p class="soon" id="n"></p>`;
  const t = main.querySelector("#t"), g = main.querySelector("#g"), n = main.querySelector("#n");
  if (!await ctx.local("district")) { t.innerHTML = `<p class="empty">District data could not be loaded. Reload the page to try again.</p>`; return; }
  const geo = state + "|" + name, one = { geos: [geo] };
  const tl = (id, label, pre = "", suf = "") => { const p = ctx.latest(id, geo); return p ? box(pre + ctx.fmt(p.value, ctx.ind[id].unit) + suf, `${label}<br><small>${p.label}</small>`) : ""; };
  t.innerHTML = tl("pop_district", "population, thousand") + tl("gdp_district", "real GDP", "RM", " m") + tl("gdppc_district", "real GDP per head", "RM") + tl("lfs_u_district", "unemployment rate", "", "%") + tl("hh_income_median_district", "median household income a month", "RM")
    + tl("hh_exp_mean_district", "mean household spending a month", "RM") + tl("poverty_abs_district", "households in absolute poverty", "", "%") + tl("life_exp_district", "life expectancy at birth, years");
  const has = id => ctx.get(id, geo).length;
  const vs = (title, id, stateId, opt = {}) => has(id) && compare(ctx, g, { title: `${title}, ${name}`, items: [{ name, id, geo }, { name: state === name ? "State" : state, id: stateId, geo: state }], ...opt });
  if (has("gdp_district")) ctx.line(g, { title: `Real GDP, ${name}`, ids: ["gdp_district"], ...one, note: name === "W.P. Kuala Lumpur" ? "Includes Putrajaya." : "" });
  const sec = SECTORS.map((s, i) => [`share_district_${s}`, SECTOR_NAMES[i]]).filter(([id]) => has(id));
  if (sec.length) ctx.line(g, { title: `What ${name} produces`, ids: sec.map(s => s[0]), ...one, names: sec.map(s => s[1]), subtitle: "% of district real GDP", note: "Sectors worth less than RM5 million a year are not published." });
  vs("Unemployment", "lfs_u_district", "lfs_u_state_a");
  vs("Labour force participation", "lfs_p_district", "lfs_p_state_a", { zero: false });
  vs("Median household income", "hh_income_median_district", "hh_income_median_state", { subtitle: "RM a month, not adjusted for inflation", zero: false });
  vs("Absolute poverty", "poverty_abs_district", "poverty_abs_state");
  if (has("pop_district")) ctx.line(g, { title: `Population, ${name}`, ids: ["pop_district"], ...one, zero: false, note: "2020 is from the census; later years are DOSM estimates." });
  vs("People aged 65 and over", "pop65_share_district", "pop65_share_state", { zero: false });
  vs("Birth rate", "birth_rate_district", "birth_rate_state", { zero: false });
  vs("Death rate", "death_rate_district", "death_rate_state", { zero: false, note: "Not adjusted for age." });
  vs("Households with piped water", "water_district", "water_state", { zero: false });
  const crops = [["fruit", "Fruit"], ["veg", "Vegetables"], ["industrial", "Industrial crops"], ["cash", "Cash crops"]].filter(([c]) => ctx.get(`crop_area_${c}_district`, geo).some(p => p.value > 0));
  if (crops.length) ctx.line(g, { title: `Planted area, ${name}`, ids: crops.map(([c]) => `crop_area_${c}_district`), ...one, names: crops.map(c => c[1]), subtitle: "hectares", note: "Excludes paddy, flowers, oil palm and rubber." });
  n.innerHTML = `${BOUNDARIES} District labour and household figures come from surveys, so small yearly changes may not be meaningful. Crime and schools are on the <a href="#profiles/${encodeURIComponent(state)}">${state} page</a>, because police and education districts do not always match administrative ones.`;
}
