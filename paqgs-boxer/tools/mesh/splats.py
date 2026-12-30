"""Quad Gaussian splats from the painted mesh (the head as paint.py paints it, the body as body.py does):
  python3 -I tools/mesh/splats.py <infighter|outboxer> [out]  ->  <out>/splats_<name>.json · .bin.gz · _atlas.webp (as the
                                                                runtime reads them: pack_splats), <out>/splats_<name>.jpg (QC:
                                                                the splats as written beside the mesh, still and posed)
A splat is a disc on the surface in the statue's pose (centre, two tangent axes, up to four bones; a model's fighter up to eight). Its paint is not
one colour: it reads a picture of the surface. The splats are put into patches that face one way (each the nearest of
26 directions, joined where they touch), and each patch's surface is drawn straight along its way into an atlas,
past the patch's edge as far as its splats reach (so a splat that overhangs its patch still finds the surface it
covers: no seams). A splat carries where its centre falls in the atlas and how its two axes run there (a 2x2 map), so a
point of the disc reads the atlas where the surface under it was drawn. The mesh's own UVs share one 2048 texture among
the sheet's five statues (2.6 mm a texel here, in some 1000 pieces): too coarse for the drawings' paint, and too broken.
Drawn as in src/splat.ts: opaque, the disc cut where its Gaussian has faded (dithered), a fragment sinking with its
distance from the centre so that of two overlapping discs the nearer centre wins."""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2, scipy.sparse as sp
from scipy.spatial import cKDTree
from scipy.sparse.csgraph import connected_components
from figure import raster, Cam, sample_at
import body, paint, rig

# splat radius (m) at most: on the body, and on the head from 2 cm below the chin up (eased in over the 8 cm below: its
# paint is finer, the eyes drawn from the drawings' eye boxes at 4x); and the atlas's texel there (the sheet draws the
# body at 2.4 mm a pixel)
RADIUS = dict(body=0.012, head=0.006)
TEXEL = dict(body=0.0015, head=0.00075)
# where the surface bends outward, smaller: a flat disc's rim stands off a surface of curvature k by about R^2 k / 2, and
# shows as a bulge on the outline (the outboxer's curls came out blunt, the soles' rims swollen, the limbs' outlines a
# pixel wide at 2 mm a pixel); at most BEND (half a pixel there; 1.75 times the splats of the regions' radii alone),
# down to RMIN. (Bent inward, the rim sinks into the surface and is hidden.)
BEND, RMIN = 0.001, 0.003
# the hair's (a model's fighter: flat.py's part `hair`), finer: a lock's tip is a millimetre or two wide, and discs of
# 3 mm drew the hair's outline 0.5 to 1 mm too thick (chosen 2026-12-29: only the hair finer, the file bigger)
HAIR = dict(bend=0.0005, least=0.0015)
# a model's fighter: smaller too where the skin's weights bend within a disc (bent_radius): at most this much. On the boss's
# hook (as it lands and 9 frames before, ten close-ups at 1 mm) torn / outside the outline: 128 / 315 px without, 267 / 224
# at 0.2, 82 / 254 at 0.1, 54 / 58 at 0.05 (14 % more splats)
BOW = 0.05
# ... and from one place to the next it grows by at most this much of the way between (even_radius). On the boss's guard and hook
# wind-up, with `fill`: outside the outline 346 px without, 202 at 1 (1 % more splats), 134 at 0.5 (7 % more); torn 0, 0, 9
GROW = 1.0
# centres at least this many radii apart (each its own; normals more than 73 degrees apart do not count, so the two faces
# of an ear or a curl both get theirs): where the radius is even, every point of the surface then lies within about 0.7 R of
# a centre, where the disc is solid to 0.85 R (its edge is dithered from there to R). Where it is not, a small disc keeps a
# large one's centre away from a place it does not reach itself: `fill` puts discs on what no disc covers to COVER of its R
SPACING, COVER = 0.7, 0.85
CUT = (0.72, 0.28)  # the disc is cut at r^2 > 0.72 + 0.28 * dither (as src/splat.ts)
SINK = 1.5          # a fragment sinks by this many spacings at the disc's edge (r = 1)
DIRS = np.array([(i, j, k) for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1) if (i, j, k) != (0, 0, 0)], float)
DIRS /= np.linalg.norm(DIRS, axis=1, keepdims=True)
SIGNS = np.array([[1, 1], [1, -1], [-1, 1], [-1, -1]], float)
CONE = np.cos(np.deg2rad(45))   # no splat more than this far off its patch's way

def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

def region(B, z, k):
    """`k` (RADIUS or TEXEL) at heights z: the head's up to 2 cm below the chin, the body's from 10 cm below it."""
    return k['head'] + (k['body'] - k['head']) * paint.sstep(B['chin'] - 0.02, B['chin'] - 0.10, z)

def vertex_radius(B):
    """Each corner's splat radius: its region's, or less where the surface bends outward (the largest outward
    curvature along the edges from it: the turn of the normal along the edge over its length)."""
    V, F, N = B['V'], B['F'], B['N']; E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
    d = V[E[:, 1]] - V[E[:, 0]]; k = np.maximum(((N[E[:, 1]] - N[E[:, 0]]) * d).sum(1) / np.maximum((d * d).sum(1), 1e-12), 0)
    kv = np.zeros(len(V)); np.maximum.at(kv, E[:, 0], k); np.maximum.at(kv, E[:, 1], k); hair = B.get('hair', np.zeros(len(V), bool))
    return np.clip(np.sqrt(2 * np.where(hair, HAIR['bend'], BEND) / np.maximum(kv, 1e-6)), np.where(hair, HAIR['least'], RMIN), region(B, V[:, 2], RADIUS))

