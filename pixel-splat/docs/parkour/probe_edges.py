"""Prototype of the traversal bake proposed in SPEC.md section 2 (analytic faces, not ray marching).

For every plateau / ramp side and every rock, cut the face into 0.25 m pieces, measure the ground 0.3 m
on each side, classify the height step with the SPEC thresholds, check the landing corridor on the walk
grid, merge equal pieces into segments.  Read-only on the repo; prints a table and writes JSON + PNG.

    cd pixel-splat && PYTHONPATH=.:examples/map ../.venv/bin/python <this> [layout.json] [out_prefix]
"""
import json
import math
import sys

import numpy as np

sys.path.insert(0, "examples/map")
import level as lv  # noqa: E402

from probe_terrain import walk_grid, rock_top  # noqa: E402  (same folder)

LAYOUT = sys.argv[1] if len(sys.argv) > 1 else "examples/map/layout.json"
OUT = sys.argv[2] if len(sys.argv) > 2 else None
PIECE = 0.25
SIDE = 0.30  # metres off the face where each side's ground is read
STEP = 0.15

# ---- SPEC section 1 thresholds (metres).  UP classes: palette heights +- tolerance; DOWN: continuous ranges
UP_PALETTE = [("step_up", 0.40, 0.15), ("mantle", 0.80, 0.15), ("mantle_hi", 1.20, 0.15), ("climb", 1.60, 0.15),
              ("climb_hi", 2.40, 0.15)]
PHASE1_UP = {"climb"}  # (mantle 0.8 is phase 2)
DOWN = [("step_down", 0.15, 0.50), ("low_drop", 0.50, 1.00), ("big_drop", 1.00, 2.20), ("high_drop", 2.20, 3.60)]
RUN_DROP_MAX = {1: 1.80, 3: 3.00}  # run variant allowed up to (phase 1 / phase 3 with the roll)
VAULT = [("hop_over", 0.25, 0.55, 0.50), ("vault", 0.45, 0.85, 0.90), ("vault_hi", 0.85, 1.15, 0.90)]  # name, hmin, hmax, max depth


def up_class(dh):
    for name, h, tol in UP_PALETTE:
        if abs(dh - h) <= tol:
            return name, h
    return ("wall" if dh > 2.55 else "off_palette"), None


def down_class(d):
    for name, lo, hi in DOWN:
        if lo < d <= hi:
            return name
    return "refuse" if d > 3.6 else None


def faces(level):
    """(name, kind, p0, p1, outward normal) for every vertical face of plateaus and ramps (layout metres)."""
    out = []
    for e in level.of("plateau") + level.of("ramp"):
        c, s = math.cos(math.radians(e.get("rot", 0.0))), math.sin(math.radians(e.get("rot", 0.0)))
        su, sv = e["size"]
        u, v = np.array([c, s]), np.array([-s, c])
        at = np.array(e["at"], float)
        for nu, nv, half_len, axis in ((1, 0, sv / 2, v), (-1, 0, sv / 2, v), (0, 1, su / 2, u), (0, -1, su / 2, u)):
            n = nu * u + nv * v
            mid = at + nu * su / 2 * u + nv * sv / 2 * v
            out.append((e.get("name", e["type"]), e["type"], mid - half_len * axis, mid + half_len * axis, n))
    return out


