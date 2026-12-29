export default {
  id: "methods", title: "Methods & sources",
  render(main, ctx) {
    const src = { DOSM: "Department of Statistics Malaysia, via the OpenDOSM / data.gov.my open API", WDI: "World Bank, World Development Indicators (CC BY 4.0)", BNM: "Bank Negara Malaysia, open data catalogue (data.bnm.gov.my); ratios computed by MyEcons", MOE: "Ministry of Education, via data.gov.my", PDRM: "Royal Malaysia Police with DOSM, via data.gov.my", DOA: "Department of Agriculture with DOSM, via data.gov.my", MyEcons: "Computed by MyEcons from the sources above" };
    const by = {};
    ctx.cat.indicators.forEach(s => (by[s.source] = by[s.source] || []).push(s));
    main.innerHTML = `<h2 class="h">Methods & sources</h2>
      <div class="card prose">
        <h3>How the data are built</h3>
        <p>Every series is pulled automatically from its official source by scripts that run on GitHub. DOSM data (monthly, quarterly, state and district) refresh every Monday; World Bank data refresh on the same run. If a source is unavailable, the previous values are kept.</p>
        <p>Growth rates marked <em>y-o-y</em> are computed by the observatory as the percentage change on the same month, quarter or year a year earlier, from the levels DOSM publishes. Policy eras and events are hand-coded.</p>
        <h3>States, districts and constituencies</h3>
        <p><strong>Coverage.</strong> District income, poverty and inequality come from DOSM's household survey, run every few years. District GDP covers 2015–2020, labour force 2018–2024, population 2020 onwards. Constituency data cover population, labour force and household measures only.</p>
        <p><strong>Boundaries.</strong> New districts were created around 2020–21 and again in 2025, so the districts they came from show a drop. Where sources spell a district differently, MyEcons uses one name. Constituency data use the current boundaries for every year.</p>
        <p><strong>Different kinds of district.</strong> Crime is counted by police district, and pupils, teachers and completion rates by District Education Office from 2023. These are shown separately and are not mixed with administrative districts.</p>
        <p><strong>GDP.</strong> DOSM counts Putrajaya under Kuala Lumpur in district GDP, and in state GDP before 2023, so Kuala Lumpur's state GDP drops in 2023 for that reason. Output per head there uses the population of both. State population was reset to the census in 2020, so output per head before and after that year is not fully comparable. Sector values under RM5 million are withheld.</p>
        <p><strong>Corrections.</strong> In DOSM's district labour force file, 12 employment figures for Sabah in 2020 contradict the unemployment rate in the same row and are left out, as is one impossible unemployment rate (Telang Usan, 2018).</p>
        <h3>Federal elections</h3>
        <p><strong>Source.</strong> Results come from the Malaysian Election Corpus (MECo) by Thevesh Thevananthan, released under CC0 and described in <a href="https://doi.org/10.1038/s41597-025-06502-7">Scientific Data (2025)</a>. They are not part of the weekly refresh. MyEcons checks that each seat has one winner and that candidates' votes add up to the valid votes.</p>
        <p><strong>Measures.</strong> Vote share is a share of valid votes in contested seats. Turnout is ballots issued as a share of registered voters in contested seats, so it can differ slightly from published rates. Coalitions are joined to their successors as in MECo: Alliance to BN, and BA to PR to PH. Coalitions that ran only briefly are grouped as "other", and parties outside any coalition as "no coalition".</p>
        <p><strong>2022 and the local economy.</strong> The 2022 results are matched to DOSM's 2022 constituency figures for the same 222 seats. Those figures describe residents, who are not always the people registered to vote there. A link between places does not show how individuals voted.</p>
        <h3>Sources</h3>
        ${Object.entries(by).map(([k, v]) => `<h4>${src[k] || k}</h4><ul>${v.map(s => `<li>${s.label} <span class="muted">(${s.unit}${s.freq !== "A" ? ", " + { M: "monthly", Q: "quarterly" }[s.freq] : ""}${s.source === "WDI" ? "; " + s.id : s.dataset ? "; dataset " + s.dataset : ""})</span></li>`).join("")}</ul>`).join("")}
      </div>`;
  },
};
