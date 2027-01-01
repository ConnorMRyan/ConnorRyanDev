"""Divide Ohio into squares, each holding the people and 2016 votes of the precincts it covers.

    python scripts/ohio.py OH_precincts.shp src/data/ohio.json

Needs geopandas and numpy. Source: https://github.com/mggg-states/OH-shapefiles (ODbL 1.0).
A precinct that crosses several squares is split between them by area.
"""
import json
import sys

import geopandas as gpd
import numpy as np
from shapely.geometry import box

KM = float(sys.argv[3]) if len(sys.argv) > 3 else 5
SEATS = 15

d = gpd.read_file(sys.argv[1])[["TOTPOP", "PRES16D", "PRES16R", "geometry"]]
d["geometry"] = d.buffer(0)
x0, y0, x1, y1 = d.total_bounds
step = KM * 1000
size = int(np.ceil(max(x1 - x0, y1 - y0) / step))  # one side of a square canvas
left = (x0 + x1 - size * step) / 2
top = (y0 + y1 + size * step) / 2
cells = gpd.GeoDataFrame(
    {"cell": range(size * size)}, crs=d.crs,
    geometry=[box(left + c * step, top - (r + 1) * step, left + (c + 1) * step, top - r * step) for r in range(size) for c in range(size)],
)
d["area"] = d.area
parts = gpd.overlay(d, cells, how="intersection", keep_geom_type=True)
parts["share"] = parts.area / parts["area"]
total = np.zeros((3, size * size))
for k, column in enumerate(["TOTPOP", "PRES16D", "PRES16R"]):
    np.add.at(total[k], parts["cell"], parts[column] * parts["share"])
land = np.zeros(size * size)
np.add.at(land, parts["cell"], parts.area)
inside = land > step * step * 0.35


def around(i):
    r, c = divmod(i, size)
    return [j for j, ok in ((i - size, r > 0), (i + size, r < size - 1), (i - 1, c > 0), (i + 1, c < size - 1)) if ok and inside[j]]


def pieces(nodes):
    left_over, out = set(nodes), []
    while left_over:
        stack, part = [left_over.pop()], []
        while stack:
            v = stack.pop()
            part.append(v)
            for w in around(v):
                if w in left_over:
                    left_over.discard(w)
                    stack.append(w)
        out.append(part)
    return sorted(out, key=len, reverse=True)


for island in pieces(np.flatnonzero(inside).tolist())[1:]:
    inside[island] = False
# Slivers and islands outside the squares go to the nearest square, so that nobody is dropped.
ids = np.flatnonzero(inside)
rc = np.stack(np.divmod(ids, size), 1)
for i in np.flatnonzero(~inside & (total.sum(0) > 0)):
    near = ids[((rc - np.array(divmod(i, size))) ** 2).sum(1).argmin()]
    total[:, near] += total[:, i]
    total[:, i] = 0


def split(nodes, seats, district, first=0):
    """Starting districts: cut the state in two by population, again and again."""
    if seats == 1:
        district[nodes] = first
        return
    half = seats // 2
    best = None
    for key in (lambda i: (i // size, i % size), lambda i: (i % size, i // size), lambda i: (i // size + i % size, i), lambda i: (i // size - i % size, i)):
        order = sorted(nodes, key=key)
        run = np.cumsum(total[0][order])
        cut = int(np.searchsorted(run, run[-1] * half / seats)) + 1
        a, b = order[:cut], order[cut:]
        for stray in pieces(a)[1:]:
            b += stray
        for stray in pieces(b)[1:]:
            a = [i for i in a if i not in stray] + stray
        b = pieces(b)[0]
        a = [i for i in nodes if i not in set(b)]
        sa = set(a)
        seam = sum(w in sa for i in b for w in around(i))
        off = abs(total[0][a].sum() / total[0][nodes].sum() - half / seats)
        score = seam + off * 2000 + 1000 * (len(pieces(a)) > 1)
        if best is None or score < best[0]:
            best = (score, a, b)
    split(best[1], half, district, first)
    split(best[2], seats - half, district, first + half)


district = np.full(size * size, -1)
split(ids.tolist(), SEATS, district)
assert all(len(pieces(np.flatnonzero(district == k).tolist())) == 1 for k in range(SEATS))
people, dem, rep = (np.rint(v[ids]).astype(int) for v in total)
json.dump({
    "size": size, "km": KM, "cells": ids.tolist(), "people": people.tolist(), "dem": dem.tolist(), "rep": rep.tolist(),
    "map": "".join(chr(97 + k) for k in district[ids]),
}, open(sys.argv[2], "w"), separators=(",", ":"))
pop = np.bincount(district[ids], people)
won = np.bincount(district[ids], dem - rep) > 0
print(f"{size=} squares={len(ids)} people={people.sum()} dem={dem.sum()} rep={rep.sum()} busiest={people.max()} "
      f"ideal={people.sum() / SEATS:.0f} start off by {abs(pop / pop.mean() - 1).max():.3f}, dem wins {won.sum()}")
