"""Boxing gloves put on a fighter (tools/mesh/model.py, a card with `glove`): the hand past its cuff or wraps is taken off
the T-pose mesh and a glove is set in its place, shaped and painted as the fighter's drawing has it.

The card's `glove` (metres at the fighter's own height, read off his drawing; colours as the drawing paints them):
  from    where the glove begins along the hand, from the wrist joint (the end of the cuff or wraps the model is painted with)
  long, wide, thick   the glove from there to its tip, across from the thumb's side to the little finger's, and from the
          back of the hand to the palm
  tones   lit, shade, and where the drawing has them mid (between the two), high (the shine), crease (the thumb's fold),
          bolt (a figure on the back of the hand)

The glove is one closed shell about the hand's line (from the wrist joint to the knuckles): at each place along it a
rounded outline (a superellipse, flatter on the palm), small at the cuff, full by 0.42 of its length, drawn in to a blunt
nose; the thumb is a lobe lying along it on the palm's front side. It moves with the hand alone (a fist in a glove does
not open: the fingers' bones carry no skin). Its paint is drawn into a strip added to the right of the model's texture:
the drawing's tones, lit from the wrist's side and the back of the hand as the drawings are (the arms hang there), the
edge between lit and shade broken as a brush leaves it; and under it the same without that light (its lit tone alone,
the thumb's fold and the figure kept): what the light's files take for the glove (`own`; tools/mesh/light.py).
Its weight: the hand inside is Dempster's share of the body (0.6 %), the glove 0.28 kg (10 oz)."""
import numpy as np, cv2

PAD, CH = 512, 512          # the strip added to the texture (columns), and the chart's height in it (rows)
OWN = CH + 64               # the same chart again this many rows lower: the glove's own colours, without the drawing's light
BACK, RIM = 0.012, 0.007    # the glove begins this far behind the cut, this much wider than the arm there (m)
NT, NP = 44, 80             # the shell's rings and the points round each
FULL, NOSE, ROUND, POWER = 0.42, 0.45, 2.4, 2.4   # full by, the nose from (shares of its length), the nose's and the outline's roundness
PALM = 0.88                 # the palm's side this much of the back's
THUMB = dict(at=0.40, long=0.40, angle=-24.0, deep=0.17, wide=0.185, out=0.11)   # along it, half its length (of long); where round the hand (deg); its half sizes and how far it stands out (of the mean of wide and thick)
LIGHT = np.array([-0.75, 0.30, 0.45])   # the drawing's light in the glove's frame (along the hand, to the thumb's side, to the back of the hand)
HAND, GLOVE = 0.006, 0.28   # the hand's share of the body; the glove (kg)

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

def frame(J, sd, G):
    """Where the glove begins and its axes (figure coordinates): along the hand, to the thumb's side (the front, in the
    T-pose), to the back of the hand (up)."""
    w, kn = J['hand' + sd], J['glove' + sd]; a = unit(kn - w); u = unit(np.array([0, 0, 1.0]) - a[2] * a); s = np.cross(a, u)
    return w + a * G['from'], a, s * np.sign(-s[1]), u

def reach(G, rim, t, phi):
    """How far the shell is from its line at t (0 the back rim, 1 the tip) and angle phi (from the thumb's side toward the
    back of the hand); and how far the thumb's lobe is there (0 where it is not)."""
    L, W, T = G['long'], G['wide'], G['thick']; D = (W + T) / 2; c, s = np.cos(phi), np.sin(phi)
    oval = lambda w, h: (np.abs(c / w) ** POWER + np.abs(s / np.where(s < 0, PALM * h, h)) ** POWER) ** (-1 / POWER)
    full = oval(W / 2, T / 2); e = np.sin(np.pi / 2 * np.minimum(t / FULL, 1)) ** 0.9
    nose = (1 - np.clip((t - NOSE) / (1 - NOSE), 0, 1) ** ROUND) ** (1 / ROUND)
    mitt = (oval(*rim) * (1 - e) + full * e) * nose
    Q = THUMB; x = t * (L + BACK) - BACK; q = np.sqrt(np.clip(1 - ((x - Q['at'] * L) / (Q['long'] * L)) ** 2, 0, 1)); pt = np.deg2rad(Q['angle'])
    cs, sn = np.cos(pt), np.sin(pt); at = (np.abs(cs / (W / 2)) ** POWER + np.abs(sn / (PALM * T / 2)) ** POWER) ** (-1 / POWER)   # (the mitt's own reach at the thumb's angle)
    ra, rb = np.maximum(Q['deep'] * D * q, 1e-9), np.maximum(Q['wide'] * D * q, 1e-9); rho = at - Q['deep'] * D + Q['out'] * D
    cr, sr = np.cos(phi - pt), np.sin(phi - pt); A = (cr / ra) ** 2 + (sr / rb) ** 2; B = -2 * cr * rho / ra ** 2; C = (rho / ra) ** 2 - 1; disc = B * B - 4 * A * C
    thumb = np.where((disc >= 0) & (q > 0), (-B + np.sqrt(np.maximum(disc, 0))) / (2 * A), 0.0)
    return np.maximum(mitt, thumb), np.where(thumb > mitt, thumb - mitt, 0.0)

