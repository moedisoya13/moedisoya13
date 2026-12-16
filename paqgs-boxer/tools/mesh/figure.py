"""Meshes from the 3D sources: load, cut out one figure, rasterize (orthographic, z-buffer, barycentrics)."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2, scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
from fbx import load
# the 3D sources (not in git): <SRC>/<name>/model.fbx and basecolor.jpg, from the .fbx uploads (zip archives)
SRC = os.environ.get('PAQGS_MESH_SRC', os.path.join(HERE, 'src'))
HEIGHT = dict(infighter=1.80, outboxer=1.98)

# which statue's head is used, and how far it is turned so that its face looks down -y (degrees): the outboxer's front
# statue hangs its head (the face is all but lost under the hair); its side statue holds it up
FIG = dict(infighter=(1, 0.0), outboxer=(3, -77.0))

# where a glove rests against the body in the statue it is fused to it (the outboxer's right glove to the trunks' front,
# from 0.81 to 0.89 m): cut free in `box` (x, y, z ranges, after the turn) between the glove's piece below `lo` and the
# forearm's piece above `hi` (each apart from the body at that height; the pieces nearest the points `below` and
# `above`) and the body (past x `body`)
FREE = dict(outboxer=[dict(box=((-9, -0.06), (-9, 0.08), (0.745, 0.955)), lo=0.785, hi=0.915, below=(-0.24, -0.13), above=(-0.24, -0.1), body=-0.12)])

def figure(name, i=None, turn=None, origin=False):
    """Figure i (1..5, left to right on the sheet) as a mesh in metres: x the figure's left, y back (the face looks to -y), z up from the soles.
    With `origin`, also each triangle's index among the source's (-1 for those added to close holes)."""
    g = load(os.path.join(SRC, name, 'model.fbx')); V = g['V']; F = g['idx'].reshape(-1, 3)
    uv = g['layers']['LayerElementUV0']; UV = uv['UV'].reshape(-1, 2)[uv['UVIndex']].reshape(-1, 3, 2)
    i = FIG[name][0] if i is None else i
    xs = np.sort(V[:, 0]); gp = np.nonzero(np.diff(xs) > 0.01)[0]; cuts = [-9] + [(xs[k] + xs[k + 1]) / 2 for k in gp] + [9]
    fm = (V[F[:, 0], 0] > cuts[i - 1]) & (V[F[:, 0], 0] < cuts[i])
    n = len(V); e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    _, lab = connected_components(sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)
    fl = lab[F[:, 0]]; big = np.argmax(np.bincount(fl[fm])); keep = fm & (fl == big)
    O = np.nonzero(keep)[0]; F, UV = F[keep], UV[keep]; used = np.unique(F); remap = -np.ones(n, int); remap[used] = np.arange(len(used)); F = remap[F]; V = V[used]
    s = HEIGHT[name] / np.ptp(V[:, 2]); V = (V - [np.median(V[:, 0]), np.median(V[:, 1]), V[:, 2].min()]) * s
    tex = cv2.imread(os.path.join(SRC, name, 'basecolor.jpg'))
    V, F, UV, _ = fill_holes(V, F, UV, tex=tex.astype(np.float32))
    UV = mend_uvs(V, F, UV, tex.shape)
    if turn is None: turn = FIG[name][1] if i in (None, FIG[name][0]) else 0.0
    if turn: V = V @ rot(np.deg2rad(turn)).T
    if i == FIG[name][0] and turn == FIG[name][1]:
        for f in FREE.get(name, []): V, F, UV = free(V, F, UV, tex, **f)
    if origin: return V, F, UV, tex, np.r_[O, np.full(len(F) - len(O), -1)]
    return V, F, UV, tex

def vnormals(V, F):
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], fn)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

def rot(yaw=0.0, pitch=0.0):
    c, s = np.cos(yaw), np.sin(yaw); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
    cp, sp_ = np.cos(pitch), np.sin(pitch); P = np.array([[1, 0, 0], [0, cp, -sp_], [0, sp_, cp]])
    return P @ R

class Cam:
    """Orthographic: the model turned by `yaw` (and `pitch`), seen from -y; image right = turned x, image down = -z.
    centre: the world point at the image's middle; ppm: pixels per metre."""
    def __init__(self, yaw, pitch, centre, ppm, w, h):
        self.R = rot(yaw, pitch); self.c = np.asarray(centre, float); self.ppm = ppm; self.w, self.h = w, h
    def project(self, X):
        Q = (np.asarray(X) - self.c) @ self.R.T
        return np.stack([Q[..., 0] * self.ppm + self.w / 2, -Q[..., 2] * self.ppm + self.h / 2], -1), Q[..., 1]
    def dir(self): return self.R.T @ np.array([0, -1.0, 0])     # from the model toward the camera