def main():
    level = lv.Level.load(LAYOUT)
    x, z, Hh, ok = walk_grid(level)
    sx, sz = level.size
    nx, nz = len(x), len(z)

    def walk_at(px, pz):
        i, j = int(math.floor((px + sx / 2) / 0.25)), int(math.floor((pz + sz / 2) / 0.25))
        return 0 <= i < nx and 0 <= j < nz and bool(ok[j, i])

    def corridor(p, n, t, s0, s1, h_expect, lateral=0.30):
        """every point from s0 to s1 metres along n (lateral +-0.3) walkable and at h_expect +- 0.15"""
        for s in np.arange(s0, s1 + 1e-6, 0.125):
            for l in (-lateral, 0.0, lateral):
                q = p + s * n + l * t
                if not walk_at(*q) or abs(float(level.height(*q)) - h_expect) > STEP:
                    return False
        return True

    pieces = []
    for name, kind, a, b, n in faces(level):
        L = float(np.linalg.norm(b - a))
        t = (b - a) / L
        card = round(math.degrees(math.atan2(n[1], n[0])) % 360, 1)
        for k in range(int(L / PIECE)):
            p = a + (k + 0.5) * PIECE * t
            hin = float(level.height(*(p - SIDE * n)))   # on the element
            hout = float(level.height(*(p + SIDE * n)))  # outside it
            if abs(hin - hout) <= STEP:
                continue  # not a step here (a ramp's low end, a face shared with a neighbour of the same height)
            water = level.surface(*(p + SIDE * n)) == lv.MAT["water"]
            # the element's own top is 'in'; the face can be climbed from out (if out is lower) or dropped from in
            top, bot = (hin, hout) if hin > hout else (hout, hin)
            nn = n if hin > hout else -n  # normal pointing from the top side over the lip to the low side
            dh = top - bot
            lip = p
            sloped = abs(float(level.height(*(p - SIDE * nn + 0.12 * t))) - float(level.height(*(p - SIDE * nn - 0.12 * t)))) > 0.02
            # DOWN (from the top side, walking along nn)
            dcl = down_class(dh)
            if dcl:
                walk_ok = (not water) and corridor(lip, nn, -t, -0.6, -0.30, top) and corridor(lip, nn, t, 0.40, 1.10, bot)
                run_ok = (dcl != "refuse" and dh <= RUN_DROP_MAX[1] and corridor(lip, nn, -t, -4.0, -0.30, top)
                          and corridor(lip, nn, t, 0.6, 2.2 + 1.6, bot))
                pieces.append(dict(face=name, dir="down", cls=dcl, dh=round(dh, 3), facing=round(math.degrees(math.atan2(nn[1], nn[0])) % 360),
                                   x=round(float(p[0]), 2), z=round(float(p[1]), 2), top=round(top, 2), bot=round(bot, 2),
                                   walk=walk_ok, run=run_ok, sloped=sloped))
            # UP (from the low side, walking along -nn)
            ucl, hd = up_class(dh)
            walk_ok = (not water) and corridor(lip, -nn, t, -0.0, 0.0, top) if False else None
            if ucl not in ("off_palette", "wall"):
                walk_ok = (not water) and (not sloped) and corridor(lip, nn, t, 0.35, 0.9, bot) and corridor(lip, -nn, -t, 0.40, 1.0, top)
                run_ok = (not water) and (not sloped) and corridor(lip, nn, t, 0.35, 4.5, bot) and corridor(lip, -nn, -t, 0.40, 2.0, top)
            else:
                walk_ok = run_ok = False
            pieces.append(dict(face=name, dir="up", cls=ucl, dh=round(dh, 3), facing=round(math.degrees(math.atan2(-nn[1], -nn[0])) % 360),
                               x=round(float(p[0]), 2), z=round(float(p[1]), 2), top=round(top, 2), bot=round(bot, 2),
                               walk=walk_ok, run=run_ok, sloped=sloped))
    # rocks: per cardinal approach, height above the ground at the rock, depth along the approach
    rocks = []
    for e in level.of("rock"):
        a, b, hgt = e["size"][0] / 2, e["size"][2] / 2, e["size"][1]
        rot = math.radians(e.get("rot", 0.0))
        base = float(level.height(*e["at"]))
        for f in (0, 90, 180, 270):
            th = math.radians(f) - rot
            depth = 2 / math.hypot(math.cos(th) / a, math.sin(th) / b)
            width = 2 / math.hypot(math.sin(th) / a, math.cos(th) / b)
            cls = None
            for name, lo, hi, dmax in VAULT:
                if lo <= hgt <= hi and depth <= dmax:
                    cls = name
                    break
            n = np.array([math.cos(math.radians(f)), math.sin(math.radians(f))])
            tt = np.array([-n[1], n[0]])
            c = np.array(e["at"], float)
            land = c + (depth / 2 + 0.9) * n
            start = c - (depth / 2 + 0.45) * n
            walk_ok = bool(cls) and walk_at(*land) and walk_at(*start) and abs(float(level.height(*land)) - base) < STEP
            run_ok = bool(cls) and corridor(c, -n, -tt, depth / 2 + 0.5, depth / 2 + 4.5, base, lateral=0.15) and \
                corridor(c, n, tt, depth / 2 + 0.5, depth / 2 + 2.5, base, lateral=0.15)
            rocks.append(dict(at=e["at"], size=e["size"], base=round(base, 2), facing=f, h=hgt, depth=round(depth, 2),
                              lane=round(max(0.0, width / 2 - 0.25), 2), cls=cls or ("too_high" if hgt > 1.15 else "too_deep"),
                              walk=walk_ok, run=run_ok))

    # merge pieces into segments
    segs = []
    pieces.sort(key=lambda p: (p["face"], p["dir"], p["facing"], p["x"], p["z"]))
    for p in pieces:
        key = (p["face"], p["dir"], p["cls"], p["facing"], p["walk"], p["run"], p["sloped"])
        if segs and segs[-1]["key"] == key and math.hypot(segs[-1]["x1"] - p["x"], segs[-1]["z1"] - p["z"]) < 0.3:
            s = segs[-1]
            s["x1"], s["z1"], s["n"] = p["x"], p["z"], s["n"] + 1
            s["dh"] = [min(s["dh"][0], p["dh"]), max(s["dh"][1], p["dh"])]
        else:
            segs.append(dict(key=key, face=p["face"], dir=p["dir"], cls=p["cls"], facing=p["facing"], walk=p["walk"],
                             run=p["run"], sloped=p["sloped"], x0=p["x"], z0=p["z"], x1=p["x"], z1=p["z"], n=1,
                             dh=[p["dh"], p["dh"]], top=p["top"], bot=p["bot"]))
    print(f"layout {LAYOUT}: {len(pieces)} face pieces of {PIECE} m, {len(segs)} segments, {len(rocks)} rock approaches\n")
    print(f"{'face':12s} {'dir':4s} {'class':12s} {'facing':>6s} {'dh m':>11s} {'len m':>5s} {'walk':>4s} {'run':>4s} sloped  from -> to")
    for s in segs:
        print(f"{s['face']:12s} {s['dir']:4s} {s['cls']:12s} {s['facing']:6.0f} {s['dh'][0]:5.2f}-{s['dh'][1]:5.2f} {s['n'] * PIECE:5.2f} "
              f"{'yes' if s['walk'] else 'no':>4s} {'yes' if s['run'] else 'no':>4s} {'yes' if s['sloped'] else '':6s} "
              f"({s['x0']:6.2f},{s['z0']:6.2f}) -> ({s['x1']:6.2f},{s['z1']:6.2f})")
    print("\nrocks (approach facing: 0 = east, 90 = south/towards camera, 180 = west, 270 = north)")
    for r in rocks:
        print(f"  rock at {r['at']} size {r['size']} base {r['base']:4.2f}  facing {r['facing']:3d}: h {r['h']:.2f} depth {r['depth']:.2f} "
              f"lane +-{r['lane']:.2f}  -> {r['cls']:9s} walk {'yes' if r['walk'] else 'no '} run {'yes' if r['run'] else 'no'}")
    if OUT:
        for s in segs:
            s.pop("key")
        Path = __import__("pathlib").Path
        Path(OUT + "_edges.json").write_text(json.dumps(dict(segments=segs, rocks=rocks), indent=0))
        print("wrote", OUT + "_edges.json")


if __name__ == "__main__":
    main()
