"""Boxing gloves put on a fighter (tools/mesh/model.py, a card with `glove`): the hand past its cuff or wraps is taken off
the T-pose mesh and a glove is set in its place, shaped and painted as the fighter's drawing has it.

The card's `glove` (metres at the fighter's own height, read off his drawing; colours as the drawing paints them):
  from    where the glove begins along the hand, from the wrist joint (the end of the cuff or wraps the model is painted with)
  long, wide, thick   the glove from there to its tip, across from the thumb's side to the little finger's, and from the
          back of the hand to the palm
  tones   lit, shade, and where the drawing has them mid (between the two), high (the shine), crease (the thumb's fold),
          bolt (a figure on the back of the hand)

The glove is a closed fist in one closed shell. Its body is four rounded masses run into one another (`fist`): the back of
the hand and the knuckles, a ball; the fingers, a roll across the palm's side, folded back under it; the heel of the hand
behind them; and the thumb, bent over from the wrist along its side with its tip on the fold. Where they meet they are
hardly smoothed, so the fold behind the fingers and the thumb's edge are furrows in the shape itself. The shell is what a
ray from the middle of the fist meets last, all round it (`skin_at`: t from the cuff to the knuckles, phi round the hand).
It moves with the hand alone (a fist in a glove does not open: the fingers' bones carry no skin). Its paint is drawn into
a strip added to the right of the model's texture: the drawing's tones, lit from the wrist's side and the back of the hand
as the drawings are (the arms hang there), the edge between lit and shade broken as a brush leaves it, the furrows dark
(by how much of the open the point sees); and under it the same without that light (its lit tone alone, the furrows and
the figure kept): what the light's files take for the glove (`own`; tools/mesh/light.py).
Its weight: the hand inside is Dempster's share of the body (0.6 %), the glove 0.28 kg (10 oz)."""
import numpy as np, cv2

PAD, CH = 512, 512          # the strip added to the texture (columns), and the chart's height in it (rows)
OWN = CH + 64               # the same chart again this many rows lower: the glove's own colours, without the drawing's light
BACK, RIM = 0.012, 0.007    # the glove begins this far behind the cut, this much wider than the arm there (m)
NT, NP = 72, 128            # the shell's rings and the points round each
# The fist's masses, in shares of the glove's length, half width (to the thumb's side) and half thickness (to the back of the
# hand): each a line of points with its thickness (of the mean half size), or the ball's middle and half sizes
BALL = dict(at=(0.52, 0.0, 0.12), half=(0.48, 0.96, 0.88))
FINGERS = [((0.68, -0.46, -0.44), 0.50), ((0.67, 0.36, -0.42), 0.54)]              # the roll, from the little finger's side to the index's
HEEL = [((0.22, -0.36, -0.36), 0.42), ((0.22, 0.20, -0.32), 0.42)]
THUMB = [((0.18, 0.40, -0.10), 0.38), ((0.36, 0.76, -0.30), 0.38), ((0.54, 0.68, -0.62), 0.36), ((0.60, 0.34, -0.82), 0.33)]
NECK = 0.24                  # the cuff's outline has opened into the ball by here (of the length)
MELT, FOLD = 0.16, 0.035     # how far two masses run into one another: ball and fingers, ball and heel; at a furrow (of the mean half size)
LIGHT = np.array([[-0.75, 0.30, 0.45], [-0.62, 0.35, -0.70]])   # the drawing's lights in the glove's frame (along the hand, to the thumb's side, to the back of the hand): on the back; on the palm, as the drawings from behind have it
SHADE = -0.04                # in shade where the light is less than this
HAND, GLOVE = 0.006, 0.28   # the hand's share of the body; the glove (kg)

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