def hair_of(B):
    """Which corners of a model's fighter are hair (flat.py's parts, from the paint and the place)."""
    import flat
    P = flat.analyse(B); return P['tag'][P['part']] == flat.TAGS.index('hair')

def bent_radius(B, Rv):
    """`Rv`, less where the skin's weights bend within a disc: a disc is carried by its centre and the ends of its axes, so
    it stays flat where the skin under it folds or fans out, and its rim stands off. The bend is how far the weights
    halfway along an axis are from the middle of its ends' (summed over the bones); it goes as the radius squared, so
    the radius is what brings it to BOW."""
    V, N = B['V'], B['N']; U, W = frames(N); R = Rv[:, None]; at = lambda P: weights_at(B, P, N); C = at(V)
    bend = np.max([np.abs(at(V + a * R) + at(V - a * R) - 2 * C).sum(1) for a in (U, W, unit(U + W), unit(U - W))], 0) / 2
    return np.maximum(Rv * np.sqrt(BOW / np.maximum(bend, BOW)), np.minimum(Rv, RMIN))          # (the hair's may be under RMIN already)

def even_radius(B, Rv):
    """`Rv`, growing over the surface by at most GROW of the way gone, so that a corner next to a bend is not given a
    region's disc that reaches over it (a fingertip's side), and neighbours are near one size (see SPACING)."""
    V, F = B['V'], B['F']; E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); L = GROW * np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1); R = Rv.copy()
    while True:
        P = R.copy(); np.minimum.at(R, E[:, 0], P[E[:, 1]] + L); np.minimum.at(R, E[:, 1], P[E[:, 0]] + L)
        if (P - R).max() < 1e-6: return R

def radius(B, t, b):
    """At points of the surface: the corners' radii blended, at most the region's there (so a radius is at most 8 texels)."""
    F = B['F']; return np.minimum((B['Rv'][F[t]] * b).sum(1), region(B, (B['V'][F[t]][..., 2] * b).sum(1), RADIUS))

def paint_of(B):
    """The colour at points of the surface: the model's own (`colour`: tools/mesh/model.py's fighters, from their texture)
    or body.py's."""
    return B['colour'] if 'colour' in B else (lambda t, b: body.colour(B, t, b))

def areas(V, F): return 0.5 * np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1)

def on_surface(B, t, b):
    V, F = B['V'], B['F']; X = (V[F[t]] * b[..., None]).sum(1); N = unit((B['N'][F[t]] * b[..., None]).sum(1)); return X, N

def graph(X, N, D, reach):
    """Pairs closer than reach(Di, Dj) (which grows with both) whose normals are within 73 degrees, as a symmetric sparse
    graph. Found between classes of D (each 1.5 times the last): one reach for all would pair the small ones' crowds."""
    n = len(X); cls = np.floor(np.log(D / D.min()) / np.log(1.5)).astype(int); I = []; J = []
    idx = {c: np.nonzero(cls == c)[0] for c in np.unique(cls)}; tree = {c: cKDTree(X[v]) for c, v in idx.items()}
    for c1 in idx:
        for c2 in idx:
            if c2 < c1: continue
            m = tree[c1].sparse_distance_matrix(tree[c2], float(reach(D[idx[c1]].max(), D[idx[c2]].max())), output_type='ndarray')
            i, j = idx[c1][m['i']], idx[c2][m['j']]; keep = (m['v'] < reach(D[i], D[j])) & ((N[i] * N[j]).sum(1) > 0.3) & (i != j)
            I.append(i[keep]); J.append(j[keep])
    i, j = np.concatenate(I), np.concatenate(J)
    return sp.coo_matrix((np.ones(2 * len(i), bool), (np.r_[i, j], np.r_[j, i])), shape=(n, n)).tocsr()

def place(B, over=4, seed=0):
    """The centres: Poisson-disc samples over the surface (from `over` times as many random points, area-weighted by the
    density wanted, each kept unless a kept one lies within its spacing)."""
    V, F = B['V'], B['F']; rng = np.random.default_rng(seed); A = areas(V, F); zc = V[F].mean(1)[:, 2]
    dens = A / (SPACING * B['Rv'][F].mean(1)) ** 2; n = int(over * dens.sum())
    t = rng.choice(len(F), n, p=dens / dens.sum()); u = rng.random((n, 2)); r = np.sqrt(u[:, 0])
    b = np.stack([1 - r, r * (1 - u[:, 1]), r * u[:, 1]], 1).astype(np.float32); X, N = on_surface(B, t, b); D = SPACING * radius(B, t, b)
    G = graph(X, N, D, lambda a, b: (a + b) / 2)
    alive = np.ones(n, bool); keep = []
    for k in rng.permutation(n):
        if alive[k]: keep.append(k); alive[G.indices[G.indptr[k]:G.indptr[k + 1]]] = False
    k = np.array(keep); return fill(B, t[k], b[k], rng)

