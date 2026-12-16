"""The body painted from the turn-around sheet, the head as paint.py paints it:
  python3 -I tools/mesh/body.py <infighter|outboxer> [out]  ->  <out>/body_<name>.jpg (around; each drawing beside the mesh
                                                               seen as it is drawn; posed)
The statues of the 3D source were made from the turn-around's figures, so each figure matches the mesh seen from its
side but for how the limbs hang (up to 40 px at the sheet's size, the outboxer's front: its statue is the side one,
turned). Each figure is pulled onto the mesh by a smooth warp: the mesh's render from that side (its own colours) is
matched to the figure by dense optical flow, and the flow is fitted with one 2D affine map per bone, blended by the
skin weights (rig.py) as rendered: 2D linear blend skinning. A flow on its own puts the silhouettes together but tears
the paint inside them (the trunks' stripes came apart in blocks); the blended maps keep every stroke whole.
A point of the surface takes the figures that see it, the front one on top, each the more opaque the more squarely it
sees the point (as the head's drawings do); beneath them the mesh's own colour, brought to the figures' colours piece
by piece (the pieces of the second source, parts.py: one gain per channel for each, where the figures see it)."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..'))
import numpy as np, cv2
from figure import *
from matte import matte
import paint, rig
from parts import part_of

ART = os.path.join(HERE, '..', 'art')
# the turn-around sheet: the row of the soles (the shadow below is cut off), and the figures used: box on the sheet,
# the turn they are seen from (degrees, as Cam's yaw). The side figure, mirrored, paints the other side too. `carve`:
# above this row the matte looks for paper in the outline's nicks (the outboxer's pale curls)
TURN = dict(infighter=dict(src='infighter_turn.webp', sole=940, views=[('front', (20, 190, 360, 950), 0), ('back', (840, 190, 1180, 950), 180),
                                                                         ('side', (648, 190, 830, 950), 90)]),
            outboxer=dict(src='outboxer_turn.webp', sole=806, carve=400, views=[('front', (30, 60, 345, 820), 0), ('back', (850, 60, 1135, 820), 180),
                                                                                 ('side', (655, 60, 812, 820), 90)]))
# opaque from / to: the cosine between the surface and the figure's view (four views a quarter turn apart: past 57
# degrees from one the next one takes over)
RAMP = (0.3, 0.55)

def flow(a, b):
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setFinestScale(0); dis.setPatchSize(12); dis.setPatchStride(4)
    dis.setVariationalRefinementIterations(10)
    return dis.calc(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), cv2.cvtColor(b, cv2.COLOR_BGR2GRAY), None)

def blend_design(Wk, P):
    """Rows of the linear map from the bones' affine maps (3 numbers per bone and output coordinate) to a point's image."""
    return (Wk[:, :, None] * P[:, None, :]).reshape(len(P), -1)

class Look:
    """One figure of the sheet pulled onto the mesh. `sol`: per output coordinate, each bone's affine map (in units of
    the figure's box); `cam`: the view (orthographic, Cam's pixels = the box's pixels before the warp)."""
    def __init__(self, key, img, fg, yaw, V, F, UV, tex, Wv, top, sole):
        H, W = fg.shape; self.key, self.img, self.W, self.H = key, img, W, H
        # the fg mask, softened two pixels inside the outline (paper bleeds into the outline's pixels)
        self.fg = np.clip((cv2.distanceTransform(fg.astype(np.uint8), cv2.DIST_L2, 3) - 2) / 3.0, 0, 1).astype(np.float32)
        ppm = (sole - top) / np.ptp(V[:, 2]); cam = Cam(np.deg2rad(yaw), 0.0, [0, 0, np.ptp(V[:, 2]) / 2], ppm, W, H)
        zb, tid, bc = raster(V, F, cam); m = tid >= 0; my, mx = np.nonzero(m); xs = np.nonzero(fg)[1]
        cam.c = cam.c - cam.R.T @ np.array([(xs.mean() - mx.mean()) / ppm, 0, -(top - my.min()) / ppm])
        zb, tid, bc = raster(V, F, cam); m = tid >= 0; self.cam, self.zb, self.m = cam, zb, m
        paper = np.median(img[~fg], 0); R = np.tile(paper, (H, W, 1)).astype(np.uint8); R[m] = texcol(surface(V, F, tid, bc, UV), tex)[m].astype(np.uint8)
        D = img.copy(); D[~fg] = paper; self.render = R
        fl = flow(R, D); Wp = surface(V, F, tid, bc, Wv)
        py, px = np.nonzero(m); k = (py % 3 == 0) & (px % 3 == 0); py, px = py[k], px[k]
        P = np.stack([px / W, py / H, np.ones(len(px))], 1); A = blend_design(Wp[py, px].astype(np.float64), P)
        T = np.stack([(px + fl[py, px, 0]) / W, (py + fl[py, px, 1]) / H], 1)
        # robust (Huber at 3 px), each bone's map held toward the whole figure's affine map where its pixels are few
        G = np.linalg.lstsq(P, T, rcond=None)[0]; nb = Wv.shape[1]; lam = 1e-3 * len(P); rw = np.ones(len(P))
        for _ in range(8):
            sw = np.sqrt(rw)[:, None]
            self.sol = [np.linalg.lstsq(np.vstack([A * sw, np.sqrt(lam) * np.eye(A.shape[1])]), np.r_[T[:, c] * sw[:, 0], np.sqrt(lam) * np.tile(G[:, c], nb)], rcond=None)[0] for c in range(2)]
            r = np.linalg.norm(np.stack([A @ s for s in self.sol], 1) * [W, H] - T * [W, H], axis=1); rw = 1 / np.maximum(1, r / 3.0)
        # how well the outlines meet: the share of the mesh's pixels that land on the figure, and of the figure's
        # pixels that some pixel of the mesh lands on
        U = self.warp(Wp[m], np.stack([np.nonzero(m)[1], np.nonzero(m)[0]], 1).astype(np.float64))
        self.on = (sample_at(fg.astype(np.float32), U[:, 0], U[:, 1], cv2.BORDER_CONSTANT, 0) > 0.5).mean()
        hit = np.zeros((H, W), np.uint8); ui = np.round(U).astype(int); ok = (ui[:, 0] >= 0) & (ui[:, 0] < W) & (ui[:, 1] >= 0) & (ui[:, 1] < H)
        hit[ui[ok, 1], ui[ok, 0]] = 1; hit = cv2.dilate(hit, np.ones((3, 3), np.uint8)); self.covered = hit[fg].mean(); self.miss = np.percentile(r, [50, 90])
    def warp(self, Wx, p):
        """Sheet-box pixels of points at render pixels p (n, 2) with bone weights Wx (n, nb)."""
        A = blend_design(Wx, np.stack([p[:, 0] / self.W, p[:, 1] / self.H, np.ones(len(p))], 1))
        return np.stack([(A @ self.sol[0]) * self.W, (A @ self.sol[1]) * self.H], 1)
    def sample(self, X, N, Wx, eps=0.005):
        """Colour of the figure at surface points X (normals N, bone weights Wx), and how much to trust it there (seen, on the figure)."""
        P, D = self.cam.project(X); ui = np.clip(P[:, 0].astype(int), 0, self.W - 1); vi = np.clip(P[:, 1].astype(int), 0, self.H - 1)
        vis = (D <= self.zb[vi, ui] + eps).astype(np.float32); U = self.warp(Wx, P).astype(np.float32)
        col = sample_at(self.img, U[:, 0], U[:, 1]).astype(np.float32); inside = sample_at(self.fg, U[:, 0], U[:, 1], cv2.BORDER_CONSTANT, 0)
        face = np.clip(N @ self.cam.dir(), 0, 1)
        return col, vis * inside, face