def raster(V, F, cam):
    """Per pixel: depth (inf where empty), triangle id (-1), barycentrics."""
    P, D = cam.project(V); w, h = cam.w, cam.h
    zb = np.full((h, w), np.inf); tid = np.full((h, w), -1, np.int64); bc = np.zeros((h, w, 3), np.float32)
    T = P[F]; Dz = D[F]
    lo = np.floor(T.min(1)).astype(int); hi = np.ceil(T.max(1)).astype(int)
    vis = (hi[:, 0] >= 0) & (lo[:, 0] < w) & (hi[:, 1] >= 0) & (lo[:, 1] < h)
    for t in np.nonzero(vis)[0]:
        x0, y0 = max(lo[t, 0], 0), max(lo[t, 1], 0); x1, y1 = min(hi[t, 0], w - 1), min(hi[t, 1], h - 1)
        if x1 < x0 or y1 < y0: continue
        (ax, ay), (bx, by), (cx, cy) = T[t]; den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-12: continue
        xx, yy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        l0 = ((by - cy) * (xx - cx) + (cx - bx) * (yy - cy)) / den; l1 = ((cy - ay) * (xx - cx) + (ax - cx) * (yy - cy)) / den; l2 = 1 - l0 - l1
        m = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
        if not m.any(): continue
        z = l0 * Dz[t, 0] + l1 * Dz[t, 1] + l2 * Dz[t, 2]
        sub = zb[y0:y1 + 1, x0:x1 + 1]; m &= z < sub
        if not m.any(): continue
        sub[m] = z[m]; tid[y0:y1 + 1, x0:x1 + 1][m] = t; bc[y0:y1 + 1, x0:x1 + 1][m] = np.stack([l0, l1, l2], -1)[m]
    return zb, tid, bc

def surface(V, F, tid, bc, attr):
    """An attribute (per vertex, or per triangle corner: shape (nF, 3, k)) at the rasterized pixels."""
    m = tid >= 0; out = np.zeros(tid.shape + (attr.shape[-1],), np.float32); t = tid[m]; b = bc[m]
    A = attr[F[t]] if attr.ndim == 2 else attr[t]
    out[m] = (A * b[..., None]).sum(1); return out

def texcol(UVpix, tex):
    u, v = UVpix[..., 0].ravel(), UVpix[..., 1].ravel()
    return sample_at(tex, u * tex.shape[1] - 0.5, (1 - v) * tex.shape[0] - 0.5).reshape(UVpix.shape[:-1] + (3,))

def shade(N, cam, key=(0.35, -0.75, 0.55)):
    """Lit from the camera's upper left, whichever way it looks."""
    k = cam.R.T @ (np.asarray(key, float) / np.linalg.norm(key)); l = np.clip(N @ k, 0, 1)
    return 0.3 + 0.7 * l