def fill(B, t, b, rng, over=24, near=16):
    """The centres `t`, `b` and more, where the surface lies outside every disc's solid part: looked for at `over` random
    points a disc (area-weighted by the density wanted); each point found open gets a disc unless one just put covers it."""
    V, F = B['V'], B['F']; X, N = on_surface(B, t, b); R = radius(B, t, b); dens = areas(V, F) / B['Rv'][F].mean(1) ** 2; n = over * len(t)
    t2 = rng.choice(len(F), n, p=dens / dens.sum()); u = rng.random((n, 2)); r = np.sqrt(u[:, 0])
    b2 = np.stack([1 - r, r * (1 - u[:, 1]), r * u[:, 1]], 1).astype(np.float32); Q, M = on_surface(B, t2, b2)
    d, i = cKDTree(X).query(Q, near, workers=-1); open_ = ~((d < COVER * R[i]) & ((N[i] * M[:, None]).sum(-1) > 0.3)).any(1)
    t2, b2, Q, M = t2[open_], b2[open_], Q[open_], M[open_]; S = radius(B, t2, b2); tree = cKDTree(Q); alive = np.ones(len(Q), bool); keep = []
    for k in range(len(Q)):
        if alive[k]: j = np.array(tree.query_ball_point(Q[k], COVER * S[k])); alive[j[(M[j] @ M[k]) > 0.3]] = False; keep.append(k)
    return np.concatenate([t, t2[keep]]), np.concatenate([b, b2[keep]])

def frames(N):
    """Two tangent axes for each normal."""
    ref = np.where(np.abs(N[:, 2:3]) < 0.9, [[0, 0, 1.0]], [[1.0, 0, 0]]); U = unit(np.cross(ref, N)); return U, np.cross(N, U)

def layout(X, N, R, T, U, W, m):
    """A patch's frame (way, origin, in-plane axes, texel) and the box its splats' discs need in the atlas (texels)."""
    a = unit(N[m].sum(0)); o = X[m].mean(0); Q = X[m] - o; Q -= np.outer(Q @ a, a)
    e1 = unit(np.linalg.svd(Q, full_matrices=False)[2][0]) if len(m) > 1 and np.abs(Q).max() > 0 else frames(a[None])[0][0]
    e2 = np.cross(a, e1); tau = T[m].min()
    C = (X[m][:, None] + R[m][:, None, None] * (SIGNS[None, :, :1] * U[m][:, None] + SIGNS[None, :, 1:] * W[m][:, None])).reshape(-1, 3) - o
    uv = np.stack([C @ e1, C @ e2], 1) / tau; lo = np.floor(uv.min(0)) - 2; hi = np.ceil(uv.max(0)) + 2
    return dict(a=a, o=o, e1=e1, e2=e2, tau=tau, lo=lo, w=int(hi[0] - lo[0]), h=int(hi[1] - lo[1]))

def patches(X, N, R, T, U, W):
    """Each splat's patch: first the nearest of the 26 directions and the texel (in steps of 25 %), joined where splats
    touch (within 1.6 spacings); then touching patches merged where that saves atlas (the boxes their discs need: one
    box for both smaller than the two; the biggest saving first), as long as every splat of the merged one stays within
    CONE of its way (the wider the cone, the more a texel is drawn out on the surface) and its texels within 30 % of each
    other. A patch is drawn at its finest texel, so a coarse splat in a fine patch spans too many texels for the 2x2
    map's int8 (JMAX): the texel steps keep the body's splats out of the head's patches. Returns the labels and each
    patch's layout."""
    import heapq
    n = len(X); D = SPACING * R; cls = np.argmax(N @ DIRS.T, 1) * 64 + np.floor(np.log(T / T.min()) / np.log(1.25)).astype(int)
    G = graph(X, N, D, lambda a, b: 1.6 * np.maximum(a, b)).tocoo()
    same = cls[G.row] == cls[G.col]
    k, lab = connected_components(sp.coo_matrix((np.ones(same.sum()), (G.row[same], G.col[same])), shape=(n, n)), directed=False)
    mem = [np.nonzero(lab == p)[0] for p in range(k)]; box = [layout(X, N, R, T, U, W, m) for m in mem]; cost = [b['w'] * b['h'] for b in box]
    ver = [0] * k; adj = [set() for _ in range(k)]
    for p, q in set(zip(lab[G.row].tolist(), lab[G.col].tolist())):
        if p != q: adj[p].add(q)
    alive = np.ones(k, bool); heap = []
    def push(p, q):
        both = np.r_[mem[p], mem[q]]; a = unit(N[both].sum(0))
        if (N[both] @ a).min() < CONE or T[both].max() > 1.3 * T[both].min(): return
        bx = layout(X, N, R, T, U, W, both); save = cost[p] + cost[q] - bx['w'] * bx['h']
        if save > 0: heapq.heappush(heap, (-save, p, q, ver[p], ver[q]))
    for p in range(k):
        for q in adj[p]:
            if p < q: push(p, q)
    while heap:
        _, p, q, vp, vq = heapq.heappop(heap)
        if not (alive[p] and alive[q]): continue
        if (vp, vq) != (ver[p], ver[q]): push(p, q); continue              # (one of them has grown since)
        mem[p] = np.r_[mem[p], mem[q]]; box[p] = layout(X, N, R, T, U, W, mem[p]); cost[p] = box[p]['w'] * box[p]['h']; ver[p] += 1
        alive[q] = False; adj[p] |= adj[q]; adj[p] -= {p, q}
        for r in adj[q] - {p}: adj[r].discard(q); adj[r].add(p)
        for r in adj[p]: push(min(p, r), max(p, r))
    keep = np.nonzero(alive)[0]; lab = np.zeros(n, int)
    for i, p in enumerate(keep): lab[mem[p]] = i
    return lab, [box[p] for p in keep]

class Flat:
    """A patch's camera: straight along `a` (from its side), texel `tau`, `off` the texel of the origin."""
    def __init__(self, o, e1, e2, a, tau, off, w, h): self.o, self.e1, self.e2, self.a, self.tau, self.off, self.w, self.h = o, e1, e2, a, tau, off, w, h
    def uv(self, X): Q = np.asarray(X) - self.o; return np.stack([Q @ self.e1, Q @ self.e2], -1) / self.tau + self.off
    def project(self, X): return self.uv(X), -(np.asarray(X) - self.o) @ self.a