def frame(J, sd, G):
    """Where the glove begins and its axes (figure coordinates): along the hand, to the thumb's side (the front, in the
    T-pose), to the back of the hand (up)."""
    w, kn = J['hand' + sd], J['glove' + sd]; a = unit(kn - w); u = unit(np.array([0, 0, 1.0]) - a[2] * a); s = np.cross(a, u)
    return w + a * G['from'], a, s * np.sign(-s[1]), u

def blend(a, b, k):
    """The nearer of two distances, rounded over where they are within k of one another."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

def fist(G, rim, P):
    """How far points P (the glove's frame: along the hand from the cut, to the thumb's side, to the back; m) are outside the
    fist (less than 0: inside), and which of its masses is nearest and how much nearer than the next (0 the hand, 1 the
    fingers, 2 the thumb): where two are as near is a furrow."""
    L, w, h = G['long'], G['wide'] / 2, G['thick'] / 2; m = (w + h) / 2; S = np.array([L, w, h])
    def line(Q):                                                       # (a bent rod, its thickness running from point to point)
        d = np.full(P.shape[:-1], 1e9)
        for (a, ra), (b, rb) in zip(Q[:-1], Q[1:]):
            a, b = np.array(a) * S, np.array(b) * S; ab = b - a; u = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
            d = blend(d, np.linalg.norm(P - a - u[..., None] * ab, axis=-1) - (ra + (rb - ra) * u) * m, 0.03 * m)
        return d
    c, r = np.array(BALL['at']) * S, np.array(BALL['half']) * S; q = (P - c) / r; k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / r, axis=-1)
    ball = k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    u = np.clip((P[..., 0] + BACK) / (NECK * L + BACK), 0, 1); e = u * u     # (the neck: from the arm's outline at the cuff out to the fist's)
    ny, nz = rim[0] + (0.72 * w - rim[0]) * e, rim[1] + (0.72 * h - rim[1]) * e; g = np.hypot(P[..., 1] / ny, P[..., 2] / nz)
    neck = np.maximum((g - 1) * np.minimum(ny, nz), P[..., 0] - NECK * L)
    fingers, heel, thumb = line(FINGERS), line(HEEL), line(THUMB)
    hand = blend(blend(ball, neck, 0.6 * MELT * m), heel, MELT * m)
    # the fingers run on from the knuckles without a mark in front, and are folded under the hand behind: the melt is wide ahead
    # of the roll's middle, a furrow behind it
    ahead = np.clip((P[..., 0] / L - 0.60) / 0.16, 0, 1); body = blend(hand, fingers, (FOLD + (2.2 * MELT - FOLD) * ahead) * m)
    sprung = np.clip((P[..., 0] / L - 0.16) / 0.18, 0, 1); d = blend(body, thumb, (FOLD + (1.5 * MELT - FOLD) * (1 - sprung)) * m); near = np.where(thumb < body, 2, np.where(fingers < hand, 1, 0))
    thin = lambda gap, w: gap + 0.12 * m * (1 - np.clip(w, 0, 1))       # (a furrow's line runs out thin where the masses run into one another)
    return d, near, np.minimum(thin(np.abs(thumb - body), (sprung - 0.35) / 0.65), np.where(near == 2, 1e9, thin(np.abs(fingers - hand), 1 - ahead / 0.5)))

def skin_at(G, rim, t, phi):
    """The shell's point at t (0 the cuff's rim, 1 the knuckles) and phi (round the hand, from the thumb's side toward its
    back): the last place a ray from the fist's middle is inside."""
    O = np.array([0.52 * G['long'], 0, 0]); c, s = np.cos(phi), np.sin(phi); r0 = 1 / np.hypot(c / rim[0], s / rim[1]); back = np.arctan2(r0, -(O[0] + BACK))
    a = back * (1 - t); D = np.stack([np.cos(a), np.sin(a) * c, np.sin(a) * s], -1)
    far = np.where(D[..., 0] < -1e-6, (O[0] + BACK) / np.maximum(-D[..., 0], 1e-6), 1e9); far = np.minimum(far, 1.1 * max(G['long'], G['wide'], G['thick']))
    R = np.zeros(t.shape); n = 90; lo = np.zeros(t.shape)
    for i in range(n + 1):                                             # (outward: the last step that is still inside)
        r = far * i / n; ins = fist(G, rim, O + r[..., None] * D)[0] < 0; lo = np.where(ins, r, lo)
    hi = np.minimum(lo + far / n, far)
    for _ in range(12):
        mid = (lo + hi) / 2; ins = fist(G, rim, O + mid[..., None] * D)[0] < 0; lo, hi = np.where(ins, mid, lo), np.where(ins, hi, mid)
    R = np.where(t <= 0, far, lo); return O + R[..., None] * D

