"""What tools/mesh/model.py weighs a fighter with: the cells inside a closed surface, and the bones' shares in hundredths."""
import numpy as np

def voxels(V, F, h):
    """Centres of the grid cells (step h) inside the closed surface: along each vertical line the crossings, signed by
    which way the surface faces (in through a face looking down, out through one looking up), inside where the count is
    above zero (so two shells pressed into each other count once)."""
    lo = V.min(0) - h; n = np.ceil((V.max(0) + h - lo) / h).astype(int)
    T = V[F]; nz = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])[:, 2]
    P = (T[..., :2] - lo[:2]) / h - 0.5                                   # grid coordinates of the corners (cell centres at integers)
    cols, zs, sg = [], [], []
    for t in np.nonzero(np.abs(nz) > 1e-14)[0]:
        (ax, ay), (bx, by), (cx, cy) = P[t]
        x0, x1 = int(np.ceil(min(ax, bx, cx))), int(np.floor(max(ax, bx, cx))); y0, y1 = int(np.ceil(min(ay, by, cy))), int(np.floor(max(ay, by, cy)))
        if x1 < x0 or y1 < y0: continue
        xx, yy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        l0 = ((by - cy) * (xx - cx) + (cx - bx) * (yy - cy)) / den; l1 = ((cy - ay) * (xx - cx) + (ax - cx) * (yy - cy)) / den; l2 = 1 - l0 - l1
        m = (l0 >= 0) & (l1 >= 0) & (l2 > 0)                               # (half-open: an edge shared by two faces counts once)
        if not m.any(): continue
        z = l0 * T[t, 0, 2] + l1 * T[t, 1, 2] + l2 * T[t, 2, 2]
        cols.append(xx[m] * n[1] + yy[m]); zs.append(z[m]); sg.append(np.full(m.sum(), -np.sign(nz[t])))
    cols = np.concatenate(cols); zs = np.concatenate(zs); sg = np.concatenate(sg)
    o = np.lexsort((zs, cols)); cols, zs, sg = cols[o], zs[o], sg[o]
    start = np.r_[True, cols[1:] != cols[:-1]]; cs = np.cumsum(sg); base = np.maximum.accumulate(np.where(start, np.r_[0, cs[:-1]], -np.inf)); run = cs - base
    nxt = np.r_[cols[1:] == cols[:-1], False]; inside = (run > 0) & nxt
    a = np.ceil((zs[inside] - lo[2]) / h - 0.5).astype(int); b = np.floor((zs[np.nonzero(inside)[0] + 1] - lo[2]) / h - 0.5).astype(int); c = cols[inside]
    k = np.maximum(b - a + 1, 0); rep = np.repeat(np.arange(len(k)), k); off = np.arange(k.sum()) - np.repeat(np.cumsum(k) - k, k)
    iz = a[rep] + off; ic = c[rep]; ix, iy = ic // n[1], ic % n[1]
    return lo + (np.stack([ix, iy, iz], 1) + 0.5) * h

def scores(mb):
    """Shares in hundredths, to tenths that sum to 100 (largest remainders)."""
    p = mb / mb.sum() * 1000; f = np.floor(p).astype(int); f[np.argsort(-(p - f))[:1000 - f.sum()]] += 1; return f / 10