def jacobian(cam, U, W, R):
    """Texels a unit of a disc's axes, in a patch's camera: rows u, v; columns the axes."""
    return (R / cam.tau)[:, None, None] * np.stack([np.stack([U @ cam.e1, W @ cam.e1], -1), np.stack([U @ cam.e2, W @ cam.e2], -1)], 1)

def discs(cam, c, J, pad=2):
    """The texels a patch's discs cover (as 20-gons), and `pad` more around them (for the bilinear reads at the rim)."""
    th = np.linspace(0, 2 * np.pi, 20, endpoint=False); ring = np.stack([np.cos(th), np.sin(th)], 1)
    pts = np.round((c[:, None] + np.einsum('nij,kj->nki', J, ring) - 0.5) * 16).astype(np.int32); mk = np.zeros((cam.h, cam.w), np.uint8)
    for poly in pts: cv2.fillConvexPoly(mk, poly, 1, cv2.LINE_8, 4)
    return cv2.dilate(mk, np.ones((3, 3), np.uint8), iterations=pad).astype(bool)

def pack(masks, slack=1.3):
    """Places for the patches' masks in one atlas, each as drawn or turned over (transposed): the biggest first, each
    where it reaches least far down, resting on what is already placed column by column (a skyline that follows the
    masks' own outlines, so a curved band and its neighbour nest). Returns the width, the height, and per mask
    (x, y, transposed)."""
    from numpy.lib.stride_tricks import sliding_window_view
    area = sum(int(m.sum()) for m in masks); Wa = int(np.ceil(max(np.sqrt(area * slack), max(min(m.shape) for m in masks) + 1) / 4) * 4)
    sky = np.zeros(Wa, int); at = [None] * len(masks)
    for i in np.argsort([-max(m.shape) for m in masks], kind='stable'):
        best = None
        for tr in (False, True):
            mk = masks[i].T if tr else masks[i]; h, w = mk.shape
            if w > Wa: continue
            occ = mk.any(0); top = mk.argmax(0); bot = h - 1 - mk[::-1].argmax(0)
            y0 = np.maximum(np.where(occ[None], sliding_window_view(sky, w) - top[None], 0).max(1), 0); reach = y0 + bot[occ].max() + 1
            j = int(np.argmin(reach))
            if best is None or reach[j] < best[0]: best = (reach[j], j, int(y0[j]), tr, occ, bot, w)
        _, x0, y0, tr, occ, bot, w = best; at[i] = (x0, y0, tr); sky[x0:x0 + w] = np.where(occ, y0 + bot + 1, sky[x0:x0 + w])
    return Wa, int(np.ceil(sky.max() / 4) * 4), at