def build(name):
    M = paint.build(name); match = paint.colour_match(M); V, F, UV, tex = M['V'], M['F'], M['UV'], M['tex']
    V2, F2, _, _, O = figure(name, origin=True); assert np.array_equal(F, F2)
    J = rig.joints(name, V, F, M['P3']); idx, w, _ = rig.weights(V, F, J, M['P3']); skel = rig.skeleton(J)
    Wv = np.zeros((len(V), len(rig.BONES)), np.float32); np.put_along_axis(Wv, idx, w, 1)
    T = TURN[name]; sheet = cv2.imread(os.path.join(ART, T['src'])); looks = []
    for key, box, yaw in T['views']:
        carve = [(box[0], box[1], box[2], T['carve'])] if 'carve' in T else ()
        img, fg, _ = matte(sheet, box, carve=carve); fg = fg.astype(bool); fg[T['sole'] - box[1] + 3:] = False
        top = np.nonzero(fg.any(1))[0][0]; sole = T['sole'] - box[1]
        for mirror in ((False, True) if key == 'side' else (False,)):
            im, f = (img[:, ::-1].copy(), fg[:, ::-1].copy()) if mirror else (img, fg)
            lk = Look(key + ('~' if mirror else ''), im, f, -yaw if mirror else yaw, V, F, UV, tex, Wv, top, sole); looks.append(lk)
            print(f'  {lk.key:6s} mesh on the figure {lk.on:.3f}, figure covered {lk.covered:.3f}; flow left over by the warp p50/p90 {np.round(lk.miss, 1)} px')
    B = dict(name=name, M=M, match=match, V=V, F=F, UV=UV, tex=tex, N=M['N'], Wv=Wv, piece=part_of(name, F, O), cap=caps(V, F, O < 0), looks=looks, chin=M['chin'], idx=idx, w=w, skel=skel, J=J)
    colour_match(B); return B

