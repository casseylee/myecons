#!/usr/bin/env python3
"""Federal general election results for the Elections page.

Source: Malaysian Election Corpus (MECo), Thevesh Thevananthan, CC0.
  Data   https://github.com/Thevesh/paper-malaysian-election-corpus
  Paper  https://doi.org/10.1038/s41597-025-06502-7

Run by hand after an election, or when MECo is corrected; it is not part of the weekly refresh:
    python3 scripts/build_elections.py                 # the MECo version named in REF
    python3 scripts/build_elections.py --ref main      # the newest MECo version
    python3 scripts/build_elections.py --dir path      # a local copy of MECo's data/ folder

Writes to data/elections/:
    federal.json            seats, vote shares, turnout for Malaysia and each state, by election
    federal_seats.csv       every seat at every general election: winner, votes, majority, turnout
    federal_2022_seats.csv  the 222 seats in 2022, with each main coalition's vote share

Vote shares are shares of valid votes, so seats won uncontested add to seats but not to votes.
Turnout is ballots issued over registered voters, in contested seats only.
"""
import argparse, collections, csv, io, json, pathlib, urllib.request

REF = "6175dafb50cfa2e1c5bcef5dc53839ede13859fb"  # 2026-12-13
RAW = "https://raw.githubusercontent.com/Thevesh/paper-malaysian-election-corpus/{}/data/{}"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "elections"

# Coalitions are grouped along MECo's own succession table (Perikatan -> BN; BA -> PR -> PH).
BLOC = {"PERIKATAN": "BN", "BN": "BN", "BA": "PH", "PR": "PH", "PH": "PH", "PN": "PN", "GPS": "BORNEO", "GRS": "BORNEO", "ALONE": "NONE"}
BLOCS = [("BN", "Alliance / BN"), ("PH", "BA / PR / PH"), ("PN", "PN"), ("BORNEO", "GPS and GRS"), ("OTHER", "Other coalitions"), ("NONE", "No coalition")]
bloc = lambda c: BLOC.get(c, "OTHER")
PARTIES = {"UMNO": ["UMNO"], "PAS": ["PAS"], "DAP": ["DAP"], "PKR": ["PKR", "PKN"]}  # PKN merged with PRM to form PKR in 2003
MAIN_2022 = ["PH", "PN", "BN", "GPS", "GRS", "GTA"]


def read(name, ref, folder):
    if folder:
        text = (pathlib.Path(folder) / name).read_text(encoding="utf-8")
    else:
        with urllib.request.urlopen(RAW.format(ref, name), timeout=120) as r:
            text = r.read().decode("utf-8")
    return [r for r in csv.DictReader(io.StringIO(text)) if r["election"].startswith("GE-")]


def pct(a, b, d=2):
    return round(100 * a / b, d) if b else None


def aggregate(seats):
    """One geography at one election. seats: [(stats row, [ballot rows])]"""
    won, votes, party_won, party_votes = (collections.Counter() for _ in range(4))
    valid = issued = voters = voters_contested = uncontested = 0
    for s, bs in seats:
        voters += int(s["voters_total"])
        w = next(b for b in bs if b["result"].startswith("won"))
        won[bloc(w["coalition"])] += 1
        party_won[w["party"]] += 1
        if w["result"] == "won_uncontested":
            uncontested += 1
            continue
        voters_contested += int(s["voters_total"])
        issued += int(s["ballots_issued"])
        for b in bs:
            v = int(b["votes"])
            valid += v
            votes[bloc(b["coalition"])] += v
            party_votes[b["party"]] += v
    return {
        "n": len(seats), "uncontested": uncontested, "voters": voters, "valid": valid,
        "turnout": pct(issued, voters_contested),
        "seats": {k: won[k] for k, _ in BLOCS if won[k]},
        "votes": {k: pct(votes[k], valid) for k, _ in BLOCS if votes[k]},
        "parties": {p: [sum(party_won[a] for a in al), pct(sum(party_votes[a] for a in al), valid)]
                    for p, al in PARTIES.items() if any(party_votes[a] or party_won[a] for a in al)},
    }