def facing(G, rim, P):
    """The way out at points of the shell, and how much of the open they do not see (0: all of it is there, 1: deep in a furrow)."""
    e = 1e-4; n = np.stack([fist(G, rim, P + e * v)[0] - fist(G, rim, P - e * v)[0] for v in np.eye(3)], -1); n = unit(n); m = (G['wide'] + G['thick']) / 4
    shut = sum(w * np.clip(1 - fist(G, rim, P + f * m * n)[0] / (f * m), 0, 1) for f, w in ((0.10, 0.45), (0.22, 0.35), (0.40, 0.20))); return n, shut

def chart(G, rim, W0, H0):
    """The glove's paint, drawn into the strip (PAD columns, the height of the texture: BGR), and what gives a point of
    the shell its place there: uv(t, phi) (u, v from the bottom, of the widened texture)."""
    tones = {k: np.array([int(v[i:i + 2], 16) for i in (5, 3, 1)], np.float32) for k, v in G['tones'].items()}; rng = np.random.default_rng(7)
    py, px = np.mgrid[0:CH, 0:PAD].astype(np.float64); t = np.clip((py - 8) / (CH - 16), 0, 1); phi = (px - 8) / (PAD - 16) * 2 * np.pi
    P = skin_at(G, rim, t, phi); n, shut = facing(G, rim, P); _, _, apart = fist(G, rim, P); m = (G['wide'] + G['thick']) / 4
    def cloud(size):                                                   # (a soft random field that goes round the hand without a seam)
        f = cv2.GaussianBlur(np.tile(rng.standard_normal((CH, PAD - 16)), (1, 3)), (0, 0), size)[:, PAD - 16 - 8:2 * (PAD - 16) + 8]; return f / np.abs(f).max()
    d = (n @ unit(LIGHT).T).max(-1); edge = d - 0.45 * shut + 0.16 * cloud(14) + 0.05 * cloud(3)
    col = np.broadcast_to(tones['lit'], P.shape).copy().astype(np.float32); bare = col.copy()
    if 'mid' in tones: col[edge < 0.22] = tones['mid']
    col[edge < SHADE] = tones['shade']
    if 'high' in tones: col[(d + 0.10 * cloud(9) > 0.9) & (t > 0.08)] = tones['high']
    # the furrows: dark where the masses meet, and in the mid tone (or shade) round it, as deep as they are shut in
    crease = tones.get('crease', tones['shade'] * 0.72); seen = shut + 0.06 * cloud(5); ring, band = (seen > 0.34) | (apart < 0.085 * m), (seen > 0.50) | (apart < 0.04 * m)
    col[ring] = np.minimum(col[ring], tones['shade']); bare[ring] = tones.get('mid', (tones['lit'] + tones['shade']) / 2); col[band] = crease; bare[band] = crease
    if 'bolt' in tones:                                                # (a lightning figure across the back of the hand: along it, round it in degrees)
        fig = np.zeros((400, 720), np.uint8); cv2.fillPoly(fig, [np.round([(deg * 2, xf * 400) for xf, deg in G.get('bolt', BOLT)]).astype(np.int32)], 1)
        m = (fig[np.clip(P[..., 0] / G['long'] * 400, 0, 399).astype(int), np.rint(np.rad2deg(phi) * 2).astype(int) % 720] > 0) & (t > 0.02)
        col[m] = np.where((edge < SHADE)[m][:, None], tones['bolt'] * 0.62, tones['bolt']); bare[m] = tones['bolt']
    grain = (1 + 0.03 * cv2.GaussianBlur(rng.standard_normal((CH, PAD)), (0, 0), 0.8))[..., None]; col *= grain; bare *= grain
    strip = np.empty((H0, PAD, 3), np.uint8); strip[:] = np.clip(tones['lit'], 0, 255); strip[:CH] = np.clip(col, 0, 255); strip[CH:CH + 32] = np.clip(tones['shade'] * 0.7, 0, 255)
    strip[OWN:OWN + CH] = np.clip(bare, 0, 255); strip[OWN + CH:OWN + CH + 32] = np.clip(tones['shade'] * 0.7, 0, 255)
    uv = lambda t, phi: np.stack([(W0 + 8 + phi / (2 * np.pi) * (PAD - 16) + 0.5) / (W0 + PAD), 1 - (8 + t * (CH - 16) + 0.5) / H0], -1)
    return strip, uv, np.array([(W0 + PAD / 2) / (W0 + PAD), 1 - (CH + 16) / H0])