def at(B, t, b):
    """Points of the surface (triangles t, barycentrics b): position, normal, the mesh's colour, bone weights."""
    V, F = B['V'], B['F']; X = (V[F[t]] * b[..., None]).sum(1); N = (B['N'][F[t]] * b[..., None]).sum(1)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); Wx = (B['Wv'][F[t]] * b[..., None]).sum(1)
    base = texcol((B['UV'][t] * b[..., None]).sum(1)[None], B['tex'])[0].astype(np.float32)
    return X, N, base, Wx

def layers(B, X, N, Wx):
    return [(lk.key, *(lambda c, ok, face: (c * B['gain'].get(lk.key, 1.0), ok * paint.sstep(*RAMP, face)))(*lk.sample(X, N, Wx))) for lk in B['looks']]

def colour(B, t, b):
    """The finished colour at points of the surface: the body's paint, and over the head and neck paint.py's (on top of
    the body's paint below the jaw)."""
    X, N, base, Wx = at(B, t, b); out = mesh(B, base, B['piece'][t], B['cap'][t])
    for k, c, a in layers(B, X, N, Wx)[::-1]: out = a[:, None] * c + (1 - a[:, None]) * out
    hd = X[:, 2] > B['chin'] - 0.12
    if hd.any(): out[hd] = paint.paint(B['M'], X[hd], N[hd], base[hd], B['match'], under=out[hd])[0]
    return np.clip(out, 0, 255)

# the mesh's own shading, where no figure paints it, as its difference from its piece's median: `light` of it where
# lighter, `dark` where darker, laid on the median the figures paint that piece in. On the skin (the tops of the
# shoulders, under the arms, between the legs) both are drawn in: its gloss showed as white patches on the trapezius
# from above (the piece's own median there is pale too; the drawings' shading is flatter). On the rest only the dark:
# the fists face down in the statues, so in the source's texture the knuckles are in shadow and no figure sees them,
# and in the guard they face the camera (the infighter's blue gloves showed grey-black there); the lighter (the cuffs'
# white, the stripes, the soles' rims) stays as the mesh has it
FLAT = dict(skin=(0.15, 0.4), cloth=(1.0, 0.4))
# then off the skin each colour pulled to the nearest of the colours the figures paint its piece in (k of them, Lab):
# the mesh's own showed as red and pink streaks on the outboxer's trunks behind the right glove
PALETTE = dict(k=5, pull=0.75)

def mesh(B, base, pc, cap=None):
    """The mesh's colour in the figures' colours, piece by piece: its shading drawn in toward the figures' (FLAT), off
    the skin its colours drawn to the figures' (PALETTE). The triangles that close the larger holes (`cap`, caps())
    take their piece's median as the figures paint it."""
    c = base * B['mesh'][pc]; d = c - B['own'][pc]; up = (d @ paint.LUM) > 0; sk = B['skin'][pc]
    k = np.where(sk, np.where(up, *FLAT['skin']), np.where(up, *FLAT['cloth']))
    c = B['ref'][pc] + k[:, None] * d
    for p, cen in B['palette'].items():
        s = pc == p
        if not s.any(): continue
        lab = cv2.cvtColor(np.clip(c[s], 0, 255).astype(np.uint8)[None], cv2.COLOR_BGR2LAB)[0].astype(np.float32)
        near = cen[np.argmin(((lab[:, None] - cen[None]) ** 2).sum(-1), 1)]; lab = lab + PALETTE['pull'] * (near - lab)
        c[s] = cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8)[None], cv2.COLOR_LAB2BGR)[0]
    if cap is not None: c[cap] = B['ref'][pc[cap]]
    return c

