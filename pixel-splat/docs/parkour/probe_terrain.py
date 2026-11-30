"""Read-only probe: where would parkour actions fire on a layout?  (prototype of the play.py traversal bake)

For every walkable cell next to a blocked one, in each of 8 directions, sample the ground profile (terrain +
rock tops) along a ray, find the lip, and classify the height change.  Prints clusters; writes JSON + a PNG.

    cd pixel-splat && PYTHONPATH=.:examples/soldier:examples/map ../.venv/bin/python <this> [layout.json] [out_prefix]
"""
import json
import math
import sys
from collections import defaultdict

import numpy as np

sys.path.insert(0, "examples/map")
import level as lv  # noqa: E402

LAYOUT = sys.argv[1] if len(sys.argv) > 1 else "examples/map/layout.json"
OUT = sys.argv[2] if len(sys.argv) > 2 else None

# ---- copy of play.walk_grid (so the probe does not import torch); identical constants
CELL, BODY, STEP, EDGE = 0.25, 0.25, 0.15, 0.35


def walk_grid(level):
    sx, sz = level.size
    nx, nz = int(round(sx / CELL)), int(round(sz / CELL))
    x = -sx / 2 + (np.arange(nx) + 0.5) * CELL
    z = -sz / 2 + (np.arange(nz) + 0.5) * CELL
    X, Z = np.meshgrid(x, z)
    Hh = level.height(X, Z)
    ok = level.surface(X, Z) != lv.MAT["water"]
    ok &= (np.abs(X) <= sx / 2 - EDGE) & (np.abs(Z) <= sz / 2 - EDGE)
    jx = np.abs(np.diff(Hh, axis=1)) > STEP
    jz = np.abs(np.diff(Hh, axis=0)) > STEP
    steep = np.zeros_like(ok)
    steep[:, :-1] |= jx
    steep[:, 1:] |= jx
    steep[:-1, :] |= jz
    steep[1:, :] |= jz
    ok &= ~steep
    for e in level.of("tree"):
        rt = float(e.get("trunk", 0.06 * float(e["height"])))
        ok &= np.hypot(X - e["at"][0], Z - e["at"][1]) > rt + BODY
    for e in level.of("rock"):
        c, s = math.cos(math.radians(e.get("rot", 0.0))), math.sin(math.radians(e.get("rot", 0.0)))
        dx, dz = X - e["at"][0], Z - e["at"][1]
        u, v = dx * c + dz * s, -dx * s + dz * c
        a, b = e["size"][0] / 2 + 0.6 * BODY, e["size"][2] / 2 + 0.6 * BODY
        ok &= (u / a) ** 2 + (v / b) ** 2 > 1
    return x, z, Hh, ok


def rock_top(level, x, z):
    """Absolute height (m) of the highest rock surface over (x, z), -inf where no rock."""
    top = np.full(np.shape(x), -np.inf)
    for e in level.of("rock"):
        c, s = math.cos(math.radians(e.get("rot", 0.0))), math.sin(math.radians(e.get("rot", 0.0)))
        dx, dz = x - e["at"][0], z - e["at"][1]
        u, v = dx * c + dz * s, -dx * s + dz * c
        a, b, hgt = e["size"][0] / 2, e["size"][2] / 2, e["size"][1]
        q = 1 - (u / a) ** 2 - (v / b) ** 2
        base = float(level.height(e["at"][0], e["at"][1]))
        top = np.where(q > 0, np.maximum(top, base + hgt * np.sqrt(np.clip(q, 0, 1))), top)
    return top


def trunk_hit(level, x, z):
    hit = np.zeros(np.shape(x), bool)
    for e in level.of("tree"):
        rt = float(e.get("trunk", 0.06 * float(e["height"])))
        hit |= np.hypot(x - e["at"][0], z - e["at"][1]) <= rt + 0.15
    return hit


