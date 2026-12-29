// Federal general elections, 1955 to 2022: seats, vote shares and turnout for Malaysia or one
// state, and the 2022 result set against income, poverty and jobs in the same 222 seats.
// Data: data/elections/, built by scripts/build_elections.py from the Malaysian Election Corpus.
import { placeTable, tile } from "../places.js";
import { COALITIONS, PARTIES } from "../election-names.js";

const COLOR = { BN: "var(--s1)", PH: "var(--s8)", PN: "var(--s3)", BORNEO: "var(--s4)", OTHER: "var(--s5)", NONE: "var(--none)" };
const PARTY_COLOR = { UMNO: "var(--s1)", PAS: "var(--s3)", DAP: "var(--s8)", PKR: "var(--s4)" };
const SRC = "Source: Malaysian Election Corpus (MECo).";
const PENINSULA = s => !["Sabah", "Sarawak", "W.P. Labuan"].includes(s);
const REGIONS = [["all seats", () => true], ["Peninsular Malaysia", PENINSULA], ["Sabah and Labuan", s => s === "Sabah" || s === "W.P. Labuan"], ["Sarawak", s => s === "Sarawak"]];
const YS = [
  { id: "turnout", label: "Turnout", unit: "% of registered voters" },
  { id: "share_bn", label: "BN vote share", unit: "% of valid votes", who: "BN" },
  { id: "share_ph", label: "PH vote share", unit: "% of valid votes", who: "PH" },
  { id: "share_pn", label: "PN vote share", unit: "% of valid votes", who: "PN" },
];
const XS = [
  ["hh_income_median_parlimen", "Median household income"], ["poverty_abs_parlimen", "Absolute poverty"], ["lfs_u_parlimen", "Unemployment rate"],
  ["lfs_p_parlimen", "Labour force participation"], ["gini_parlimen", "Inequality (Gini)"],
].map(([id, label]) => ({ id, label }));
const winBloc = r => ({ BN: "BN", PH: "PH", PN: "PN", GPS: "BORNEO", GRS: "BORNEO", "": "NONE" })[r.winner_coalition] || "OTHER";
const options = list => list.map((t, i) => `<option value="${i}">${t}</option>`).join("");
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;

function corr(x, y) {
  const mx = mean(x), my = mean(y);
  let xy = 0, xx = 0, yy = 0;
  x.forEach((v, i) => { xy += (v - mx) * (y[i] - my); xx += (v - mx) ** 2; yy += (y[i] - my) ** 2; });
  return { r: xx && yy ? xy / Math.sqrt(xx * yy) : NaN, b: xx ? xy / xx : NaN, a: xx ? my - mx * xy / xx : NaN };
}
// The same after taking away each state's average, so only differences between seats of one state count.
function corrWithin(d) {
  const by = {};
  d.forEach(p => (by[p.state] = by[p.state] || []).push(p));
  const g = Object.values(by).filter(v => v.length > 1);
  if (!g.length) return NaN;
  const x = [], y = [];
  g.forEach(v => { const mx = mean(v.map(p => p.x)), my = mean(v.map(p => p.y)); v.forEach(p => { x.push(p.x - mx); y.push(p.y - my); }); });
  return corr(x, y).r;
}