def fill_holes(V, F, UV, most=8, big=40, tex=None, clip=False):
    """Close the holes (boundary loops) with fans, wound as their neighbours: the small ones (at most `most` edges) from
    a corner, where a new corner takes the UV the vertex has in a triangle beside it; the larger ones (at most `big`)
    from a new point at the loop's middle, each new triangle one flat colour (the loop may run over several of the
    atlas's islands): the texture at its loop vertex, or with `tex`, where that is darker than the loop's vertex of
    median brightness, at that one (about one in twenty came out over 20 % darker than their loop: dark shards in the
    patch). Through the larger holes on the back of the neck and the shoulders the inside of the front of the neck
    showed, as dark shards, from behind. With `clip` the larger ones are cut into ears in the loop's own plane instead,
    where the loop seen square to that plane does not cross itself (a fan over a curved seam folds some of its triangles
    over: 3 in 24 faced into the glove they closed), each triangle the colour at its ear's tip."""
    he = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); key = lambda a, b: a.astype(np.int64) * len(V) + b
    have = set(key(he[:, 0], he[:, 1]).tolist())
    bnd = [(a, b) for a, b in he.tolist() if key(np.int64(b), np.int64(a)) not in have]       # a->b with nobody on b->a
    nxt = {}
    for a, b in bnd: nxt.setdefault(b, []).append(a)                                         # the hole runs b->a
    uvof = {}
    for t in range(len(F)):
        for k in range(3): uvof.setdefault(int(F[t, k]), UV[t, k])
    seen = set(); newF = []; newUV = []; newV = []; sizes = []
    for a, b in bnd:
        if (b, a) in seen: continue
        loop = [b]; cur = a; ok = True
        while cur != b:
            if len(loop) > big or len(nxt.get(cur, [])) != 1: ok = False; break
            loop.append(cur); cur = nxt[cur][0]
        for i in range(len(loop)): seen.add((loop[i], loop[(i + 1) % len(loop)]))
        if not ok or len(loop) < 3: continue
        sizes.append(len(loop))
        if len(loop) <= most:
            for i in range(1, len(loop) - 1):
                tri = [loop[0], loop[i], loop[i + 1]]; newF.append(tri); newUV.append([uvof[v] for v in tri])
        else:
            src = list(loop)
            if tex is not None:                                              # (the darker half lifted to the median)
                lum = texcol(np.array([uvof[v] for v in loop])[None], tex)[0] @ [0.114, 0.587, 0.299]
                mid = int(np.argsort(lum)[len(loop) // 2]); src = [loop[mid] if lum[i] < lum[mid] else v for i, v in enumerate(loop)]
            tris = ears(V[loop]) if clip else None
            if tris is not None:
                for a_, b_, c_ in tris: newF.append([loop[a_], loop[b_], loop[c_]]); newUV.append([uvof[src[b_]]] * 3)
                continue
            c = len(V) + len(newV); newV.append(V[loop].mean(0))
            for i in range(len(loop)):
                tri = [c, loop[i], loop[(i + 1) % len(loop)]]; newF.append(tri); newUV.append([uvof[src[i]]] * 3)
    if newV: V = np.vstack([V, np.array(newV)])
    if newF: F = np.vstack([F, np.array(newF)]); UV = np.concatenate([UV, np.array(newUV)])
    return V, F, UV, np.bincount(sizes) if sizes else np.zeros(1, int)

def ears(P):
    """A loop of points (n, 3) cut into triangles (index triples, wound as the loop) in its own plane (Newell's normal),
    or None where the loop seen square to that plane crosses itself."""
    n = len(P); N = np.zeros(3)
    for i in range(n): a, b = P[i], P[(i + 1) % n]; N += [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])]
    N /= max(np.linalg.norm(N), 1e-12); u = np.cross(N, [1.0, 0, 0] if abs(N[0]) < 0.9 else [0, 1.0, 0]); u /= np.linalg.norm(u); v = np.cross(N, u)
    Q = np.stack([(P - P.mean(0)) @ u, (P - P.mean(0)) @ v], 1)                  # (counter-clockwise, seen from N)
    cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    for i in range(n):                                                            # (does it cross itself)
        for j in range(i + 2, n):
            if i == 0 and j == n - 1: continue
            a, b, c, d = Q[i], Q[(i + 1) % n], Q[j], Q[(j + 1) % n]
            if cr(a, b, c) * cr(a, b, d) < 0 and cr(c, d, a) * cr(c, d, b) < 0: return None
    idx = list(range(n)); out = []
    while len(idx) > 3:
        for k in range(len(idx)):
            i0, i1, i2 = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            if cr(Q[i0], Q[i1], Q[i2]) <= 1e-12: continue                           # (a reflex corner)
            if any(cr(Q[i0], Q[i1], Q[j]) >= 0 and cr(Q[i1], Q[i2], Q[j]) >= 0 and cr(Q[i2], Q[i0], Q[j]) >= 0 for j in idx if j not in (i0, i1, i2)): continue
            out.append((i0, i1, i2)); idx.pop(k); break
        else: return None
    return out + [tuple(idx)]