# ---- classes (metres; see SPEC.md section 1)
def classify(dh_up, depth=None):
    """dh_up > 0: rise of a ledge (or obstacle height with its depth); < 0: drop."""
    if depth is not None:  # an obstacle with ground at the start height behind it
        if dh_up <= 0.15:
            return "walk"
        if depth <= 1.0 and dh_up <= 1.10:
            return "vault" if dh_up <= 1.10 and dh_up > 0.30 else "hop_over"
        return None  # too deep or too high: treat as a ledge (below)
    if dh_up >= 0:
        if dh_up <= 0.15: return "walk"
        if dh_up <= 0.50: return "step_up"
        if dh_up <= 1.30: return "mantle"
        if dh_up <= 2.45: return "climb_walk"
        if dh_up <= 2.75: return "climb_run_only"
        return "wall"
    d = -dh_up
    if d <= 0.15: return "walk"
    if d <= 0.50: return "step_down"
    if d <= 1.30: return "low_drop"
    if d <= 2.80: return "big_drop"
    if d <= 3.60: return "big_drop_run_refuse_walk"
    return "edge_refuse"


DIRS = [(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in range(0, 360, 45)]


def probe(level):
    x, z, Hh, ok = walk_grid(level)
    nz, nx = ok.shape
    s = np.arange(0.0, 3.6, 0.05)
    found = []
    for j in range(nz):
        for i in range(nx):
            if not ok[j, i]:
                continue
            nb = ok[max(0, j - 1):j + 2, max(0, i - 1):i + 2]
            if nb.all():
                continue
            x0, z0, h0 = x[i], z[j], Hh[j, i]
            for d, (cx, sz_) in enumerate(DIRS):
                # the neighbour cell in this direction must be blocked (else walking handles it)
                ii, jj = i + int(round(cx)), j + int(round(sz_))
                if 0 <= ii < nx and 0 <= jj < nz and ok[jj, ii]:
                    continue
                px, pz = x0 + s * cx, z0 + s * sz_
                g = level.height(px, pz)
                r = rock_top(level, px, pz)
                prof = np.maximum(g, r)
                if (np.abs(px) > level.size[0] / 2 - EDGE).any() and (np.abs(px) > level.size[0] / 2 - EDGE)[:12].any():
                    continue
                if (np.abs(pz) > level.size[1] / 2 - EDGE)[:12].any():
                    continue
                if trunk_hit(level, px[:30], pz[:30]).any():
                    continue  # a tree trunk: not traversable
                water = level.surface(px, pz) == lv.MAT["water"]
                off = np.nonzero(np.abs(prof - h0) > STEP)[0]
                if len(off) == 0 or s[off[0]] > 0.6:
                    continue
                k = off[0]
                lip = s[k]
                kind, dh, depth, land_s = None, None, None, None
                if prof[k] > h0:
                    back = np.nonzero((np.arange(len(s)) > k) & (np.abs(prof - h0) <= STEP))[0]
                    if len(back):
                        depth = s[back[0]] - lip
                        top = prof[k:back[0]].max()
                        kind = classify(top - h0, depth)
                        dh = top - h0
                        land_s = s[back[0]] + 0.3
                    if kind is None:
                        seg = prof[k:k + 12]
                        dh = float(np.median(seg[2:])) - h0
                        kind = classify(dh)
                        depth = None
                        land_s = lip + 0.45
                else:
                    seg = prof[k:k + 12]
                    dh = float(np.median(seg[2:])) - h0
                    kind = classify(dh)
                    land_s = lip + (0.35 if -dh < 0.5 else 0.6)
                if kind in (None, "walk"):
                    continue
                # landing check: walkable cell at land_s
                lx, lz = x0 + land_s * cx, z0 + land_s * sz_
                li, lj = int(math.floor((lx + level.size[0] / 2) / CELL)), int(math.floor((lz + level.size[1] / 2) / CELL))
                land_ok = 0 <= li < nx and 0 <= lj < nz and bool(ok[lj, li])
                kk = int(round(land_s / 0.05))
                if kk < len(water) and water[min(kk, len(water) - 1)]:
                    land_ok = False
                # the face normal at the lip, from the profile's gradient (axis-aligned edges give 0/90/180/270)
                e = 0.06
                lxp, lzp = x0 + lip * cx, z0 + lip * sz_
                gx = float(np.maximum(level.height(lxp + e, lzp), rock_top(level, lxp + e, lzp)) -
                           np.maximum(level.height(lxp - e, lzp), rock_top(level, lxp - e, lzp)))
                gz = float(np.maximum(level.height(lxp, lzp + e), rock_top(level, lxp, lzp + e)) -
                           np.maximum(level.height(lxp, lzp - e), rock_top(level, lxp, lzp - e)))
                sign = 1 if prof[k] > h0 else -1  # going up: the face normal points back at us (-grad); down: grad
                nrm = math.degrees(math.atan2(sign * gz, sign * gx)) % 360 if abs(gx) + abs(gz) > 1e-6 else d * 45
                found.append(dict(i=i, j=j, x=round(float(x0), 3), z=round(float(z0), 3), h0=round(float(h0), 3), dir=d * 45,
                                  kind=kind, dh=round(float(dh), 3), depth=None if depth is None else round(float(depth), 2),
                                  lip=round(float(lip), 2), land_ok=land_ok, normal=round(nrm, 1)))
    return found, (x, z, Hh, ok)


def main():
    level = lv.Level.load(LAYOUT)
    found, (x, z, Hh, ok) = probe(level)
    groups = defaultdict(list)
    for f in found:
        key = (f["kind"], f["dir"], round(f["dh"], 1), f["land_ok"])
        groups[key].append(f)
    print(f"{len(found)} (cell, direction) traversal candidates on {LAYOUT}")
    by_kind = defaultdict(int)
    for f in found:
        by_kind[(f["kind"], f["land_ok"])] += 1
    for k, v in sorted(by_kind.items()):
        print(f"  {k[0]:26s} landing {'ok ' if k[1] else 'BAD'} {v:5d}")
    print("\nclusters (kind, approach dir, dh 0.1 m, landing ok): n, x range, z range, h0 range, depth range, lip")
    for key in sorted(groups):
        g = groups[key]
        xs, zs, h0 = [f["x"] for f in g], [f["z"] for f in g], [f["h0"] for f in g]
        dep = [f["depth"] for f in g if f["depth"] is not None]
        print(f"  {key[0]:24s} dir {key[1]:3d} dh {key[2]:+.1f} land {'ok ' if key[3] else 'BAD'} n {len(g):4d}  "
              f"x {min(xs):6.2f}..{max(xs):6.2f}  z {min(zs):6.2f}..{max(zs):6.2f}  h0 {min(h0):.2f}..{max(h0):.2f}"
              + (f"  depth {min(dep):.2f}..{max(dep):.2f}" if dep else "")
              + f"  lip {min(f['lip'] for f in g):.2f}..{max(f['lip'] for f in g):.2f}")
    if OUT:
        with open(OUT + ".json", "w") as fh:
            json.dump(found, fh)
        try:
            from PIL import Image
            nz, nx = ok.shape
            k = 4
            img = np.zeros((nz, nx, 3), np.uint8)
            hn = (Hh - Hh.min()) / max(1e-6, Hh.max() - Hh.min())
            img[...] = (40 + 90 * hn)[..., None].astype(np.uint8)
            img[~ok] = (25, 25, 35)
            col = {"step_up": (90, 200, 90), "mantle": (60, 160, 255), "climb_walk": (200, 80, 255),
                   "climb_run_only": (255, 80, 200), "wall": (120, 0, 0), "step_down": (200, 220, 90),
                   "low_drop": (255, 200, 60), "big_drop": (255, 120, 40), "big_drop_run_refuse_walk": (255, 60, 60),
                   "edge_refuse": (150, 0, 0), "vault": (80, 255, 255), "hop_over": (160, 255, 200)}
            for f in found:
                c = col.get(f["kind"], (255, 255, 255)) if f["land_ok"] else (255, 255, 255)
                img[f["j"], f["i"]] = c
            Image.fromarray(img).resize((nx * k, nz * k), Image.NEAREST).save(OUT + ".png")
            print("wrote", OUT + ".png")
        except Exception as e:  # noqa: BLE001
            print("no png:", e)


if __name__ == "__main__":
    main()