export default {
  id: "elections", title: "Elections",
  async render(main, ctx) {
    main.innerHTML = `<div id="e"><h2 class="h">Federal elections</h2><p class="empty">Loading election results…</p></div>`;
    const root = main.querySelector("#e");
    const [D, seats, local] = await Promise.all([ctx.elections("federal.json"), ctx.elections("federal_2022_seats.csv"), ctx.local("parlimen")]);
    if (!root.isConnected) return; // the reader moved to another tab meanwhile
    if (!D) { root.innerHTML = `<h2 class="h">Federal elections</h2><p class="empty">Election results could not be loaded. Reload the page to try again.</p>`; return; }
    const M = D.geo.Malaysia, now = M[M.length - 1], first = M[0], last = D.elections[D.elections.length - 1];
    const lead = Object.entries(now.seats).filter(([k]) => k !== "NONE" && k !== "BORNEO").sort((a, b) => b[1] - a[1])[0];
    const f = v => ctx.fmt(v);
    root.innerHTML = `<h2 class="h">Federal elections</h2>
      <p class="lede">Seats, votes and turnout in Malaysia's ${M.length} general elections for the federal parliament, ${first.year} to ${now.year}, and how the 2022 result lines up with incomes, poverty and jobs in the same constituencies.</p>
      <div class="tiles">${tile(`${lead[1]} of ${now.n}`, `seats won by ${lead[0]}, the largest coalition<br><small>${now.year}</small>`)}${tile(f(now.votes[lead[0]]) + "%", `of valid votes went to ${lead[0]}<br><small>${now.year}</small>`)}${
        tile(f(now.turnout) + "%", `turnout<br><small>${now.year}; ${f(M[M.length - 2].turnout)}% in ${M[M.length - 2].year}</small>`)}${tile(f(now.voters), `registered voters<br><small>${now.year}; ${f(M[M.length - 2].voters)} in ${M[M.length - 2].year}</small>`)}${
        tile(f(last.largest / last.smallest) + " times", `as many voters in the largest seat as in the smallest<br><small>${now.year}</small>`)}</div>
      <h2 class="h">Results since ${first.year}</h2>
      <div class="controls"><label>Show <select id="place">${Object.keys(D.geo).sort((a, b) => (b === "Malaysia") - (a === "Malaysia") || a.localeCompare(b)).map(g => `<option>${g}</option>`).join("")}</select></label><button type="button" id="abbr">What do the abbreviations mean?</button></div>
      <div class="grid" id="hist"></div>
      <h2 class="h" id="names">Coalitions and parties <small>what the abbreviations mean</small></h2>${names()}
      <h2 class="h">Votes and seats <small>Malaysia</small></h2><div class="grid" id="bias"></div>
      <h2 class="h">The 2022 result and the local economy</h2>
      <p class="lede">Each dot is one constituency. The patterns are between places. They do not show how richer or poorer people voted, or that one thing caused the other.</p>
      <div id="eco"></div>
      <h2 class="h">All seats in 2022</h2><div id="tab"></div>
      <p class="soon">Vote shares are shares of valid votes, so a seat won without a contest counts as a seat but adds no votes. This matters most in 1974, when 47 of 154 seats were uncontested. Turnout covers contested seats only. The 1955 election was for the Federation of Malaya before independence. Sabah and Sarawak first voted for the federal parliament in 1969–70. Seats were redrawn several times, so seats with the same name or number are not comparable across elections. By-elections are not included, so the 2022 table shows who won then, not who holds the seat now.</p>`;

    const pick = root.querySelector("#place");
    pick.onchange = () => history_(ctx, root.querySelector("#hist"), D, pick.value);
    pick.onchange();
    root.querySelector("#abbr").onclick = () => { const t = root.querySelector("#names"); scrollTo(0, t.getBoundingClientRect().top + scrollY - document.querySelector("header.top").offsetHeight - 8); };
    bias(ctx, root.querySelector("#bias"), D);
    const eco = root.querySelector("#eco");
    if (!seats.length) { eco.innerHTML = root.querySelector("#tab").innerHTML = `<p class="empty">The 2022 seat results could not be loaded.</p>`; return; }
    const rows = seats.map(r => ({ ...r, key: r.state + "|" + r.seat }));
    if (local) economy(ctx, eco, rows, D.blocs); else eco.innerHTML = `<p class="empty">Constituency data could not be loaded.</p>`;
    table(ctx, root.querySelector("#tab"), rows, local);
  },
};

function names() {
  const row = r => `<tr>${r.map((v, i) => i ? `<td>${v || "–"}</td>` : `<td><strong>${v}</strong></td>`).join("")}</tr>`;
  return `<div class="card"><h3>Coalitions</h3><div class="names"><table><thead><tr><th>Short</th><th>Name</th><th>In English</th><th>Federal elections</th><th>Parties</th></tr></thead><tbody>${
    COALITIONS.map(([group, rows]) => `<tr><th colspan="5">${group}</th></tr>${rows.map(row).join("")}`).join("")}</tbody></table></div>
    <details><summary>Party abbreviations (${PARTIES.length})</summary><div class="names"><table><thead><tr><th>Short</th><th>Name</th><th>In English</th></tr></thead><tbody>${PARTIES.map(row).join("")}</tbody></table></div></details>
    <p class="note">“No coalition” means independents and parties standing outside any coalition. Elections and main parties are those recorded in the Malaysian Election Corpus (MECo).</p></div>`;
}