def caps(V, F, added, most=8):
    """The triangles figure.fill_holes added to close the larger holes (over `most` edges): fans from a new centre,
    each triangle one texel's colour, from a corner on the hole's rim, whichever side of the rim it lies (the rims of the
    cuts that freed the arms, figure.free, run along both: the outboxer's right glove had a pale lilac patch on its
    inside). The small holes' fans, from a corner (at most `most` - 2 triangles), take the texels beside them and stay.
    Told apart as the groups of added triangles that share edges."""
    import scipy.sparse as sp
    from scipy.sparse.csgraph import connected_components
    a = np.nonzero(added)[0]; Fa = F[a]; tri = np.tile(np.arange(len(a)), 3)
    E = np.sort(np.concatenate([Fa[:, [0, 1]], Fa[:, [1, 2]], Fa[:, [2, 0]]]), 1); key = E[:, 0] * len(V) + E[:, 1]
    o = np.argsort(key, kind='stable'); same = key[o][1:] == key[o][:-1]
    G = sp.coo_matrix((np.ones(same.sum()), (tri[o][1:][same], tri[o][:-1][same])), shape=(len(a), len(a)))
    _, lab = connected_components(G, directed=False); cap = np.zeros(len(F), bool); cap[a] = np.bincount(lab)[lab] > most - 2
    return cap

def samples(B, n=150000, seed=1):
    rng = np.random.default_rng(seed); V, F = B['V'], B['F']
    A = 0.5 * np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1)
    t = rng.choice(len(F), n, p=A / A.sum()); b = rng.dirichlet([1, 1, 1], n); return t, b

def fit(src, dst, w, lo=0.75, hi=1.33):
    """A gain per channel (as paint.colour_match): the ratio of the means where both are trusted."""
    m = w > 0.05
    return np.clip([np.average(dst[m, ch], weights=w[m]) / max(np.average(src[m, ch], weights=w[m]), 1e-3) for ch in range(3)], lo, hi)

def colour_match(B):
    """The figures among themselves (the sides and the back to the front where both see a point; the back via the
    sides), then all of them to the head's paint where both paint the head (from 3 cm below the chin up, where the
    head's drawings are whole: its front drawing is from another sheet). (Matched on the neck alone, the body took the
    shadow the jaw casts there in the head's front drawing: the outboxer's skin came out brown.); the mesh's colour piece by piece to the figures that see it best."""
    t, b = samples(B); X, N, base, Wx = at(B, t, b); B['gain'] = {}
    L = {k: (c, a) for k, c, a in layers(B, X, N, Wx)}; fc, fa = L['front']
    for k in L:
        if k not in ('front', 'back'): B['gain'][k] = fit(L[k][0], fc, L[k][1] * fa)
    sides = [k for k in L if k.startswith('side')]
    B['gain']['back'] = np.mean([fit(L['back'][0], L[k][0] * B['gain'][k], L['back'][1] * L[k][1]) for k in sides], 0)
    L = {k: (c, a) for k, c, a in layers(B, X, N, Wx)}
    # the figures over each other as colour() lays them, against the head's paint in the neck's band
    body = np.zeros_like(base); cover = np.zeros(len(base))
    for k, (c, a) in list(L.items())[::-1]: body = a[:, None] * c + (1 - a[:, None]) * body; cover = a + (1 - a) * cover
    band = X[:, 2] > B['chin'] - 0.03
    hl = paint.layers(B['M'], X[band], N[band], base[band]); head = np.zeros((band.sum(), 3)); ha = np.zeros(band.sum())
    for k, c, a in hl[::-1]:
        c = c * B['match'][k][0] + B['match'][k][1] if k in B['match'] else c; head = a[:, None] * c + (1 - a[:, None]) * head; ha = a + (1 - a) * ha
    g = fit(body[band] / np.maximum(cover[band], 1e-3)[:, None], head / np.maximum(ha, 1e-3)[:, None], cover[band] * ha)
    for k in L: B['gain'][k] = B['gain'].get(k, 1.0) * g
    for k, v in B['gain'].items(): print(f'  colour {k:6s} gain {np.round(v, 2)}')
    # the mesh's colour, piece by piece (the whole body's gain where a piece is seen too little)
    L = {k: (c, a) for k, c, a in layers(B, X, N, Wx)}; tgt = np.zeros_like(base); wt = np.zeros(len(base))
    for k, (c, a) in L.items(): better = a > wt; tgt[better] = c[better]; wt[better] = a[better]
    allg = fit(base, tgt, wt); pc = B['piece'][t]; npc = B['piece'].max() + 1; B['mesh'] = np.tile(allg, (npc, 1))
    for p in np.unique(pc):
        s = pc == p
        if (wt[s] > 0.05).sum() > 200: B['mesh'][p] = fit(base[s], tgt[s], wt[s])
    print(f'  colour mesh   gain {np.round(allg, 2)} (whole body); pieces with their own: {int((B["mesh"] != allg).any(1).sum())}')
    # the skin's pieces, and the colour their shading is drawn in toward (each its median, in the figures' colours)
    hsv = cv2.cvtColor(np.clip(base, 0, 255).astype(np.uint8)[None], cv2.COLOR_BGR2HSV)[0]
    tone = (hsv[:, 0] >= 3) & (hsv[:, 0] <= 20) & (hsv[:, 1] > 100); B['skin'] = np.zeros(npc, bool)
    B['own'] = np.zeros((npc, 3), np.float32); B['ref'] = np.zeros((npc, 3), np.float32); B['palette'] = {}; cv2.setRNGSeed(0)
    for p in np.unique(pc):
        s = pc == p; B['own'][p] = np.median(base[s] * B['mesh'][p], 0); seen = s & (wt > 0.5)
        B['ref'][p] = np.median(tgt[seen], 0) if seen.sum() > 100 else B['own'][p]
        B['skin'][p] = tone[s].mean() > 0.6 and 0.3 < np.median(X[s, 2]) < B['chin']
        if not B['skin'][p] and seen.sum() > 300:                       # (the colours the figures paint the piece in)
            lab = cv2.cvtColor(np.clip(tgt[seen], 0, 255).astype(np.uint8)[None], cv2.COLOR_BGR2LAB)[0].astype(np.float32)
            _, _, cen = cv2.kmeans(lab, PALETTE['k'], None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 3, cv2.KMEANS_PP_CENTERS)
            B['palette'][p] = cen
    cover = np.zeros(len(base))
    for k, (c, a) in L.items(): cover = a + (1 - a) * cover
    A = 0.5 * np.linalg.norm(np.cross(*(B['V'][B['F'][:, 1:]] - B['V'][B['F'][:, :1]]).transpose(1, 0, 2)), axis=1).sum()
    print(f'  skin pieces {int(B["skin"].sum())} of {len(np.unique(pc))}; the figures paint {np.mean(cover > 0.5):.0%} of the surface '
          f'(the mesh\'s colour shows through over half on {np.mean(cover <= 0.5) * A:.2f} m2, on skin {np.mean((cover <= 0.5) & B["skin"][pc]) * A:.2f} m2)')