def small_half(voters):
    """Share of all registered voters living in the smaller half of the seats (50 = equal seats)."""
    v = sorted(voters)
    half = len(v) // 2
    return pct(sum(v[:half]) + (v[half] / 2 if len(v) % 2 else 0), sum(v))


def write_csv(path, head, rows):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(head)
        w.writerows(rows)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ref", default=REF)
    ap.add_argument("--dir")
    a = ap.parse_args()
    stats, ballots = read("consol_stats.csv", a.ref, a.dir), read("consol_ballots.csv", a.ref, a.dir)

    by_seat = collections.defaultdict(list)
    for b in ballots:
        by_seat[b["election"], b["state"], b["seat"]].append(b)
    by_el = collections.defaultdict(list)
    for s in stats:
        bs = by_seat[s["election"], s["state"], s["seat"]]
        assert sum(b["result"].startswith("won") for b in bs) == 1, f"no single winner: {s['election']} {s['seat']}"
        assert sum(int(b["votes"]) for b in bs) == int(s["votes_valid"]), f"votes do not add up: {s['election']} {s['seat']}"
        by_el[s["election"]].append((s, bs))

    elections, geo = [], collections.defaultdict(list)
    for e in sorted(by_el):
        rows = by_el[e]
        dates = collections.Counter(s["date"] for s, _ in rows)
        date = min(dates)
        year = int(date[:4])
        voters = [int(s["voters_total"]) for s, _ in rows]
        elections.append({"id": e, "year": year, "date": date, "last_date": max(dates),
                          "small_half": small_half(voters), "smallest": min(voters), "largest": max(voters)})
        geo["Malaysia"].append({"year": year, **aggregate(rows)})
        for st in sorted({s["state"] for s, _ in rows}):
            geo[st].append({"year": year, **aggregate([r for r in rows if r[0]["state"] == st])})

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "federal.json").write_text(json.dumps({
        "source": "Malaysian Election Corpus (MECo), Thevesh Thevananthan, CC0", "url": "https://doi.org/10.1038/s41597-025-06502-7",
        "version": a.ref if not a.dir else "local copy", "blocs": [{"id": k, "name": n} for k, n in BLOCS],
        "elections": elections, "geo": geo}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    out, last = [], []
    for e in sorted(by_el):
        for s, bs in sorted(by_el[e], key=lambda r: r[0]["seat"]):
            w = next(b for b in bs if b["result"].startswith("won"))
            unc = w["result"] == "won_uncontested"
            r2 = lambda v: "" if unc or v == "" else round(float(v), 2)
            base = [s["state"], s["seat"], w["party"], "" if w["coalition"] == "ALONE" else w["coalition"], r2(w["votes_perc"]),
                    r2(s["majority_perc"]), r2(s["voter_turnout"]), s["voters_total"], "" if unc else s["votes_valid"], s["n_candidates"]]
            out.append([e, s["date"], *base, int(unc)])
            if e == "GE-15":
                share = collections.Counter()
                for b in bs:
                    share[b["coalition"]] += int(b["votes"])
                ran = {b["coalition"] for b in bs}
                last.append(base + [pct(share[c], int(s["votes_valid"])) if c in ran else "" for c in MAIN_2022])
    head = ["state", "seat", "winner_party", "winner_coalition", "winner_share", "majority_share", "turnout", "voters", "valid_votes", "candidates"]
    write_csv(OUT / "federal_seats.csv", ["election", "date", *head, "uncontested"], out)
    write_csv(OUT / "federal_2022_seats.csv", head + ["share_" + c.lower() for c in MAIN_2022], last)
    print(f"{len(elections)} elections, {len(out)} seat results, {len(last)} seats in 2022")


if __name__ == "__main__":
    main()