function history_(ctx, g, D, place) {
  g.innerHTML = "";
  const R = D.geo[place], cats = R.map(r => String(r.year)), at = place === "Malaysia" ? "" : `, ${place}`;
  const used = D.blocs.filter(b => R.some(r => r.seats[b.id] || r.votes[b.id]));
  const parts = m => used.map(b => ({ name: b.name, color: COLOR[b.id], values: R.map(r => r[m][b.id] ?? 0) }));
  const group = "Alliance / BN and BA / PR / PH join each coalition with its successors. PAS was in BN in 1974, later in BA and PR, then in PN from 2020. GPS parties were part of BN until 2018.";
  ctx.stackedBars(ctx.card(g, { title: `Seats won${at}`, subtitle: "Number of seats, by coalition", note: `${group} ${SRC}` }), cats, parts("seats"), { unit: "seats", file: `seats_${place}` });
  const unc = R.filter(r => r.uncontested).map(r => `${r.uncontested} in ${r.year}`);
  ctx.stackedBars(ctx.card(g, { title: `Votes won${at}`, subtitle: "% of valid votes, by coalition", note: `${unc.length ? `Uncontested seats, which add no votes: ${unc.join(", ")}. ` : ""}${SRC}` }), cats, parts("votes"), { unit: "% of valid votes", max: 100, file: `votes_${place}` });
  const pts = get => R.map(r => ({ x: r.year, label: String(r.year), value: get(r) })).filter(p => p.value != null);
  ctx.lineChart(ctx.card(g, { title: `Turnout${at}`, subtitle: "Ballots issued, % of registered voters in contested seats", note: `Automatic registration and voting at 18 began in December 2021, which enlarged the roll for 2022, so turnout then is not directly comparable. ${SRC}` }),
    [{ name: "Turnout", points: pts(r => r.turnout) }], { unit: "% of registered voters", zero: false, file: `turnout_${place}` });
  ctx.lineChart(ctx.card(g, { title: `Votes for four main parties${at}`, subtitle: "% of valid votes", note: `PKR includes its forerunner PKN in 1999. Parties contest only some seats, so a share also reflects how many seats a party stood in. ${SRC}` }),
    ["UMNO", "PAS", "DAP", "PKR"].map(p => ({ name: p, color: PARTY_COLOR[p], points: pts(r => r.parties[p]?.[1]) })), { unit: "% of valid votes", file: `party_votes_${place}` });
}

function bias(ctx, g, D) {
  const M = D.geo.Malaysia, line = (name, get, color) => ({ name, color, points: M.map((r, i) => ({ x: r.year, label: String(r.year), value: get(r, D.elections[i]) })) });
  ctx.lineChart(ctx.card(g, { title: "Alliance / BN: share of seats and of votes", subtitle: "%", note: `When the seat line is above the vote line, the coalition won more seats than its votes alone would give. Uncontested seats add to this gap. ${SRC}` }),
    [line("Seats", r => 100 * (r.seats.BN || 0) / r.n, "var(--s1)"), line("Votes", r => r.votes.BN || 0, "var(--s2)")], { unit: "%", file: "bn_seats_votes" });
  ctx.lineChart(ctx.card(g, { title: "How evenly voters are spread across seats", subtitle: "% of all registered voters who are in the smaller half of the seats", note: `50% would mean seats of equal size. The lower the figure, the more a vote in a small seat counts compared with one in a large seat. ${SRC} MyEcons calculation.` }),
    [line("Voters in the smaller half of seats", (r, e) => e.small_half)], { unit: "% of registered voters", zero: false, file: "voters_smaller_half" });
}

