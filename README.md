# MyEcons: Malaysia Economic Observatory

Public site at [myecons.com](https://myecons.com) (until the domain is connected: [casseylee.github.io/myecons](https://casseylee.github.io/myecons)).
A live observatory on the Malaysian economy (national, state and district), backed by research, and the data and
figure source for a companion book on the Malaysian economy. It is built like [seasc.org](https://seasc.org): a static
site served by GitHub Pages, with no server, no database and no build step, refreshed by GitHub Actions.

## What is in this repository

| Path | Role |
|---|---|
| `index.html`, `css/site.css` | Page shell and styles. |
| `js/app.js` | Loads the data, builds the navigation, routes between sections; chart helpers `ctx.line` and `ctx.bars`. |
| `js/charts.js` | Small SVG chart library (line and bar charts, tooltips, table view, CSV download). |
| `js/places.js` | Sortable place table, ranking picker and place-against-state chart for the district and constituency pages. |
| `js/election-names.js` | Full names of the coalitions and parties abbreviated on the Elections page. Edit by hand. |
| `js/sections/*.js` | One file per site section. Add a chart by adding one `ctx.line(...)` or `ctx.bars(...)` call. |
| `data/indicators.json` | Catalogue of indicators and comparator economies. **Add a row here to add an indicator.** |
| `data/series.csv` | All series, long format `geo,indicator,freq,period,value`. Rebuilt by the workflow; do not edit. |
| `data/dosm_series.csv`, `data/wdi_series.csv` | Per-source files the workflow writes. |
| `data/manual_series.csv` | Hand-entered series or other sources (same columns). Kept on every rebuild. |
| `data/local_state_series.csv` | State series from the bulk files (population, jobs, births, deaths, schools, crime, crops); merged into `series.csv`. |
| `data/local_district_series.csv`, `data/local_parlimen_series.csv` | District and parliamentary-constituency series. Kept out of `series.csv`; the site loads them only on the pages that need them. |
| `data/dosm_schema.json` | Columns and category values of every OpenDOSM dataset fetched, for checking and extending the catalogue. |
| `data/geo.json` | States and districts found in the data. |
| `data/elections/` | Federal general election results, 1955 on, built from the Malaysian Election Corpus (CC0). |
| `data/events.json` | Policy eras (shaded bands) and events (markers). Edit by hand. |
| `data/meta.json` | Last refresh date and latest period of each indicator. |
| `scripts/fetch_opendosm.py` | Pulls every `DOSM` indicator from the OpenDOSM / data.gov.my API. |
| `scripts/fetch_local.py` | Pulls state, district and constituency indicators (catalogue rows with a `url`) from the bulk files on storage.dosm.gov.my and storage.data.gov.my, and computes ratios such as district GDP per head. |
| `scripts/place_names.py` | One spelling per district across sources and years. |
| `scripts/fetch_wdi.py` | Pulls every `WDI` indicator from the World Bank API for Malaysia and comparators. |
| `scripts/build_elections.py` | Builds `data/elections/`. Run by hand after a general election; not part of the weekly refresh. |
| `scripts/build_series.py` | Merges the source files into `series.csv` and writes `meta.json`. |
| `figures/registry.csv` | Book figure registry: ID, chapter, title, indicators, geographies, status, site section. |
| `scripts/export_figure.py` | Draws print versions (PDF + 300 dpi PNG, greyscale-safe) of registry figures into `figures/out/`. |
| `.github/workflows/update-data.yml` | Data refresh: every Monday, by hand, or when the catalogue or a fetch script changes. |
| `.github/workflows/export-figures.yml` | Draws the book figures from a chosen data snapshot (run by hand). |

## Adding an indicator

* **OpenDOSM:** find the dataset id on [data.gov.my](https://data.gov.my/data-catalogue) (or in `data/dosm_schema.json`),
  then add a row with `"source": "DOSM"`, `"dataset"`, the `"value"` column, any `"filter"` (e.g. `{"series": "abs"}`),
  `"freq"` (`A`, `Q`, `M`) and `"geo_col"` (`state` or `district`) for sub-national data. Use `"transform": "yoy"` for growth rates.
* **State, district or constituency files:** add a row with the file's `"url"` and `"geo_col"` (`state`, `district` or `parlimen`); see the
  top of `scripts/fetch_local.py` for the options. Use this for large datasets, which the API cuts short.
* **World Bank:** add a row with the WDI code as `id` and `"source": "WDI"`.
* **Anything else:** add the row with your own `id` and source name, and its values to `data/manual_series.csv`.

Committing a change to `indicators.json` starts the data refresh automatically.

## Book figures and data snapshots

The book is written alongside the site, and both draw on the same data. To freeze the data behind a manuscript draft,
create a tag on GitHub (*Releases → Draft a new release → tag* `book-draft-1`). Then run *Actions → Export book figures*
with that tag; the PDFs and PNGs are attached to the run as a download. The site keeps refreshing; the book's numbers stay
those of the tag.

## Previewing locally

```
python3 -m http.server
```
then open http://localhost:8000.

## Note

GitHub Pages sites are public. Do not commit manuscript drafts, restricted or firm-level data to this repository.