def look_render(B, lk):
    """The painted mesh seen as the figure is drawn (its camera, the warp undone: the render's pixels)."""
    zb, tid, bc = raster(B['V'], B['F'], lk.cam); m = tid >= 0; img = np.tile(np.median(lk.img[lk.fg == 0], 0), (lk.H, lk.W, 1)).astype(np.uint8)
    img[m] = colour(B, tid[m], bc[m]).astype(np.uint8); return img

if __name__ == '__main__':
    name = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else '.'; os.makedirs(out, exist_ok=True)
    B = build(name); V, F = B['V'], B['F']; rows = []
    tiles = []
    for yaw in (0, 45, 90, 135, 180, 225, 270, 315):
        img = rig.view(V, F, lambda t, b, m: colour(B, t[m], b[m]), yaw, w=330, h=640); cv2.putText(img, f'yaw {yaw}', (4, 16), 0, 0.5, (255, 255, 255), 1); tiles.append(img)
    rows.append(np.hstack(tiles))
    # each figure beside the painted mesh from its side: the figure as drawn (left), the mesh (right), same scale
    tiles = []
    for lk in B['looks']:
        s = 640 / lk.H; a = cv2.resize(lk.img, None, fx=s, fy=s); r = cv2.resize(look_render(B, lk), None, fx=s, fy=s)
        cv2.putText(a, lk.key, (4, 16), 0, 0.5, (40, 40, 40), 1); tiles += [a, r]
    row = np.hstack(tiles); W = rows[0].shape[1]
    rows.append(cv2.resize(row, (W, int(row.shape[0] * W / row.shape[1]))) if row.shape[1] > W else np.pad(row, ((0, 0), (0, W - row.shape[1]), (0, 0)), constant_values=70))
    # posed (rig.py's guard and straight): the paint stays where it is on the surface
    V3 = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1); tiles = []
    for pn in ('guard', 'straight'):
        Q = rig.pose(V3, B['idx'], B['w'], *B['skel'], rig.POSES[pn]); Vp = np.stack([Q[:, 0], -Q[:, 2], Q[:, 1]], 1); Vp[:, 2] -= Vp[:, 2].min()
        for yaw in (0, 45, 90, 315):
            img = rig.view(Vp, F, lambda t, b, m: colour(B, t[m], b[m]), yaw, w=440, h=640); cv2.putText(img, f'{pn} {yaw}', (4, 16), 0, 0.5, (255, 255, 255), 1); tiles.append(img)
    row = np.hstack(tiles); W = rows[0].shape[1]; rows.append(cv2.resize(row, (W, int(row.shape[0] * W / row.shape[1]))))
    cv2.imwrite(os.path.join(out, f'body_{name}.jpg'), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 90])