def bake(B, t, b, rings=2):
    """The splats' patches drawn into one atlas. Returns the atlas (BGR), and per splat its centre in it and its 2x2 map
    (texels a unit of the disc's axes), with the patches. `B['layers']` (names to paints, as paint_of's): the same
    patches drawn with those paints too, into B['atlases'] (the same places: another paint, the surface's normals)."""
    V, F = B['V'], B['F']; X, N = on_surface(B, t, b); R = radius(B, t, b); T = region(B, X[:, 2], TEXEL); U, W = frames(N); lab, lay = patches(X, N, R, T, U, W); ax = np.array([L['a'] for L in lay])
    Nt = unit(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); C = V[F].mean(1)
    # each triangle's patch: that of the nearest splat facing its way; then grown by `rings` rings over shared corners
    d, k = cKDTree(X).query(C, 6); ok = (N[k] * Nt[:, None]).sum(-1) > 0.3; first = np.where(ok.any(1), ok.argmax(1), 0)
    tlab = lab[k[np.arange(len(F)), first]]
    VT = sp.coo_matrix((np.ones(F.size, bool), (F.ravel(), np.repeat(np.arange(len(F)), 3))), shape=(len(V), len(F))).tocsr()
    P = []
    for p in range(len(lay)):
        m = lab == p; L = lay[p]; a = L['a']; cam = Flat(L['o'], L['e1'], L['e2'], a, L['tau'], -L['lo'], L['w'], L['h'])
        tri = tlab == p; tri[t[m]] = True        # (with the triangles under its splats: a patch smaller than a triangle has none of its own)
        for _ in range(rings): tri = np.asarray(VT[np.unique(F[tri])].sum(0)).ravel() > 0
        tri &= Nt @ a > 0.05
        zb, tid, bc = raster(V, F[tri], cam); mk = discs(cam, cam.uv(X[m]), jacobian(cam, U[m], W[m], R[m])); tid[~mk] = -1
        hit = tid >= 0; tid[hit] = np.nonzero(tri)[0][tid[hit]]
        P.append(dict(cam=cam, tid=tid, bc=bc, mask=mk))
    hits = np.array([(q['tid'] >= 0).sum() for q in P])
    if hits.min() == 0: print(f'  ! patches that see no surface: {(hits == 0).sum()}')
    print(f'  radius (mm) p5/50/95: {np.round(np.percentile(R, [5, 50, 95]) * 1000, 1)}; under the region\'s: {np.mean(R < region(B, X[:, 2], RADIUS) - 1e-5):.0%}')
    print(f'  splats {len(X)}, patches {len(P)} (splats a patch: median {int(np.median(np.bincount(lab)))}, most {np.bincount(lab).max()}); '
          f'splats more than 45 degrees off their patch\'s way: {int(((N * ax[lab]).sum(1) < CONE - 1e-6).sum())}')
    # the paint at every texel that sees the surface, in one go
    tid = np.concatenate([q['tid'][q['tid'] >= 0] for q in P]); bc = np.concatenate([q['bc'][q['tid'] >= 0] for q in P])
    paint_ = paint_of(B); col = np.concatenate([paint_(tid[s:s + 200000], bc[s:s + 200000]) for s in range(0, len(tid), 200000)]).astype(np.uint8)
    Wa, Ha, at = pack([q['mask'] for q in P])
    uvc = np.zeros((len(X), 2)); J = np.zeros((len(X), 2, 2))
    def drawn(col):
        atlas = np.zeros((Ha, Wa, 3), np.uint8); s = 0
        for p, q in enumerate(P):
            c = q['cam']; h, w = c.h, c.w; hit = q['tid'] >= 0; tile = np.zeros((h, w, 3), np.uint8); tile[hit] = col[s:s + hit.sum()]; s += hit.sum()
            if hit.any() and not hit[q['mask']].all():   # texels off the surface (past the outline) take the nearest one on it
                _, near = cv2.distanceTransformWithLabels((~hit).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
                src = np.zeros(near.max() + 1, int); ys, xs = np.nonzero(hit); src[near[ys, xs]] = ys * w + xs; tile = tile.reshape(-1, 3)[src[near]].reshape(h, w, 3)
            x0, y0, tr = at[p]; mk = q['mask']; m = lab == p; uv = c.uv(X[m]); Jm = jacobian(c, U[m], W[m], R[m])
            if tr: tile, mk, uv, Jm = tile.transpose(1, 0, 2), mk.T, uv[:, ::-1], Jm[:, ::-1]
            dst = atlas[y0:y0 + mk.shape[0], x0:x0 + mk.shape[1]]; dst[mk] = tile[mk]; uvc[m] = uv + [x0, y0]; J[m] = Jm
        return atlas
    atlas = drawn(col)
    if B.get('layers'):
        B['atlases'] = {k: drawn(np.concatenate([f(tid[s:s + 200000], bc[s:s + 200000]) for s in range(0, len(tid), 200000)]).astype(np.uint8)) for k, f in B['layers'].items()}
    print(f'  atlas {Wa} x {Ha} ({Wa * Ha / 1e6:.2f} M texels; the discs take {sum(q["mask"].sum() for q in P) / (Wa * Ha):.0%})')
    return atlas, uvc, J, lab, ax, U, W, R

JMAX = 12.0         # the 2x2 maps are stored as int8 of this many texels (a disc's radius is at most 8 x 1.3 texels)
WEBP = 92           # the atlas's WebP quality (lossless is 4 times the size; at 92 a texel is off by about 2 levels)

def three(P): return np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)
def figure_of(Q): return np.stack([Q[..., 0], -Q[..., 2], Q[..., 1]], -1)

def pack_splats(S, B, atlas, mass=None, shape=None, skeleton=None):
    """The splats as the runtime reads them (three.js coordinates; little-endian, one array after another):
    centre uint16 x3 (in the box lo..hi), axes int8 x6 (U, V times radius / R), atlas place uint16 x2 (1/16 texel),
    2x2 map int8 x4 (/ JMAX texels: du/dU, du/dV, dv/dU, dv/dV), bones uint8 x4, weights uint8 x4 (summing to 255);
    and in format 2 (`gU` in S: meta `v` 2, 36 bytes a splat) the bones' weights' change over one radius along U and
    along V, int8 x4 each (/ 127). Format 3 (`v` 3, 52 bytes) is the same with eight bones a splat (x8 for x4). With the meta (JSON: with `mass`, mass.py's per-bone masses and their middles,
    `shape`, rig.py's soles and balls, and `skeleton`, a model's bones, parents, rest pose, bind, lift and deform bones in
    place of B's) and the atlas (WebP)."""
    X = three(S['X']); lo = X.min(0) - 1e-4; hi = X.max(0) + 1e-4; Rm = float(S['R'].max())
    pos = np.round((X - lo) / (hi - lo) * 65535).astype(np.uint16)
    ax = np.clip(np.round(np.concatenate([three(S['U']), three(S['W'])], 1) * (S['R'] / Rm)[:, None] * 127), -127, 127).astype(np.int8)
    assert np.abs(S['J']).max() <= JMAX and S['uv'].max() * 16 < 65535
    uv = np.round(S['uv'] * 16).astype(np.uint16); J = np.clip(np.round(S['J'].reshape(-1, 4) / JMAX * 127), -127, 127).astype(np.int8)
    w = S['w'] * 255; wi = np.floor(w).astype(int); short = 255 - wi.sum(1)
    for k in range(w.shape[1]):                                            # (the largest remainders take what is left)
        o = np.argsort(-(w - wi), 1)[:, k]; add = short > 0; wi[np.arange(len(w))[add], o[add]] += 1; short -= add
    ok, webp = cv2.imencode('.webp', atlas, [cv2.IMWRITE_WEBP_QUALITY, WEBP])
    ref, bind, lift = B['skel']
    meta = dict(name=B['name'], n=len(X), lo=lo.tolist(), hi=hi.tolist(), R=Rm, sink=SINK * SPACING, cut=CUT, jmax=JMAX, atlas=[atlas.shape[1], atlas.shape[0]],
                bones=rig.BONES, parent=rig.PARENT, ref={k: np.round(v, 5).tolist() for k, v in ref.items()}, bind={k: np.round(v, 5).tolist() for k, v in bind.items()}, lift=round(float(lift), 5))
    if skeleton is not None: meta.update(skeleton)
    if mass is not None: meta['mass'] = mass
    if shape is not None: meta['shape'] = shape
    arrays = [pos, ax, uv, J, S['bone'].astype(np.uint8), wi.astype(np.uint8)]
    if 'gU' in S:
        meta['v'] = 3 if S['bone'].shape[1] == 8 else 2; arrays += [np.clip(np.round(S[k] * 127), -127, 127).astype(np.int8) for k in ('gU', 'gV')]
    data = b''.join(a.astype(a.dtype.newbyteorder('<')).tobytes() for a in arrays)
    return meta, data, webp.tobytes()