BOLT = [(0.16, 48), (0.62, 74), (0.52, 98), (0.92, 132), (0.48, 118), (0.58, 94), (0.20, 70)]

def own(M, t, b):
    """The gloves' own colours (BGR) at points of their triangles `t` (barycentric b): the chart without the drawing's light."""
    from figure import texcol
    return texcol((M['UV'][t] * b[..., None]).sum(1) - [0, OWN / M['tex'].shape[0]], M['tex'])

def shell(G, rim, O, a, s, u, uv, dark):
    """The glove's shell: its points (figure coordinates), triangles (facing out) and their corners' places in the texture."""
    ts = np.arange(NT) / NT; ph = 2 * np.pi * np.arange(NP + 1) / NP; t, p = np.meshgrid(ts, ph[:-1], indexing='ij'); X = skin_at(G, rim, t, p)
    V = O + X[..., :1] * a + X[..., 1:2] * s + X[..., 2:] * u; tipped = skin_at(G, rim, np.ones(1), np.zeros(1))[0]
    V = np.concatenate([V.reshape(-1, 3), [O + tipped[0] * a + tipped[1] * s + tipped[2] * u], [O - BACK * a]]); tip, back = NT * NP, NT * NP + 1; F, UV = [], []
    at = lambda i, j: i * NP + j % NP
    for i in range(NT - 1):
        for j in range(NP):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            for k in ((0, 1, 2), (0, 2, 3)): F.append([at(*q[c]) for c in k]); UV.append([uv(ts[q[c][0]], ph[q[c][1]]) for c in k])
    for j in range(NP):
        F.append([at(NT - 1, j), tip, at(NT - 1, j + 1)]); UV.append([uv(ts[-1], ph[j]), uv(1.0, (ph[j] + ph[j + 1]) / 2), uv(ts[-1], ph[j + 1])])
        F.append([at(0, j + 1), back, at(0, j)]); UV.append([dark] * 3)
    F, UV = np.array(F), np.array(UV); T = V[F]
    if np.einsum('ni,ni->', T[:, 0] - O, np.cross(T[:, 1] - O, T[:, 2] - O)) < 0: F, UV = F[:, ::-1], UV[:, ::-1]   # (the right hand's is the left's in a mirror)
    return V, F, UV