def free(V, F, UV, tex, box, lo, hi, below, above, body):
    """A glove fused to the body, cut free along the cheapest seam in the face graph within `box`: the glove's and the
    forearm's pieces (see FREE) on one side, the rest of those two bands and the faces past x `body` on the other. An
    edge costs its length, down to 8 % where the surface folds inward (the crease where glove meets body). The glove's
    faces get their own copies of the seam's vertices; both openings are capped (fill_holes)."""
    from scipy.sparse.csgraph import maximum_flow, breadth_first_order
    C = V[F].mean(1); FN = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); FN /= np.maximum(np.linalg.norm(FN, axis=1), 1e-12)[:, None]
    (x0, x1), (y0, y1), (z0, z1) = box
    reg = (C[:, 0] > x0) & (C[:, 0] < x1) & (C[:, 1] > y0) & (C[:, 1] < y1) & (C[:, 2] > z0) & (C[:, 2] < z1)
    def piece(sel, at):
        fs = np.nonzero(sel)[0]; e = np.concatenate([F[fs][:, [0, 1]], F[fs][:, [1, 2]]]); n = len(V)
        _, lab = connected_components(sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)
        lab_f = lab[F[fs, 0]]; near = lab_f[np.argmin(np.linalg.norm(C[fs, :2] - at, axis=1))]
        out = np.zeros(len(F), bool); out[fs[lab_f == near]] = True; return out
    low = reg & (V[F, 2].max(1) < lo); high = reg & (V[F, 2].min(1) > hi)
    src = piece(low, below) | piece(high, above); snk = ((low | high) & ~src) | (reg & (C[:, 0] > body))
    ids = np.nonzero(reg)[0]; idx = -np.ones(len(F), int); idx[ids] = np.arange(len(ids)); n = len(ids)
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); T = np.tile(np.arange(len(F)), 3)
    key = np.minimum(E[:, 0], E[:, 1]).astype(np.int64) * len(V) + np.maximum(E[:, 0], E[:, 1]); o = np.argsort(key, kind='stable')
    key, T, E = key[o], T[o], E[o]; same = np.nonzero(key[1:] == key[:-1])[0]
    fa, fb = T[same], T[same + 1]; L = np.linalg.norm(V[E[same, 0]] - V[E[same, 1]], axis=1); inn = reg[fa] & reg[fb]
    fa, fb, L = fa[inn], fb[inn], L[inn]
    cosa = np.clip((FN[fa] * FN[fb]).sum(1), -1, 1); fold = ((C[fb] - C[fa]) * FN[fa]).sum(1) > 0
    t = np.clip((1 - cosa - 0.05) / 0.45, 0, 1); cap = np.maximum(1, np.round(L * (1 - 0.92 * t * t * (3 - 2 * t) * fold) * 1e5)).astype(np.int32)
    s_, t_ = n, n + 1; inf = np.int32(10 ** 9); S, K = idx[np.nonzero(src)[0]], idx[np.nonzero(snk)[0]]
    G = sp.csr_matrix((np.concatenate([cap, cap, np.full(len(S), inf, np.int32), np.full(len(K), inf, np.int32)]),
                       (np.concatenate([idx[fa], idx[fb], np.full(len(S), s_), K]), np.concatenate([idx[fb], idx[fa], S, np.full(len(K), t_)]))), shape=(n + 2, n + 2))
    G.sum_duplicates(); R = G - maximum_flow(G, s_, t_).flow; R.data[R.data < 0] = 0; R.eliminate_zeros()
    side = breadth_first_order(R, s_, directed=True, return_predecessors=False); gl = np.zeros(len(F), bool); gl[ids[side[side < n]]] = True
    seam = np.intersect1d(np.unique(F[gl]), np.unique(F[reg & ~gl]))
    m = -np.ones(len(V), int); m[seam] = len(V) + np.arange(len(seam)); V = np.vstack([V, V[seam]])
    F = F.copy(); sel = np.isin(F, seam) & gl[:, None]; F[sel] = m[F[sel]]
    V, F, UV, _ = fill_holes(V, F, UV, most=8, big=600, tex=tex.astype(np.float32), clip=True)
    return V, F, UV

def mend_uvs(V, F, UV, shape, most=6.0):
    """Triangles whose texture is stretched over `most` times the median (texels per metre along their most stretched
    edge) cross the atlas's gaps and show its garbage (white and blue streaks on the outboxer's neck: 350 times, a
    stripe on its cheek: 62 times); they take the texture point at the middle of a good neighbour (a flat colour)."""
    h, w = shape[:2]; U = UV * [w, h]
    e3 = np.stack([np.linalg.norm(V[F[:, i]] - V[F[:, (i + 1) % 3]], axis=1) for i in range(3)], 1)
    eu = np.stack([np.linalg.norm(U[:, i] - U[:, (i + 1) % 3], axis=1) for i in range(3)], 1)
    r = (eu / np.maximum(e3, 1e-6)).max(1); bad = r > most * np.median(r)
    UV = UV.copy(); ok = ~bad
    # neighbours through shared edges
    E = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); t = np.tile(np.arange(len(F)), 3)
    key = E[:, 0] * len(V) + E[:, 1]; o = np.argsort(key); key, t = key[o], t[o]
    same = np.nonzero(key[1:] == key[:-1])[0]; A = np.concatenate([np.stack([t[same], t[same + 1]], 1), np.stack([t[same + 1], t[same]], 1)])
    for _ in range(50):
        todo = ~ok[A[:, 0]] & ok[A[:, 1]]
        if not todo.any(): break
        dst, src = A[todo, 0], A[todo, 1]; _, first = np.unique(dst, return_index=True); dst, src = dst[first], src[first]
        UV[dst] = UV[src].mean(1, keepdims=True); ok[dst] = True
    return UV

def sample_at(img, xs, ys, border=cv2.BORDER_REPLICATE, value=0):
    """Bilinear samples of an image at many points (remap wants a 2D map of modest size)."""
    n = len(xs); k = 512; m = -(-n // k) * k
    if n == 0: return np.zeros((0,) + img.shape[2:], img.dtype)                 # (remap refuses an empty map)
    mx = np.full(m, -1, np.float32); my = np.full(m, -1, np.float32); mx[:n] = xs; my[:n] = ys
    out = cv2.remap(img, mx.reshape(-1, k), my.reshape(-1, k), cv2.INTER_LINEAR, borderMode=border, borderValue=value)
    return out.reshape((m,) + img.shape[2:])[:n]