def chart(G, rim, W0, H0):
    """The glove's paint, drawn into the strip (PAD columns, the height of the texture: BGR), and what gives a point of
    the shell its place there: uv(t, phi) (u, v from the bottom, of the widened texture)."""
    tones = {k: np.array([int(v[i:i + 2], 16) for i in (5, 3, 1)], np.float32) for k, v in G['tones'].items()}; rng = np.random.default_rng(7)
    py, px = np.mgrid[0:CH, 0:PAD].astype(np.float64); t = np.clip((py - 8) / (CH - 16), 0, 1); phi = (px - 8) / (PAD - 16) * 2 * np.pi
    R, lobe = reach(G, rim, t, phi); x = t * (G['long'] + BACK) - BACK; P = np.stack([x, R * np.cos(phi), R * np.sin(phi)], -1)
    n = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); n = unit(n); n *= np.sign((n[..., 1] * np.cos(phi) + n[..., 2] * np.sin(phi)) + 1e-9)[..., None]
    n[t >= 0.999] = [1, 0, 0]
    def cloud(size):                                                   # (a soft random field that goes round the hand without a seam)
        f = cv2.GaussianBlur(np.tile(rng.standard_normal((CH, PAD - 16)), (1, 3)), (0, 0), size)[:, PAD - 16 - 8:2 * (PAD - 16) + 8]; return f / np.abs(f).max()
    d = n @ unit(LIGHT); edge = d + 0.16 * cloud(14) + 0.05 * cloud(3)
    col = np.broadcast_to(tones['lit'], P.shape).copy(); bare = col.copy()
    if 'mid' in tones: col[edge < 0.22] = tones['mid']
    col[edge < -0.14] = tones['shade']
    if 'high' in tones: col[(d + 0.10 * cloud(9) > 0.9) & (t > 0.08)] = tones['high']
    crease = tones.get('crease', tones['shade'] * 0.8); band = (lobe > 0) & (lobe < 0.0035)
    band = cv2.dilate(band.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; col[band] = crease; bare[band] = crease
    if 'bolt' in tones:                                                # (a lightning figure across the back of the hand: along it, round it in degrees)
        at = lambda xf, deg: [8 + np.deg2rad(deg) / (2 * np.pi) * (PAD - 16), 8 + (xf * G['long'] + BACK) / (G['long'] + BACK) * (CH - 16)]
        fig = np.zeros((CH, PAD), np.uint8); cv2.fillPoly(fig, [np.round([at(*p) for p in G.get('bolt', BOLT)]).astype(np.int32)], 1); m = fig > 0
        col[m] = np.where((edge < -0.14)[m][:, None], tones['bolt'] * 0.62, tones['bolt']); bare[m] = tones['bolt']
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
    ts = np.sin(np.pi / 2 * np.arange(NT) / NT); ph = 2 * np.pi * np.arange(NP + 1) / NP; t, p = np.meshgrid(ts, ph[:-1], indexing='ij'); R, _ = reach(G, rim, t, p)
    x = t * (G['long'] + BACK) - BACK; V = O + x[..., None] * a + (R * np.cos(p))[..., None] * s + (R * np.sin(p))[..., None] * u
    V = np.concatenate([V.reshape(-1, 3), [O + G['long'] * a], [O - BACK * a]]); tip, back = NT * NP, NT * NP + 1; F, UV = [], []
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