def unpack_splats(meta, data, webp):
    """The splats back from what the runtime reads (figure coordinates), for the QC: it draws what ships."""
    n = meta['n']; off = 0
    def take(dt, k):
        nonlocal off; a = np.frombuffer(data, dt, n * k, off).reshape(n, k); off += a.nbytes; return a
    v = meta.get('v', 1); K = 8 if v >= 3 else 4
    pos, ax, uv, J, bone, w = take('<u2', 3), take('i1', 6), take('<u2', 2), take('i1', 4), take('u1', K), take('u1', K)
    g = dict(gU=take('i1', K) / 127.0, gV=take('i1', K) / 127.0) if v >= 2 else {}
    lo, hi = np.array(meta['lo']), np.array(meta['hi']); X = figure_of(lo + pos / 65535 * (hi - lo))
    UR = figure_of(ax[:, :3] / 127 * meta['R']); WR = figure_of(ax[:, 3:] / 127 * meta['R']); R = np.linalg.norm(UR, axis=1)
    atlas = cv2.imdecode(np.frombuffer(webp, np.uint8), cv2.IMREAD_COLOR)
    return dict(X=X, U=UR / R[:, None], W=WR / R[:, None], R=R, uv=uv / 16.0, J=J.reshape(n, 2, 2) / 127 * meta['jmax'], bone=bone.astype(int), w=w / 255.0, **g), atlas

def build(name, cache=None, layers=None):
    """The splats of a fighter: a model's (a card in tools/characters: from_model, eight bones a splat with their weights' changes: format 3)
    or body.py's. `layers`: for a model, a function of B giving more paints to draw into the same atlas places (bake)."""
    import model
    if model.card(name):
        B = from_model(name, cache); B['hair'] = hair_of(B); B['Rv'] = even_radius(B, bent_radius(B, vertex_radius(B))); t, b = place(B)
        if layers: B['layers'] = layers(B)
        atlas, uvc, J, lab, ax, U, W, R = bake(B, t, b); X, N = on_surface(B, t, b)
        return B, with_bones(B, dict(X=X, N=N, U=U, W=W, R=R, uv=uvc, J=J, patch=lab, t=t, b=b)), atlas
    B = body.build(name); B['Rv'] = vertex_radius(B); t, b = place(B); atlas, uvc, J, lab, ax, U, W, R = bake(B, t, b); X, N = on_surface(B, t, b)
    Wx = (B['Wv'][B['F'][t]] * b[..., None]).sum(1); top = np.argsort(-Wx, 1)[:, :4]; w = np.take_along_axis(Wx, top, 1); w /= w.sum(1, keepdims=True)
    S = dict(X=X, N=N, U=U, W=W, R=R, uv=uvc, J=J, bone=top, w=w, patch=lab, t=t, b=b)
    return B, S, atlas

# ── the splats drawn as src/splat.ts draws them (for the QC) ────────────────────────────────────────────────────────
def ign(x, y): return np.modf(52.9829189 * np.modf(0.06711056 * x + 0.00583715 * y)[0])[0]

