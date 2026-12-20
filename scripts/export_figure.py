"""Draw print versions of book figures from figures/registry.csv.

Each row names one or more indicators and geographies. When it lists one indicator, the
geographies become the lines; when it lists several, each indicator is a line for the
first geography. Output: figures/out/<figure_id>.pdf (vector) and .png (300 dpi),
greyscale-safe (lines differ by dash pattern and marker as well as tone).

Usage:  python scripts/export_figure.py            # all figures
        python scripts/export_figure.py F3.1 F1.1  # selected figures
Book drafts should be drawn from a tagged data snapshot (see README), not from live data.
"""
import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA, OUT = ROOT / "data", ROOT / "figures" / "out"
STYLES = [("-", None), ("--", None), (":", None), ("-.", None), ("-", "o"), ("--", "s")]
TONES = ["#000000", "#555555", "#888888", "#333333", "#777777", "#222222"]


def label_of(cat, ind):
    for s in cat:
        if s["id"] == ind:
            return s["label"], s["unit"]
    return ind, ""


def draw(row, series, cat):
    inds = row["indicators"].split(";")
    geos = row["geos"].split(";")
    fig, ax = plt.subplots(figsize=(5.5, 3.4))
    lines = [(i, g) for i in inds for g in (geos if len(inds) == 1 else geos[:1])]
    for k, (ind, geo) in enumerate(lines):
        d = series[(series.indicator == ind) & (series.geo == geo)].copy()
        d["x"] = pd.to_numeric(d["period"].str[:4], errors="coerce")
        if pd.notna(row.get("start")):
            d = d[d.x >= float(row["start"])]
        if pd.notna(row.get("end")):
            d = d[d.x <= float(row["end"])]
        ls, mk = STYLES[k % len(STYLES)]
        name = geo if len(inds) == 1 else label_of(cat, ind)[0]
        ax.plot(d.x, d.value, ls=ls, marker=mk, markevery=5, ms=3.5, lw=1.2,
                color=TONES[k % len(TONES)], label=name)
    ax.set_ylabel(label_of(cat, inds[0])[1], fontsize=8)
    ax.tick_params(labelsize=8)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    if len(lines) > 1:
        ax.legend(fontsize=7, frameon=False)
    ax.set_title(f"Figure {row['figure_id'][1:]}  {row['title']}", fontsize=9, loc="left")
    fig.text(0.01, 0.01, "Source: MyEcons.com, from " + ", ".join(sorted({
        next((s['source'] for s in cat if s['id'] == i), '') for i in inds})), fontsize=6)
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    OUT.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT / f"{row['figure_id']}.pdf")
    fig.savefig(OUT / f"{row['figure_id']}.png", dpi=300)
    plt.close(fig)


def main():
    cat = json.loads((DATA / "indicators.json").read_text())["indicators"]
    series = pd.read_csv(DATA / "series.csv", dtype={"period": str})
    reg = pd.read_csv(ROOT / "figures" / "registry.csv")
    want = set(sys.argv[1:])
    for _, row in reg.iterrows():
        if row.get("kind") == "line" and (not want or row["figure_id"] in want):
            draw(row, series, cat)
            print("drew", row["figure_id"])


if __name__ == "__main__":
    main()
