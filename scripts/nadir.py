"""Turns a ProjectNadir results file into src/data/nadir.json.

Run it from a ProjectNadir checkout, whose ranking code it uses:
    python /path/to/scripts/nadir.py results.csv /path/to/src/data/nadir.json
"""
import json
import os
import sys

sys.path.insert(0, os.getcwd())
from ranking import SOLVED_ERROR, load_results, rank_optimizers  # noqa: E402

results, output = sys.argv[1:]
df = load_results(results)
assert (df["status"] == "PASS").all(), "Some trials failed; say so on the page before dropping this check."
table = rank_optimizers(df)
starts = int(df["trial"].nunique())

dims = {}
for dim, part in df.groupby("dim"):
    hits = part.pivot_table(index="optimizer", columns="function", values="solved", aggfunc="sum")
    hits = hits.reindex(table.index)
    hits = hits[hits.mean().sort_values(ascending=False, kind="stable").index]
    dims[str(dim)] = {
        "budget": int(part["budget"].iloc[0]),
        "functions": list(hits.columns),
        "hits": [[None if n != n else int(n) for n in row] for row in hits.to_numpy()],
    }

json.dump({
    "starts": starts,
    "tolerance": SOLVED_ERROR,
    "trials": len(df),
    "functions": int(df["function"].nunique()),
    "ranking": [{"name": name, "place": round(row.average_place, 2), "from": int(row.rank_low), "to": int(row.rank_high),
                 "solved": round(row.solved_pct)} for name, row in table.iterrows()],
    "dims": dims,
}, open(output, "w"), separators=(",", ":"))