def render(S, atlas, cam, X=None, U=None, W=None, bg=70, depth=False):
    """The splats (at X with axes U, W: the statue's pose unless given) through an orthographic Cam: per pixel the colour
    and whether a splat covers it (`depth`: how far the splat shown lies as well, inf where there is none). The splats go
    in order of size, so that one long disc does not widen the window every other is looked for in."""
    X = S['X'] if X is None else X; U = S['U'] if U is None else U; W = S['W'] if W is None else W; R = S['R']
    c, zc = cam.project(X); a, za = cam.project(X + U * R[:, None]); bv, zb = cam.project(X + W * R[:, None]); A = a - c; Bv = bv - c; dza = za - zc; dzb = zb - zc
    sink = SINK * SPACING * R; zbuf = np.full(cam.h * cam.w, np.inf); out = np.full((cam.h * cam.w, 3), bg, np.float32)
    det = A[:, 0] * Bv[:, 1] - A[:, 1] * Bv[:, 0]; ok = np.abs(det) > 1e-3
    half = np.maximum(np.abs(A[:, 0]) + np.abs(Bv[:, 0]), np.abs(A[:, 1]) + np.abs(Bv[:, 1])); todo = np.nonzero(ok)[0]; todo = todo[np.argsort(half[todo], kind='stable')]; s = 0
    while s < len(todo):
        win = lambda n: (lambda i: (i, int(np.ceil(half[i[-1]])) + 1))(todo[s:s + n]); most = lambda k: max(200, int(4e6 // (2 * k + 1) ** 2))
        idx, k = win(4000)
        if len(idx) > most(k): idx, k = win(most(k))         # (as many as fit at the window the largest of them needs)
        s += len(idx)
        g = np.arange(-k, k + 1); gx, gy = np.meshgrid(g, g); px = np.floor(c[idx, 0])[:, None] + gx.ravel()[None]; py = np.floor(c[idx, 1])[:, None] + gy.ravel()[None]
        qx = px + 0.5 - c[idx, 0:1]; qy = py + 0.5 - c[idx, 1:2]; d = det[idx][:, None]
        x = (qx * Bv[idx, 1:2] - qy * Bv[idx, 0:1]) / d; y = (A[idx, 0:1] * qy - A[idx, 1:2] * qx) / d; r2 = x * x + y * y
        keep = (r2 <= CUT[0] + CUT[1] * ign(px + 0.5, cam.h - py - 0.5)) & (px >= 0) & (px < cam.w) & (py >= 0) & (py < cam.h)   # (rows counted up, as gl_FragCoord)
        si = np.broadcast_to(idx[:, None], keep.shape)[keep]; x, y, r2 = x[keep], y[keep], r2[keep]; pix = (py[keep] * cam.w + px[keep]).astype(np.int64)
        if not len(pix): continue                            # (all of them out of the picture)
        z = zc[si] + x * dza[si] + y * dzb[si] + sink[si] * r2
        o = np.lexsort((z, pix)); first = np.r_[True, pix[o][1:] != pix[o][:-1]]; o = o[first]; pix, z, si, x, y = pix[o], z[o], si[o], x[o], y[o]
        better = z < zbuf[pix]; pix, z, si, x, y = pix[better], z[better], si[better], x[better], y[better]
        uv = S['uv'][si] + np.einsum('nij,nj->ni', S['J'][si], np.stack([x, y], 1))
        zbuf[pix] = z; out[pix] = sample_at(atlas, uv[:, 0] - 0.5, uv[:, 1] - 0.5)
    out, zbuf = out.reshape(cam.h, cam.w, 3), zbuf.reshape(cam.h, cam.w)
    return (out, np.isfinite(zbuf), zbuf) if depth else (out, np.isfinite(zbuf))

def mesh_render(B, cam, V=None, bg=70):
    V = B['V'] if V is None else V; zb, tid, bc = raster(V, B['F'], cam); m = tid >= 0; img = np.full((cam.h, cam.w, 3), bg, np.float32)
    img[m] = paint_of(B)(tid[m], bc[m]); return img, m

def compare(a, ma, b, mb):
    both = ma & mb; d = np.abs(a[both] - b[both]).mean(1); mse = ((a[both] - b[both]) ** 2).mean()
    return dict(iou=(ma & mb).sum() / max((ma | mb).sum(), 1), mae=float(d.mean()), p99=float(np.percentile(d, 99)), psnr=float(10 * np.log10(255 ** 2 / max(mse, 1e-9))))

def posed(B, S, rots, move=None, fist=1.0):
    """The mesh's corners and the splats (centres, axes times radius) moved into a pose by the rig's skinning, in figure
    coordinates, the soles kept on the floor. A splat's centre moves by the bones at its centre; the ends of its axes by
    the same bones with the weights they have there (formats 2, 3: the weights plus their change along the axis, over
    their sum), so the disc stretches and turns with the skin under it (as the runtime moves its four corners: the
    centre plus or minus the moved axes). A model's fighter (B['model']) moves by tools/mesh/model.py's skinning, deform
    bones and all (the fist closed by `fist`)."""
    th = lambda P: np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); fig = lambda Q: np.stack([Q[:, 0], -Q[:, 2], Q[:, 1]], 1)
    if B.get('model'):
        import model
        A, t = model.skin_mats(B['skel'], rots, move, fist)
        def mv(P, idx, w):
            w = np.asarray(w, float); M = (w[..., None, None] * A[idx]).sum(1); T = (w[..., None] * t[idx]).sum(1)
            return fig((np.einsum('nij,nj->ni', M, th(P)) + T) / w.sum(1, keepdims=True))
    else:
        mv = lambda P, idx, w: fig(rig.pose(th(P), idx, np.asarray(w, float) / np.asarray(w, float).sum(1, keepdims=True), *B['skel'], rots))
    V = mv(B['V'], B['idx'], B['w']); dz = np.array([0, 0, -V[:, 2].min()])
    X = mv(S['X'], S['bone'], S['w']); R = S['R'][:, None]
    wu, wv = (S['w'] + S['gU'], S['w'] + S['gV']) if 'gU' in S else (S['w'], S['w'])
    U = (mv(S['X'] + S['U'] * R, S['bone'], wu) - X) / R; W = (mv(S['X'] + S['W'] * R, S['bone'], wv) - X) / R
    return V + dz, X + dz, U, W

def weights_at(B, Q, N, near=16):
    """The skin's weights (every bone's) at the surface point nearest to each of Q that faces as N does."""
    V, F, Wv = B['V'], B['F'], B['Wv']; tri = V[F]; n = unit(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])); _, k = cKDTree(tri.mean(1)).query(Q, near)
    best = np.full(len(Q), np.inf); out = np.zeros((len(Q), Wv.shape[1]))
    for f in k.T:
        a, b, c = tri[f, 0], tri[f, 1], tri[f, 2]; v0, v1, v2 = b - a, c - a, Q - a; dot = lambda p, q: (p * q).sum(1)
        d00, d01, d11, d20, d21 = dot(v0, v0), dot(v0, v1), dot(v1, v1), dot(v2, v0), dot(v2, v1); den = np.maximum(d00 * d11 - d01 * d01, 1e-18)
        w1, w2 = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den; u = np.clip(np.stack([1 - w1 - w2, w1, w2], 1), 0, 1); u /= u.sum(1, keepdims=True)
        e = np.linalg.norm((tri[f] * u[..., None]).sum(1) - Q, axis=1) + np.where(dot(n[f], N) > 0.3, 0, 1); m = e < best       # (a metre off if it faces another way)
        best[m] = e[m]; out[m] = (Wv[F[f]] * u[..., None]).sum(1)[m]
    return out