function economy(ctx, el, rows, blocs) {
  el.innerHTML = `<div class="controls"><label>Compare <select id="ey">${options(YS.map(y => y.label))}</select></label><label>with <select id="ex">${options(XS.map(x => x.label))}</select></label><label>in <select id="er">${options(REGIONS.map(r => r[0]))}</select></label></div><p id="say"></p><div class="grid" id="eg"></div>`;
  const q = s => el.querySelector(s), g = q("#eg");
  const x2022 = (id, key) => ctx.get(id, key).find(p => p.label === "2022")?.value;
  const draw = () => {
    g.innerHTML = "";
    const y = YS[+q("#ey").value], x = XS[+q("#ex").value], [place, inPlace] = REGIONS[+q("#er").value];
    const unit = ctx.ind[x.id].unit;
    const here = rows.filter(r => inPlace(r.state)).map(r => ({ r, state: r.state, label: r.seat, x: x2022(x.id, r.key), y: r[y.id] === "" ? null : +r[y.id], bloc: winBloc(r) })).filter(d => d.x != null);
    const d = here.filter(p => p.y != null), { r, a, b } = d.length > 9 ? corr(d.map(p => p.x), d.map(p => p.y)) : { r: NaN }, w = d.length > 9 ? corrWithin(d) : NaN;
    const low = y.label[0].toLowerCase() === "t" ? "turnout" : y.label, xl = x.label.toLowerCase().replace("(gini)", "(Gini)");
    const oneState = new Set(d.map(p => p.state)).size < 2, num = v => v.toFixed(2).replace("-", "−");
    q("#say").innerHTML = isNaN(r) ? d.length ? `${y.who} stood in only ${d.length} seats here, too few to compare.` : `${y.who} did not stand here.`
      : `Across ${d.length} seats, ${low} was ${Math.abs(r) < 0.1 ? `<b>not related</b> to ${xl}` : `<b>${Math.abs(r) < 0.3 ? "slightly " : ""}${r > 0 ? "higher" : "lower"}</b> where ${xl} was higher`} (correlation ${num(r)}).${
        oneState || isNaN(w) ? "" : ` Comparing only seats within the same state, the correlation is ${num(w)}.`} <span class="muted">Correlation runs from −1 to 1; 0 means no straight-line link.</span>`;
    const key = blocs.filter(k => here.some(p => p.bloc === k.id)), name = k => k.id === "BN" ? "BN" : k.id === "PH" ? "PH" : k.name;
    const src = `${SRC} ${ctx.sourceNote([x.id]).replace("Source: ", "")}, 2022.`;
    const skip = here.length - d.length;
    const c = ctx.card(g, { title: `${y.label} and ${xl}, 2022`, subtitle: `${y.label}, ${y.unit}, against ${xl} (${unit}); ${place}; colour shows who won the seat`, note: `${skip ? `Leaves out ${skip} seats where ${y.who} did not stand. ` : ""}${src}` });
    if (!d.length) ctx.empty(c, `${y.who} did not stand in these seats.`);
    else ctx.scatter(c, d.map(p => ({ x: p.x, y: p.y, label: p.label, color: COLOR[p.bloc], extra: `${p.r.winner_party}${p.r.winner_coalition ? ` (${p.r.winner_coalition})` : ""} won · ${p.state}` })),
      { quiet: true, xlabel: `${x.label} (${unit})`, xname: x.label, yname: y.label, fit: isNaN(r) ? null : { a, b }, legend: key.map(k => ({ name: name(k), color: COLOR[k.id] })), file: `2022_${y.id}_${x.id}` });
    // The same seats in five equal groups, from the lowest to the highest value of the economic measure.
    const s = [...here].sort((p, o) => p.x - o.x), n = s.length, five = [0, 1, 2, 3, 4].map(i => s.slice(Math.round(n * i / 5), Math.round(n * (i + 1) / 5)));
    ctx.stackedBars(ctx.card(g, { title: `Who won, by ${xl}, 2022`, subtitle: `Seats in five equal groups, from lowest to highest ${xl}; ${place}`, note: `Groups run ${five.map(v => `${ctx.fmt(v[0].x, unit)}–${ctx.fmt(v[v.length - 1].x, unit)}`).join(", ")} (${unit}). ${src}` }),
      ["Lowest", "2nd", "Middle", "4th", "Highest"], key.map(k => ({ name: name(k), color: COLOR[k.id], values: five.map(v => v.filter(p => p.bloc === k.id).length) })), { unit: "seats", height: 300, file: `2022_winners_${x.id}` });
  };
  el.querySelectorAll("select").forEach(s => s.onchange = draw);
  draw();
}

function table(ctx, el, rows, local) {
  const by = new Map(rows.map(r => [r.key, r]));
  const own = (field, label, unit) => ({ label, unit, get: k => { const v = by.get(k)[field]; return v === "" ? null : { value: +v, label: "2022" }; } });
  const eco = (id, label) => ({ id, label, get: k => ctx.get(id, k).find(p => p.label === "2022") });
  placeTable(ctx, el, {
    title: "Results by seat <small>2022 general election</small>", first: "Seat", extraCols: ["State", "Winner"], search: "Filter by seat or state…", file: "federal_election_2022",
    cols: [own("winner_share", "Winner’s votes (%)", "%"), own("majority_share", "Majority (% of votes)", "%"), own("turnout", "Turnout (%)", "%"), own("voters", "Registered voters", "voters"),
      ...(local ? [eco("hh_income_median_parlimen", "Median income (RM)"), eco("poverty_abs_parlimen", "Poverty (%)"), eco("lfs_u_parlimen", "Unemployment (%)")] : [])],
    places: rows.map(r => ({ key: r.key, name: r.seat, href: "#constituencies/" + encodeURIComponent(r.seat), extra: [r.state, r.winner_party + (r.winner_coalition ? ` (${r.winner_coalition})` : "")] })),
    note: "Election results: Malaysian Election Corpus (MECo). Seat names link to the constituency page.",
  });
}