def put_on(M):
    """The fighter's mesh with gloves on (M changed in place: V, F, UV, part, tex, nrm, rm), and M['worn']: how many of the
    points and triangles are the body's (they come first), each glove's side per point after them, and where each begins
    (its place and its line). The joints (M['J']) stay as the bare hands gave them."""
    G = M['card']['glove']; V, F, UV, part, J = M['V'], M['F'], M['UV'], M['part'], M['J']; H0, W0 = M['tex'].shape[:2]; cut = {}; gone = np.zeros(len(V), bool)
    for sd, sg in (('L', 1), ('R', -1)):
        O, a, s, u = frame(J, sd, G); arm = sg * V[:, 0] > sg * J['fore' + sd][0]; gone |= arm & ((V - O) @ a > 0)
        ring = arm & (np.abs((V - O) @ a) < 0.012); Q = V[ring] - O; ys, zs = Q @ s, Q @ u
        O = O + (ys.max() + ys.min()) / 2 * s + (zs.max() + zs.min()) / 2 * u                      # (its line through the arm's middle there)
        cut[sd] = (O, a, s, u, (np.ptp(ys) / 2 + RIM, np.ptp(zs) / 2 + RIM))
    keep = ~gone[F].any(1); F, UV, part = F[keep], UV[keep], part[keep]
    # the arms' open ends closed: each loop of open edges a fan from its middle
    he = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); tri = np.tile(np.arange(len(F)), 3); cor = np.repeat(np.arange(3), len(F)); n = len(V)
    have = set((he[:, 0] * n + he[:, 1]).tolist()); nxt = {}; uvof = {}
    for (p, q), f, c in zip(he.tolist(), tri, cor):
        if q * n + p not in have: nxt.setdefault(q, []).append(p); uvof[q] = UV[f, (c + 1) % 3]
    newV, newF, newUV = [], [], []; seen = set()
    for b in list(nxt):
        if b in seen: continue
        loop = [b]; cur = nxt[b][0]
        while cur != b and cur in nxt and cur not in seen and len(loop) < 5000: loop.append(cur); seen.add(cur); cur = nxt[cur][0]
        seen.add(b)
        if cur != b or len(loop) < 3: continue
        c = len(V) + len(newV); newV.append(V[loop].mean(0))
        for i in range(len(loop)): p, q = loop[i], loop[(i + 1) % len(loop)]; newF.append([p, q, c]); newUV.append([uvof[p]] * 3)
    V = np.vstack([V, np.array(newV)]); F = np.vstack([F, np.array(newF)]); UV = np.concatenate([UV, np.array(newUV)]); part = np.concatenate([part, np.full(len(newF), -1)])
    used = np.unique(F); idx = np.full(len(V), -1); idx[used] = np.arange(len(used)); V, F = V[used], idx[F]
    UV = UV * [W0 / (W0 + PAD), 1.0]; nb, fb = len(V), len(F); side = []
    for sd in 'LR':
        O, a, s, u, rim = cut[sd]; strip, uv, dark = chart(G, rim, W0, H0); Vg, Fg, UVg = shell(G, rim, O, a, s, u, uv, dark)
        F = np.vstack([F, Fg + len(V)]); V = np.vstack([V, Vg]); UV = np.concatenate([UV, UVg]); part = np.concatenate([part, np.full(len(Fg), -2)]); side += [sd] * len(Vg)
    # (the strip's first two columns are the texture's last: paint that reaches the texture's right edge reads half a texel past it)
    def wider(im, more):
        if im is None: return None
        more = np.broadcast_to(more, (im.shape[0], int(round(PAD * im.shape[1] / W0)), 3)).astype(np.uint8).copy(); more[:, :2] = im[:, -1:]; return np.hstack([im, more])
    flat = lambda im, c: wider(im, np.array(c, np.uint8))
    M.update(V=V, F=F, UV=UV, part=part, tex=wider(M['tex'], strip), nrm=flat(M['nrm'], (255, 128, 128)), rm=flat(M['rm'], (128, 128, 128)),
             worn=dict(body=nb, faces=fb, side=np.array(side), cut={sd: c[:2] for sd, c in cut.items()}, closed=len(newV)))
    return M