def with_bones(B, S, K=8):
    """The splats with K bones each: those that weigh most over the disc (its centre twice, the four ends of its axes), with
    the skin's weights at the centre, and their change over one radius along U and along V (central differences)."""
    R = S['R'][:, None]; N = np.cross(S['U'], S['W']); at = lambda P: weights_at(B, P, N)
    C = at(S['X']); E = [at(S['X'] + s * S[a] * R) for a in 'UW' for s in (1, -1)]; top = np.argsort(-(2 * C + sum(E)), 1, kind='stable')[:, :K]
    own = lambda A: (lambda w: w / np.maximum(w.sum(1, keepdims=True), 1e-9))(np.take_along_axis(A, top, 1)); e = [own(x) for x in E]
    return dict(S, bone=top, w=own(C), gU=(e[0] - e[1]) / 2, gV=(e[2] - e[3]) / 2)

def from_model(name, cache=None):
    """A fighter of tools/mesh/model.py (a T-pose GLB and its card) as this file's source: the mesh, its skin weights
    over the control and deform bones, and its paint (the texture's colour where the UVs put each point)."""
    import model
    from figure import texcol
    M = model.build(name, cache); V, F = M['V'], M['F']; Wv = np.zeros((len(V), len(model.ALL)), np.float32); np.put_along_axis(Wv, M['idx'], M['w'], 1)
    UV, tex = M['UV'], M['tex']
    colour = lambda t, b: texcol((UV[t] * b[..., None]).sum(1), tex)
    return dict(name=name, V=V, F=F, N=M['N'], chin=M['J']['chin'][2], mouth=M['J']['mouth'][2], J=M['J'], skel=M['skel'], idx=M['idx'], w=M['w'], Wv=Wv, colour=colour, M=M, model=True)

if __name__ == '__main__':
    name = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else '.'; os.makedirs(out, exist_ok=True)
    import gzip
    import mass
    B, S, atlas = build(name, out)
    if B.get('model'):
        import model
        mt, notes = model.meta(B['M']); sk = {k: mt[k] for k in ('bones', 'parent', 'ref', 'bind', 'lift', 'deform')}
        meta, data, webp = pack_splats(S, B, atlas, mt['mass'], mt['shape'], sk); print('  weighed:', notes)
    else: meta, data, webp = pack_splats(S, B, atlas, mass.for_runtime(mass.build(name)), rig.shape(B['V'], B['idx'], B['w'], B['J'], B['skel']))
    base = os.path.join(out, f'splats_{name}')
    json.dump(meta, open(base + '.json', 'w')); open(base + '.bin.gz', 'wb').write(gzip.compress(data, 9, mtime=0)); open(base + '_atlas.webp', 'wb').write(webp)
    print(f'  written: {meta["n"]} splats, {len(gzip.compress(data, 9, mtime=0)) / 1024:.0f} KB (gzip of {len(data) / 1024:.0f} KB) + atlas {len(webp) / 1024:.0f} KB (WebP {WEBP})')
    S, atlas = unpack_splats(meta, data, webp)                     # (the QC draws what is written)
    rows = []
    for pose, ppm, h, w, up, yaws in ((None, 500, 1000, 520, None, (0, 45, 90, 135, 180, 270)), (None, 2000, 640, 560, B.get('mouth', B['chin']) + 0.11, (0, 35, 90, 180)),
                                      ('guard', 500, 1000, 640, None, (0, 45, 90, 315)), ('straight', 500, 1000, 760, None, (0, 45, 90, 315))):
        V, X, U, W = posed(B, S, rig.POSES[pose]) if pose else (B['V'], S['X'], S['U'], S['W'])
        tiles = [[], [], []]
        for yaw in yaws:
            cam = Cam(np.deg2rad(yaw), 0.0, [np.median(V[:, 0]), np.median(V[:, 1]), 0.98 if up is None else up], ppm, w, h)
            s, ms = render(S, atlas, cam, X, U, W); m, mm = mesh_render(B, cam, V); q = compare(s, ms, m, mm)
            print(f'  {pose or "statue":8s} {1000 / ppm:.1f} mm a pixel, yaw {yaw:3d}: outline IoU {q["iou"]:.4f}, colour diff mean {q["mae"]:.2f} (p99 {q["p99"]:.1f}), '
                  f'PSNR {q["psnr"]:.1f} dB; holes (mesh, no splat) {int((mm & ~ms).sum())} px')
            diff = np.clip(4 * np.abs(s - m), 0, 255); diff[ms & ~mm] = (255, 0, 255); diff[mm & ~ms] = (0, 255, 255)
            for k, im in enumerate((s, m, diff)):
                im = np.clip(im, 0, 255).astype(np.uint8).copy(); cv2.putText(im, f'{("splats", "mesh", "diff x4")[k]} {pose or ""} {yaw}', (6, 18), 0, 0.5, (255, 255, 255), 1); tiles[k].append(im)
        rows += [np.hstack(r) for r in tiles]
    Wd = max(r.shape[1] for r in rows); rows = [cv2.copyMakeBorder(r, 0, 0, 0, Wd - r.shape[1], cv2.BORDER_CONSTANT, value=(70, 70, 70)) for r in rows]
    cv2.imwrite(os.path.join(out, f'splats_{name}.jpg'), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 90])
