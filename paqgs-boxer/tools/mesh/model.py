"""A fighter built from a single T-pose mesh (tools/art/<name>.glb: one closed surface, its own paint, no skeleton):
the mesh in metres, the joints found on it, the fists closed, skin weights over the deform bones, and what the other
tools ask of a model (splats.py, mass, the QC).
  python3 -I tools/mesh/model.py <name> [out]  ->  <out>/model_<name>.jpg (joints, weights, poses), prints what it found
Coordinates are the figure's (x his left, y back, z up, metres), as rig.py's. What is particular to a fighter (his
height, and any joint level read by eye instead of found) is in tools/characters/<name>.json."""
import os, sys, json, hashlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2, scipy.sparse as sp
from scipy.sparse.csgraph import dijkstra, connected_components
from scipy.spatial import cKDTree
from scipy.sparse.linalg import splu
import glb, glove, rig
from figure import vnormals, raster, surface, texcol, Cam, shade, fill_holes

ART = os.path.join(HERE, '..', 'art'); CARDS = os.path.join(HERE, '..', 'characters')
sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))

def card(name):
    p = os.path.join(CARDS, name + '.json'); return json.load(open(p)) if os.path.exists(p) else None

STITCH = 0.004   # a source cut into parts: a part's open edge is sewn to the next part's where their corners lie this close (m)

def stitch(V, F, UV, part, tol=STITCH):
    """Sew a source cut into parts back into one sheet. The parts were cut from one surface, so along a cut each part's
    open edge has a corner for each of the other's, a hair apart: each open corner is joined to the open corner of
    another part nearest it when each is the other's nearest and they lie within `tol` (both moved to their middle),
    and the few small holes left (where one side had a corner more) are closed as figure.fill_holes closes them.
    -> V, F, UV, part (the new triangles' part -1), notes."""
    he = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); u, c = np.unique(np.sort(he, 1), axis=0, return_counts=True)
    bv = np.unique(u[c == 1]); vpart = np.full(len(V), -1); vpart[F.ravel()] = np.repeat(part, 3)
    d, j = cKDTree(V[bv]).query(V[bv], k=min(16, len(bv)))
    d = np.where(vpart[bv[j]] != vpart[bv][:, None], d, np.inf); k = d.argmin(1); r = np.arange(len(bv)); near, nb = d[r, k], j[r, k]
    a = np.nonzero((near < tol) & (nb[nb] == r) & (r < nb))[0]
    rep = np.arange(len(V)); rep[bv[nb[a]]] = bv[a]; moved = np.linalg.norm(V[bv[a]] - V[bv[nb[a]]], axis=1) / 2
    V = V.copy(); V[bv[a]] = (V[bv[a]] + V[bv[nb[a]]]) / 2; F = rep[F]
    keep = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0]); F, UV, part = F[keep], UV[keep], part[keep]
    n = len(F); V, F, UV, holes = fill_holes(V, F, UV, most=8, big=60, clip=True); part = np.concatenate([part, np.full(len(F) - n, -1)])
    used = np.unique(F); idx = np.full(len(V), -1); idx[used] = np.arange(len(used)); V, F = V[used], idx[F]
    he = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); u, c = np.unique(np.sort(he, 1), axis=0, return_counts=True)
    g = sp.coo_matrix((np.ones(len(u)), (u[:, 0], u[:, 1])), (len(V), len(V)))
    return V, F, UV, part, dict(parts=int(part.max()) + 1, joined=len(a), moved_mm=round(float(moved.max() * 1000), 2) if len(a) else 0.0,
                                dropped=int((~keep).sum()), holes=holes.tolist(), open=int((c == 1).sum()), nonmanifold=int((c > 2).sum()),
                                pieces=int(connected_components(g, directed=False)[0]))

def load(name):
    """The source in the figure's axes and metres (the feet on the floor, the card's height), its corners welded where
    the UV seams split them (the surface is then one closed sheet; a source cut into parts sewn into one, `stitch`),
    the UVs kept per triangle corner."""
    C = card(name); G = glb.load(os.path.join(ART, C['source'])); s = C['height'] / (G['V'][:, 1].max() - G['V'][:, 1].min())
    V = np.stack([G['V'][:, 0], -G['V'][:, 2], G['V'][:, 1] - G['V'][:, 1].min()], 1) * s
    _, first, inv = np.unique(np.round(V * 1e6).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    UV = np.stack([G['UV'][:, 0], 1 - G['UV'][:, 1]], 1)[G['F']]                 # (v from the bottom, as figure.texcol reads it)
    V, F, part, sewn = V[first], inv[G['F']], G['part'], None
    if part.max() > 0: V, F, UV, part, sewn = stitch(V, F, UV, part)
    return dict(name=name, card=C, V=V, F=F, UV=UV, part=part, sewn=sewn, tex=G['img']['basecolor'], nrm=G['img'].get('normal'), rm=G['img'].get('rm'), scale=s, holds=G['holds'])

# ── the joints, found on the surface ─────────────────────────────────────────────────────────────────────────────────
def outlines(V, F, z):
    """The outlines at height z: (centroid, perimeter, the points)."""
    return [((m * l[:, None]).sum(0) / l.sum(), float(l.sum()), m) for m, l in rig.section(V, F, z)]

def arm_at(V, F, x, sg=1):
    """The arm's outline square to its length at x (T-pose: the highest outline there that is more than a loose loop;
    past the knuckles, the highest finger): centroid (x, y, z), perimeter, points (x, y, z), and how many outlines
    there are at its height (the fingers, where they have parted)."""
    o = outlines(V[:, [1, 2, 0]] * [1, 1, sg], F if sg > 0 else F[:, ::-1], x)
    if not o: return None
    big = [q for q in o if q[1] > 0.15] or o; c, p, m = max(big, key=lambda q: q[0][1])
    return np.array([sg * c[2], c[0], c[1]]), p, np.stack([sg * m[:, 2], m[:, 0], m[:, 1]], 1), sum(1 for q in o if abs(q[0][1] - c[1]) < 0.1 and q[1] > 0.04)

def levels(V, F, C):
    """Where the joints are along the limbs and up the trunk (m), each the narrowest place in its stretch of the body
    (the card's `levels` instead where given). k: the fighter's size against a man of 1.80 m."""
    H = V[:, 2].max(); X = V[:, 0].max(); k = H / 1.8; L = {}
    xs = np.arange(0.30 * X, 0.80 * X, 0.005); pa = np.array([arm_at(V, F, x)[1] for x in xs])
    pick = lambda lo, hi: float(xs[(xs >= lo * X) & (xs <= hi * X)][np.argmin(pa[(xs >= lo * X) & (xs <= hi * X)])])
    L['elbow'] = pick(0.36, 0.54)
    # the armpit: coming in from the elbow, where the arm's outline has grown by a quarter over the upper arm's
    up = float(np.median(pa[(xs > L['elbow'] * 0.62) & (xs < L['elbow'] * 0.85)])); x = L['elbow'] * 0.8
    while x > 0.05 and arm_at(V, F, x)[1] < 1.25 * up: x -= 0.005
    L['armpit'] = x; L['shx'] = x + 0.005 * k
    c = arm_at(V, F, (L['shx'] + L['elbow']) / 2)[0]; L['shoulder'] = float(c[2])
    # the hand: the knuckles a little inside where the fingers part (three outlines or more at the hand's height)
    x = 0.8 * X; parted = None
    while x < X - 0.01:
        a = arm_at(V, F, x)
        if a and a[3] >= 3 and parted is None: parted = x
        x += 0.005
    # (a glove can hold the fingers together past the knuckles: then a hand's length from the tip, 4.7 % of his height)
    L['parted'] = parted if parted is not None else X; L['knuckle'] = min(L['parted'] - 0.022 * k, X - 0.047 * H)
    L['wrist'] = pick((L['knuckle'] - 0.17 * k) / X, (L['knuckle'] - 0.09 * k) / X)
    # the legs: the knee the narrowest between the calf and the thigh
    leg = lambda z: min((o for o in outlines(V, F, z) if o[0][0] > 0.02), key=lambda o: abs(o[0][0] - 0.15 * k), default=None)
    zs = np.arange(0.24 * H, 0.40 * H, 0.005); pl = np.array([leg(z)[1] for z in zs]); L['knee'] = float(zs[(zs >= 0.27 * H) & (zs <= 0.37 * H)][np.argmin(pl[(zs >= 0.27 * H) & (zs <= 0.37 * H)])])
    L['ankle'] = 0.06 * H
    # the trunk: the legs meet at the crotch; the waist is the narrowest above it
    z = 0.42 * H
    while z < 0.7 * H:
        o = outlines(V, F, z)
        if any(abs(q[0][0]) < 0.03 and np.ptp(q[2][:, 0]) > 0.2 * k for q in o) and not any(q[0][0] > 0.05 and q[1] > 0.3 for q in o): break
        z += 0.005
    L['crotch'] = z
    mid = lambda z: max((o for o in outlines(V, F, z) if abs(o[0][0]) < 0.08), key=lambda o: o[1], default=None)
    zs = np.arange(L['crotch'] + 0.08, L['shoulder'] - 0.15 * k, 0.005); L['abd'] = float(zs[np.argmin([mid(z)[1] for z in zs])])
    L['hip'] = L['abd'] - 0.55 * (L['abd'] - L['crotch']); L['hips'] = L['hip'] + 0.04 * k; L['hipx'] = 0.1 * k
    L['chest'] = L['abd'] + 0.6 * (L['shoulder'] - L['abd']); L['spine2'] = (L['abd'] + L['chest']) / 2
    # the neck: the narrowest above the shoulders; its joint where the trapezius has come down to 2.6 times that
    zs = np.arange(L['shoulder'] + 0.04 * k, L['shoulder'] + 0.22 * k, 0.005); wd = np.array([np.ptp(m[2][:, 0]) if m else np.inf for m in map(mid, zs)]); i = int(np.argmin(wd))
    L['neckmin'] = float(zs[i]); L['neck'] = float(zs[np.argmax(wd < 2.6 * wd[i])]) - 0.01; L['mouth'] = L['neckmin'] + 0.01 * k; L['head'] = L['mouth'] + 0.035 * k
    L['chin'] = chin_tip(V, rig.middle(V, F, L['head']), L['neck'], L['neckmin'] + 0.02 * k, k)
    L.update(C.get('levels', {})); return {a: round(float(b), 4) for a, b in L.items()}

def chin_tip(V, x, lo, hi, k):
    """The height of the chin's tip, on the front of the head and neck in the middle (x) between lo and hi: where the
    front draws back most within 2 cm going down (the jaw's underside), the last height still nearer the chin's front than
    the neck's. (The narrowest place of the neck, seen from the front, is not under the jaw but behind it, by the mouth:
    1.5 cm under the nose of a square jaw, 8 cm over its chin.)"""
    dz = 0.0025; m = np.abs(V[:, 0] - x) < 0.02 * k; zs = np.arange(lo, hi, dz); y = np.array([V[m & (np.abs(V[:, 2] - z) < 0.004), 1].min(initial=np.inf) for z in zs])
    y = np.where(np.isfinite(y), y, np.nan); w = int(round(0.02 * k / dz)); back = np.nan_to_num(y[:-w] - y[w:], nan=-1); i = int(np.argmax(back))
    return float(zs[i + int(np.argmax(y[i:i + w + 1] < (y[i] + y[i + w]) / 2))])

# ── the skeleton: the 22 joints (and root) every fighter shares, and the deform bones particular to the skin ───────────
# Deform bones are not animated: each follows a control bone by a rule (src/rig.ts refresh does the same at runtime).
#   twist  the limb's own turn about its length shared along it (t: 0 at the joint that leads the limb, 1 the whole):
#          the upper arm, the forearm and the thigh are each three bones from joint to joint (t0, t1, and the bone itself)
#   curl   a finger bone turned by a fixed angle toward the palm (the fist): each of the four fingers three bones (its
#          own knuckle, middle and end joints, found on its own outline), the thumb one
#   girdle the shoulder blade (scap): a plate on the back that rides with the clavicle as one shoulder girdle (turned
#          with it about the joint at the breastbone, so it glides round the ribs as the shoulder is drawn back or
#          forward); its skin is the blade's (a heat source the blade's shape: its inner edge and its spine)
TWIST = {'t0': 0.0, 't1': 0.5}
FINGERS = 4
CURL = (np.deg2rad(85), np.deg2rad(100), np.deg2rad(70))    # the fist: knuckle, middle and end joints (a fist's ~255 degrees)
BLADE = dict(inner=0.07, lower=0.085, top=0.02, low=0.19, spine=0.05, inset=0.025)   # the blade on the back (m at 1.8 m):
# its inner edge this far from the middle at the top and at the lower angle, from `top` to `low` under the shoulder joint;
# its spine from the inner edge `spine` under the joint out to the top of the shoulder; the heat source `inset` under the skin
PLATE = ('inner', 'spine')  # the blade's edges, as blade() gives them
THUMB_OFF = 0.015          # the thumb lies this far outside the curled index finger's middle bone (m)
PHALANX = (0.5, 0.78)      # the fingers' middle and end joints, as shares of knuckle to tip (the bones 4.5, 2.5 and 2 cm)
FINGER = lambda i, sd, j: f'fing{i}{sd}' + ('' if j == 0 else f'.{j + 1}')   # (finger i from the thumb's side, joint j)

def deform_bones():
    D = []
    for sd in 'LR':
        D.append(dict(name='scap' + sd, parent='clav' + sd, of='clav' + sd, rule='girdle'))
        for b in ('upper', 'fore', 'thigh'):
            for key, t in TWIST.items(): D.append(dict(name=f'{b}{sd}.{key}', parent=rig.PARENT[b + sd], of=b + sd, rule='twist', t=t))
        for i in range(1, FINGERS + 1):
            for j in range(3): D.append(dict(name=FINGER(i, sd, j), parent='hand' + sd if j == 0 else FINGER(i, sd, j - 1), of='hand' + sd, rule='curl', key=j))
        D.append(dict(name='thumb' + sd, parent='hand' + sd, of='hand' + sd, rule='curl', key='thumb'))
    return D
DEFORM = deform_bones(); ALL = rig.BONES + [d['name'] for d in DEFORM]; DEF = {d['name']: d for d in DEFORM}
PARENT = dict(rig.PARENT, **{d['name']: d['parent'] for d in DEFORM})

def finger_lines(V, F, L, sg, knuck, k):
    """Each finger's line in the T-pose (figure axes), from the thumb's side: its outline traced from where the fingers
    part to its tip (an outline round one finger, not two grown together), its root where that line crosses the
    knuckles. [(root, tip)] for the FINGERS longest."""
    X = sg * V[:, 0]; tracks = []
    for x in np.arange(L['knuckle'], X.max(), 0.002):
        o = outlines(V[:, [1, 2, 0]] * [1, 1, sg], F if sg > 0 else F[:, ::-1], x)
        o = [q for q in o if abs(q[0][1] - L['shoulder']) < 0.12 and 0.012 * k < q[1] < 0.115 * k and q[0][1] > knuck[2] - 0.012 * k]
        for q in o:
            y, z = q[0][0], q[0][1]; near = [t for t in tracks if x - t[-1][0] < 0.011 and abs(t[-1][1] - y) < 0.012 * k and abs(t[-1][2] - z) < 0.015 * k]
            (min(near, key=lambda t: abs(t[-1][1] - y)).append((x, y, z)) if near else tracks.append([(x, y, z)]))
    tracks = sorted([np.array(t) for t in tracks if len(t) >= 4], key=len)[::-1][:FINGERS]
    if len(tracks) < FINGERS: return block_lines(V, F, L, sg, knuck, k)
    lines = []
    for t in tracks:
        ay = np.polyfit(t[:, 0], t[:, 1], 1); az = np.polyfit(t[:, 0], t[:, 2], 1); x0, x1 = L['knuckle'], t[-1, 0] + 0.006 * k
        lines.append((np.array([sg * x0, np.polyval(ay, x0), np.polyval(az, x0)]), np.array([sg * x1, np.polyval(ay, x1), np.polyval(az, x1)])))
    lines.sort(key=lambda r: r[0][1])                                       # (the index first: the most forward)
    if len(lines) < FINGERS: raise ValueError(f'hand {sg}: {len(lines)} fingers traced, {FINGERS} wanted')
    return lines

def block_lines(V, F, L, sg, knuck, k):
    """The fingers' lines where they have grown together (a hand modelled as one block past the knuckles, the thumb
    apart): the block, the outlines at the hand's height above the thumb from the knuckles to the tip, cut across its
    width at the knuckles into FINGERS equal strips; each finger from its strip's middle at the knuckles to its strip's
    farthest point. [(root, tip)], the index first."""
    P = []
    for x in np.arange(L['knuckle'], (sg * V[:, 0]).max() + 0.002, 0.002):
        o = outlines(V[:, [1, 2, 0]] * [1, 1, sg], F if sg > 0 else F[:, ::-1], x)
        o = [q for q in o if abs(q[0][1] - L['shoulder']) < 0.12 and q[1] > 0.012 * k]
        if not o: continue
        hi = max(q[0][1] for q in o); P += [np.c_[np.full(len(q[2]), x), q[2]] for q in o if q[0][1] > hi - 0.03 * k]   # (x, y, z)
    P = np.concatenate(P); at = P[P[:, 0] < L['knuckle'] + 0.004]; y0, y1 = at[:, 1].min(), at[:, 1].max(); lines = []
    for i in range(FINGERS):
        a, b = y0 + (y1 - y0) * i / FINGERS, y0 + (y1 - y0) * (i + 1) / FINGERS; S = P[(P[:, 1] >= a) & (P[:, 1] <= b)]
        r = S[S[:, 0] < L['knuckle'] + 0.004]; t = S[S[:, 0] > S[:, 0].max() - 0.01 * k]
        lines.append((np.array([sg * L['knuckle'], (a + b) / 2, np.median(r[:, 2])]), np.array([sg * (S[:, 0].max() + 0.006 * k), np.median(t[:, 1]), np.median(t[:, 2])])))
    return lines

def hand_parts(V, F, L, sg):
    """The hand's points (figure axes) as the fingers and thumb lie in the T-pose: the knuckles' middle, each finger's
    knuckle, middle and end joints and tip, the thumb's root and tip."""
    X = sg * V[:, 0]; tipx = X.max(); kn, k = L['knuckle'], V[:, 2].max() / 1.8
    def fingers(x):
        o = outlines(V[:, [1, 2, 0]] * [1, 1, sg], F if sg > 0 else F[:, ::-1], x)
        o = [q for q in o if abs(q[0][1] - L['shoulder']) < 0.12 and q[1] > 0.02]
        if not o: return None
        hi = max(q[0][1] for q in o); fs = [q for q in o if q[0][1] > hi - 0.03]        # (the thumb hangs lower)
        P = np.concatenate([q[2] for q in fs]); c = P.mean(0); return np.array([sg * x, c[0], c[1]])
    knuck = fingers(kn); fl = [(r, *(r + f * (t - r) for f in PHALANX), t) for r, t in finger_lines(V, F, L, sg, knuck, k)]
    # the thumb: the lowest, foremost outline between the wrist and the knuckles
    th = []
    for x in np.arange(L['wrist'] + 0.02 * k, tipx, 0.004):
        o = outlines(V[:, [1, 2, 0]] * [1, 1, sg], F if sg > 0 else F[:, ::-1], x); o = [q for q in o if abs(q[0][1] - L['shoulder']) < 0.12 and q[1] > 0.02]
        lo = [q for q in o if q[0][1] < knuck[2] - 0.01 and q[0][0] < knuck[1] - 0.02] if len(o) >= 2 else []
        if lo: q = min(lo, key=lambda q: q[0][1]); th.append(np.array([sg * x, q[0][0], q[0][1]]))
        elif len(th): break
    th = np.array(th); root = th[0] + (th[0] - th[-1]) * 0.35 if len(th) > 1 else knuck
    return dict(knuck=knuck, fingers=fl, troot=root, ttip=th[-1] if len(th) else knuck)

def joints(M):
    """The joints and end points (figure axes) in the T-pose."""
    V, F = M['V'], M['F']; L = M['L']; H = V[:, 2].max(); k = H / 1.8; J = {}
    for b in ('hips', 'abd', 'spine2', 'chest', 'neck'):
        x = rig.middle(V, F, L[b]); J[b] = np.array([x, rig.depth_mid(V, F, L[b], x), L[b]])
    mh, ms = rig.middle(V, F, L['hip']), rig.middle(V, F, L['shoulder'])
    hx = rig.middle(V, F, L['head']); J['head'] = np.array([hx, rig.depth_mid(V, F, L['head'], hx, 0.03), L['head']])
    top = V[np.hypot(V[:, 0] - hx, V[:, 1] - J['head'][1]) < 0.05]; J['top'] = np.array([hx, J['head'][1], top[:, 2].max() - 0.02])
    for sd, sg in (('L', 1), ('R', -1)):
        knee = rig.centre(V, F, L['knee'], (sg * 0.15 * k, 0.05)); sock = rig.centre(V, F, 0.25 * k, (knee[0], knee[1]))
        t = (L['ankle'] - knee[2]) / (sock[2] - knee[2]); ank = knee + (sock - knee) * t
        hx_ = mh + sg * L['hipx']; hip = np.array([hx_, rig.depth_mid(V, F, L['hip'], hx_), L['hip']])
        foot = V[(np.abs(V[:, 0] - ank[0]) < 0.08 * k) & (V[:, 2] < 0.08)]; heel, tip = foot[:, 1].max(), foot[:, 1].min()
        toe = rig.shoe_at(V, F, heel + rig.TOE * (tip - heel), ank[0]); end = rig.shoe_at(V, F, tip + 0.03, toe[0])
        J['thigh' + sd], J['shin' + sd], J['foot' + sd], J['toe' + sd], J['tip' + sd] = hip, knee, ank, toe, end
        a = lambda x: arm_at(V, F, x, sg)[0]
        sh = a(L['shx']); sh[0] = sg * L['shx']; el, wr = a(L['elbow']), a(L['wrist'])
        Hd = hand_parts(V, F, L, sg)
        J['clav' + sd] = np.array([ms + (sh[0] - ms) * 0.14, sh[1], sh[2] + 0.025 * k]); J['upper' + sd], J['fore' + sd], J['hand' + sd] = sh, el, wr
        J['glove' + sd] = Hd['knuck']; J['thumb' + sd] = Hd['troot']; J['thumbtip' + sd] = Hd['ttip']
        for i, pts in enumerate(Hd['fingers'], 1):
            for j in range(3): J[FINGER(i, sd, j)] = pts[j]
            J[f'fing{i}{sd}.tip'] = pts[3]
        for key, f in (('t0', 1 / 3), ('t1', 2 / 3)):
            for b, e in (('upper', 'fore'), ('fore', 'hand'), ('thigh', 'shin')): J[f'{b}{sd}.{key}'] = J[b + sd] + f * (J[e + sd] - J[b + sd])
        Bp = blade(V, J, sh, sg, k); J['scap' + sd] = Bp.reshape(-1, 3).mean(0)
        for e, key in enumerate(PLATE): J[f'scap{sd}.{key}0'], J[f'scap{sd}.{key}1'] = Bp[e]          # (points, as every joint)
    for a in ('chin', 'mouth'): J[a] = np.array([hx, V[(np.abs(V[:, 2] - L[a]) < 0.006) & (np.abs(V[:, 0] - hx) < 0.03 * k), 1].min(), L[a]])
    return {a: np.asarray(b, float) for a, b in J.items()}

def blade(V, J, sh, sg, k):
    """The shoulder blade's two edges as segments under the back's skin (figure axes): its inner edge from the top down to
    the lower angle, and its spine out to the top of the shoulder (BLADE)."""
    mx = J['chest'][0]; B = {a: b * k for a, b in BLADE.items()}
    def at(x, z):
        m = (np.abs(V[:, 0] - x) < 0.01 * k) & (np.abs(V[:, 2] - z) < 0.01 * k); return np.array([x, V[m, 1].max() - B['inset'], z])   # (y: back)
    inner = (at(mx + sg * B['inner'], sh[2] - B['top']), at(mx + sg * B['lower'], sh[2] - B['low']))
    spine = (at(mx + sg * B['inner'], sh[2] - B['spine']), at(sh[0] - sg * 0.03 * k, sh[2] - 0.005 * k))
    return np.array([inner, spine])

def segments(J):
    """Each deform-carrying bone's stretch of the body (for the weights): a limb bone split in three for its twist bones;
    a segment (a, b), or a list of them for a plate."""
    S = {}
    for b in rig.BONES[1:]: S[b] = (J[b], J[rig.END[b]])
    for sd in 'LR':
        S['clav' + sd] = (J['clav' + sd], J['clav' + sd] + rig.REACH * (J['upper' + sd] - J['clav' + sd]))
        S['scap' + sd] = [(J[f'scap{sd}.{key}0'], J[f'scap{sd}.{key}1']) for key in PLATE]   # (a plate: more than one segment)
        for b, e in (('upper', 'fore'), ('fore', 'hand'), ('thigh', 'shin')):
            S[f'{b}{sd}.t0'] = (J[b + sd], J[f'{b}{sd}.t0']); S[f'{b}{sd}.t1'] = (J[f'{b}{sd}.t0'], J[f'{b}{sd}.t1']); S[b + sd] = (J[f'{b}{sd}.t1'], J[e + sd])
        S['hand' + sd] = (J['hand' + sd], J['glove' + sd]); S['thumb' + sd] = (J['thumb' + sd], J['thumbtip' + sd])
        for i in range(1, FINGERS + 1):
            ends = [J[FINGER(i, sd, j)] for j in range(3)] + [J[f'fing{i}{sd}.tip']]
            for j in range(3): S[FINGER(i, sd, j)] = (ends[j], ends[j + 1])
    return S

ENDS = ('head', 'thumbL', 'thumbR', 'toeL', 'toeR') + tuple(FINGER(i, sd, 2) for sd in 'LR' for i in range(1, FINGERS + 1))

JAW = dict(ear=0.034, nape=0.016)            # how far under that line the head's skin reaches, at the ear and at the nape (m at 1.8 m)
def jawline(X, J, k):
    """Height of the head's lower edge over each point: from the chin rising to 1 cm under the head's joint behind it, and lower
    than that line from behind the chin on (`JAW`): under the jaw's corners and the ears' lobes. All of the jaw is the head's; where
    the head's turn melts into the neck's is on the neck, under it. (On the line itself, until 2027-01-01, the melt ran along the
    jaw's edge: up to 2 cm of it stayed behind with the neck.) k 0: the line itself."""
    c = J['chin']; h = J['head']; t = np.clip((X[:, 1] - c[1]) / max(h[1] - c[1], 1e-3), 0, 1)
    low = JAW['ear'] * sstep(-0.05, 0.35, t) + (JAW['nape'] - JAW['ear']) * sstep(0.02, 0.07, (X[:, 1] - h[1]) / max(k, 1e-9))
    return c[2] - 0.005 + t * (h[2] - 0.01 - c[2] + 0.005) - k * low

def labels(V, F, J):
    """Each vertex the bone nearest along the surface from where that bone's own
    rays leave the body; above the jaw, the head."""
    S = segments(J); bones = ALL[1:]; n = len(V)
    pieces = lambda b: S[b] if isinstance(S[b], list) else [S[b]]; dist = lambda X, b: np.min([rig.seg_dist(X, a, c) for a, c in pieces(b)], 0)
    T = V[F]; Nf = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); Nf /= np.maximum(np.linalg.norm(Nf, axis=1, keepdims=True), 1e-15)
    Dall = np.stack([dist(V, b) for b in bones], 1)
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); ew = np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1)
    G = np.full((n, len(bones)), np.inf)
    for bi, b in enumerate(bones):
        OO, DD = [], []; ends = b in ENDS
        for a, c in pieces(b):
            ax = (c - a) / np.linalg.norm(c - a); u = np.cross(ax, [0.3, 0.2, 1.0]); u /= np.linalg.norm(u); w = np.cross(ax, u)
            ang = np.linspace(0, 2 * np.pi, 24, endpoint=False); dirs = np.cos(ang)[:, None] * u + np.sin(ang)[:, None] * w
            ts = np.linspace(0.05, 1.0 if ends else 0.95, 9); O = np.repeat(a + ts[:, None] * (c - a), len(dirs), 0); D = np.tile(dirs, (len(ts), 1))
            if ends: O = np.vstack([O, np.repeat(c[None], 13, 0)]); D = np.vstack([D, ax, *(ax * 0.6 + dirs[::2] * 0.8)])
            OO.append(O); DD.append(D)
        O = np.vstack(OO); D = np.vstack(DD); D = D / np.linalg.norm(D, axis=1, keepdims=True)
        near = dist(T.reshape(-1, 3), b).reshape(-1, 3).min(1) < 0.45; idx = np.nonzero(near)[0]
        t, f = rig.exits(O, D, T[idx], Nf[idx]); hit = f >= 0; Xh = O[hit] + D[hit] * t[hit, None]
        own = np.argmin(np.stack([dist(Xh, q) for q in bones], 1), 1) == bi
        sv = np.unique(F[idx[f[hit][own]]].ravel())
        if not len(sv): continue
        src = n; rows = np.concatenate([e[:, 0], e[:, 1], np.full(len(sv), src)]); cols = np.concatenate([e[:, 1], e[:, 0], sv])
        g = sp.coo_matrix((np.concatenate([ew, ew, Dall[sv, bi] + 1e-6]), (rows, cols)), (n + 1, n + 1)).tocsr()
        G[:, bi] = dijkstra(g, indices=src)[:n]
    lab = np.argmin(G, 1); lost = ~np.isfinite(G.min(1)); lab[lost] = np.argmin(Dall[lost], 1)
    lab[V[:, 2] > jawline(V, J, V[:, 2].max() / 1.8)] = bones.index('head')
    return lab, Dall

def weights(V, F, J, keep=4, heat=rig.HEAT):
    """The skin weights: heat diffusion over the surface from each vertex's own bone, over every deform bone."""
    bones = ALL[1:]; n = len(V); lab, Dall = labels(V, F, J); d = Dall[np.arange(n), lab]; L, Mv = rig.cotan(V, F); Hh = heat / np.maximum(d, 0.01) ** 2
    held = V[:, 2] > jawline(V, J, V[:, 2].max() / 1.8) + 0.01; Hh[held] = 1e9 / np.maximum(Mv[held], 1e-12)
    A = splu((L + sp.diags(Mv * Hh)).tocsc()); Wt = np.zeros((n, len(bones)))
    for bi in range(len(bones)):
        rhs = Mv * Hh * (lab == bi)
        if rhs.any(): Wt[:, bi] = A.solve(rhs)
    Wt = np.clip(Wt, 0, 1); top = np.argsort(-Wt, 1)[:, :keep]; w = np.take_along_axis(Wt, top, 1); w /= w.sum(1, keepdims=True)
    return top + 1, w.astype(np.float32), lab + 1

# ── rest pose, bind, posing ──────────────────────────────────────────────────────────────────────────────────────────
three = lambda P: np.stack([np.asarray(P)[..., 0], np.asarray(P)[..., 2], -np.asarray(P)[..., 1]], -1)

def skeleton(J):
    """The control bones' rest pose and bind (rig.skeleton: the limbs hanging straight down in the rest pose, the bind
    turning them out into the T-pose), and the deform bones': a twist bone at its limb's joint with its limb's bind, a
    finger bone at its joint in the hand's frame."""
    ref, bind, lift = rig.skeleton(J); Q = {a: three(b) for a, b in J.items()}
    Wh = {sd: rig.towards(Q['glove' + sd] - Q['hand' + sd]) for sd in 'LR'}
    for d in DEFORM:
        if d['rule'] == 'twist': ref[d['name']] = ref[d['of']]; (bind.__setitem__(d['name'], bind[d['of']]) if d['of'] in bind else None)
        elif d['rule'] == 'girdle': ref[d['name']] = ref[d['of']] + (Q[d['name']] - Q[d['of']])   # (the clavicle rests as it stands in the T-pose)
        else: sd = d['of'][-1]; ref[d['name']] = ref['hand' + sd] + Wh[sd].T @ (Q[d['name']] - Q['hand' + sd])
    for sd in 'LR': ref[f'thumb{sd}.tip'] = ref['hand' + sd] + Wh[sd].T @ (Q['thumbtip' + sd] - Q['hand' + sd])   # (not a bone: where the thumb points)
    return ref, bind, lift

def rotm(axis, a):
    axis = np.asarray(axis, float); axis = axis / np.linalg.norm(axis); K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K

def curls(ref):
    """Each finger bone's turn toward the palm in the fist (local, in the hand's rest frame: the hand hangs down, the
    palm toward the body): each finger about its own knuckles' line; the thumb the least turn about its root that points
    it across the curled index finger's middle bone, THUMB_OFF outside it (where a fist's thumb lies)."""
    C = {}
    for sd, sg in (('L', 1), ('R', -1)):
        palm0 = np.array([-sg, 0, 0.0]); dm = 0
        for i in range(1, FINGERS + 1):
            d = ref[FINGER(i, sd, 1)] - ref[FINGER(i, sd, 0)]; d /= np.linalg.norm(d); dm = dm + d; palm = palm0 - d * (d @ palm0); palm /= np.linalg.norm(palm)
            ax = np.cross(d, palm)
            for j in range(3): C[FINGER(i, sd, j)] = rotm(ax, CURL[j])
        d = dm / np.linalg.norm(dm); palm = palm0 - d * (d @ palm0); palm /= np.linalg.norm(palm)
        a, b, c = (FINGER(1, sd, j) for j in range(3)); Pb = ref[a] + C[a] @ (ref[b] - ref[a]); Pc = Pb + C[a] @ C[b] @ (ref[c] - ref[b])
        T = (Pb + Pc) / 2 + palm * THUMB_OFF; v = ref[f'thumb{sd}.tip'] - ref['thumb' + sd]; u = T - ref['thumb' + sd]
        C['thumb' + sd] = rig.towards(u) @ rig.towards(v).T                    # (v onto u's way)
    return C

def swing_twist(D):
    """D = S T with T a turn about the bone's own length (y): (S, the twist's angle)."""
    tr_ = np.trace(D); w = np.sqrt(max(1 + tr_, 1e-12)) / 2; y = (D[0, 2] - D[2, 0]) / (4 * w); a = 2 * np.arctan2(y, w)
    return D @ rotm([0, 1, 0], -a), a

def world(ref, rots, bind=None, move=None, hips_dy=0.0, fist=1.0, twist=True):
    """Every bone's world rotation and place: the control bones from their local turns (rig.world), the deform bones by
    their rules (`bind`: the control bones' bind turns, for the twist; at the bind itself the twist bones are their
    limb's and the fingers open)."""
    R, P = rig.world(ref, rots, hips_dy, move); C = curls(ref)
    for d in DEFORM:
        nm, p, o = d['name'], d['parent'], d['of']
        if d['rule'] == 'twist':
            Q = R[p].T @ R[o]; Qb = rig.from_euler(bind[o]) if bind is not None and o in bind else np.eye(3)
            S, a = swing_twist(Qb.T @ Q); R[nm] = R[p] @ Qb @ S @ rotm([0, 1, 0], (d['t'] if twist else 1.0) * a); P[nm] = P[o]
        elif d['rule'] == 'girdle': R[nm] = R[p]; P[nm] = P[p] + R[p] @ (ref[nm] - ref[p])
        else:
            Cm = C[nm]
            if fist != 1.0: ax, ang = axis_angle(C[nm]); Cm = rotm(ax, ang * fist)
            R[nm] = R[p] @ Cm; P[nm] = P[p] + R[p] @ (ref[nm] - ref[p])
    return R, P

def axis_angle(Rm):
    a = np.arccos(np.clip((np.trace(Rm) - 1) / 2, -1, 1))
    if a < 1e-9: return np.array([1.0, 0, 0]), 0.0
    return np.array([Rm[2, 1] - Rm[1, 2], Rm[0, 2] - Rm[2, 0], Rm[1, 0] - Rm[0, 1]]) / (2 * np.sin(a)), a

def skin_mats(skel, rots, move=None, fist=1.0, twist=True):
    """Per bone (ALL's order) the skinning transform from the T-pose to the pose: rotation and translation."""
    ref, bind, lift = skel; Rb, Pb = world(ref, bind, bind, None, -lift, fist=0.0); Rp, Pp = world(ref, rots, bind, move, 0.0, fist, twist)
    A = np.stack([Rp[b] @ Rb[b].T for b in ALL]); t = np.stack([Pp[b] - A[i] @ Pb[b] for i, b in enumerate(ALL)]); return A, t

def pose(V3, idx, w, skel, rots, move=None, fist=1.0, dq=False, twist=True):
    """The T-pose's points (three.js axes) moved into a pose: linear blend skinning, or dual quaternions (dq)."""
    A, t = skin_mats(skel, rots, move, fist, twist)
    if not dq:
        M = (w[..., None, None] * A[idx]).sum(1); T = (w[..., None] * t[idx]).sum(1); return np.einsum('nij,nj->ni', M, V3) + T
    q = np.stack([quat(a) for a in A]); qd = np.stack([0.5 * qmul(np.r_[0, tt], qq) for tt, qq in zip(t, q)])
    q0 = q[idx]; s = np.sign((q0 * q0[:, :1]).sum(-1)); s[s == 0] = 1
    b0 = (w[..., None] * s[..., None] * q0).sum(1); be = (w[..., None] * s[..., None] * qd[idx]).sum(1); nrm = np.linalg.norm(b0, axis=1, keepdims=True); b0 /= nrm; be /= nrm
    Rm = np.stack([qmat(x) for x in b0]); tr_ = 2 * qmul_n(be, conj_n(b0))[:, 1:]; return np.einsum('nij,nj->ni', Rm, V3) + tr_

def quat(Rm):
    w = np.sqrt(max(0, 1 + np.trace(Rm))) / 2
    if w > 1e-6: return np.array([w, (Rm[2, 1] - Rm[1, 2]) / (4 * w), (Rm[0, 2] - Rm[2, 0]) / (4 * w), (Rm[1, 0] - Rm[0, 1]) / (4 * w)])
    ax, a = axis_angle(Rm); return np.r_[np.cos(a / 2), np.sin(a / 2) * ax]
def qmul(a, b):
    return np.array([a[0] * b[0] - a[1:] @ b[1:], *(a[0] * b[1:] + b[0] * a[1:] + np.cross(a[1:], b[1:]))])
def qmul_n(a, b):
    return np.c_[a[:, 0] * b[:, 0] - (a[:, 1:] * b[:, 1:]).sum(1), a[:, :1] * b[:, 1:] + b[:, :1] * a[:, 1:] + np.cross(a[:, 1:], b[:, 1:])]
def conj_n(a): return a * [1, -1, -1, -1]
def qmat(q):
    w, x, y, z = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def skin(M):
    """The skin weights of the fighter: `weights`, or with gloves on (M['worn']) the body's, what the fingers' bones would
    carry given to the hand, and each glove's points the hand's alone."""
    W = M.get('worn')
    if not W: return weights(M['V'], M['F'], M['J'])
    idx, w, lab = weights(M['V'][:W['body']], M['F'][:W['faces']], M['J']); hand = {sd: ALL.index('hand' + sd) for sd in 'LR'}
    to = np.arange(len(ALL)); to[[i for i, b in enumerate(ALL) if b in DEF and DEF[b]['rule'] == 'curl']] = [hand[DEF[b]['of'][-1]] for b in ALL if b in DEF and DEF[b]['rule'] == 'curl']
    idx, lab = to[idx], to[lab]
    for k in range(idx.shape[1]):
        for l in range(k + 1, idx.shape[1]):
            same = (idx[:, k] == idx[:, l]) & (w[:, l] > 0); w[same, k] += w[same, l]; w[same, l] = 0; idx[same, l] = 0   # (0: the root, which carries nothing)
    g = np.array([hand[sd] for sd in W['side']]); gi = np.zeros((len(g), idx.shape[1]), idx.dtype); gi[:, 0] = g; gw = np.zeros((len(g), idx.shape[1]), w.dtype); gw[:, 0] = 1
    return np.vstack([idx, gi]), np.vstack([w, gw]), np.concatenate([lab, g])

def made_from(M):
    """What the skin weights were made from, as one line: the mesh, the joints (so the card's height and levels), the
    bones, and the code that weighs (this file and rig.py)."""
    h = hashlib.sha256()
    for a in (M['V'], M['F'], *(np.asarray(M['J'][k], float) for k in sorted(M['J']))): h.update(np.ascontiguousarray(a).tobytes())
    h.update(' '.join([*sorted(M['J']), *ALL]).encode())
    for f in (__file__, rig.__file__) + ((glove.__file__,) if 'worn' in M else ()): h.update(open(f, 'rb').read())
    return h.hexdigest()

def build(name, cache=None):
    """The fighter: mesh, levels, joints, weights (cached in `cache`, and made again when what they came from is not the
    same), skeleton."""
    M = load(name); M['L'] = levels(M['V'], M['F'], M['card']); J = joints(M); M['J'] = J
    if M['card'].get('glove'): glove.put_on(M)                               # (the joints are the bare hands')
    at = os.path.join(cache, f'model_{name}.npz') if cache else None; made = made_from(M)
    Z = np.load(at) if at and os.path.exists(at) else None
    if Z is not None and 'made' in Z and str(Z['made']) == made: idx, w, lab = Z['idx'], Z['w'], Z['lab']
    else:
        idx, w, lab = skin(M)
        if at: np.savez(at, idx=idx, w=w, lab=lab, made=made)
    M['idx'], M['w'], M['lab'] = idx, w, lab; M['skel'] = skeleton(J); M['N'] = vnormals(M['V'], M['F']); return M

# ── weight: each bone's mass and middle ─────────────────────────────
FLESH = 1.0; CURLS = 0.1; FOOT = 0.0145; SHOE = 0.4

def cell_weights(X, V, idx, w, near=8):
    """Each cell's share per bone (ALL's order): the skin weights of the nearest surface points, inversely to distance."""
    from scipy.spatial import cKDTree
    d, nn = cKDTree(V).query(X, near); wt = 1 / np.maximum(d, 1e-4); wt /= wt.sum(1, keepdims=True); Wb = np.zeros((len(X), len(ALL)))
    for k in range(near):
        for j in range(idx.shape[1]): np.add.at(Wb, (np.arange(len(X)), idx[nn[:, k], j]), wt[:, k] * w[nn[:, k], j])
    return Wb

def hem(V, F, J, sg):
    """How high the shorts' leg ends on one side: going up from the knee, where the leg's outline first grows by half."""
    z = J['shinL'][2] + 0.05; prev = None
    while z < J['thighL'][2]:
        o = [q for q in outlines(V, F, z) if sg * q[0][0] > 0.03]
        if o:
            p = max(q[1] for q in o)
            if prev is not None and p > 1.5 * prev: return z
            prev = p
        z += 0.005
    return J['thighL'][2] - 0.1

def weigh(M, h=0.005):
    """Per bone (ALL's order) kg and the cells. Flesh 1 kg/L; the shoes: the foot inside (1.45 % of the body, Dempster)
    and 0.4 kg of shoe; the shorts: the leg inside them taken as growing evenly from the bare leg under the hem to the
    body at the hip joint, the rest air; the curls (the card's `curls`) 0.1 kg/L outside a skull the size
    of the other fighter's bare head. The card's `kg`, where set: the flesh is as much denser (or lighter) everywhere as
    makes all of him that; what he wears and the curls stay what they are, and so does each part's middle."""
    import mass as mz
    V, F, J = M['V'], M['F'], M['J']; X = mz.voxels(V, F, h); Wb = cell_weights(X, V, M['idx'], M['w']); h3 = h ** 3 * 1000
    B = {b: i for i, b in enumerate(ALL)}; Mb = Wb * FLESH * h3; notes = {}
    mid = J['hips'][0]; z0 = X[:, 2].min(); iz = np.round((X[:, 2] - z0) / h).astype(int); zl = z0 + np.arange(iz.max() + 1) * h
    hm = min(hem(V, F, J, 1), hem(V, F, J, -1))                             # (the shorts are the same both sides)
    for sd, sg in (('L', 1), ('R', -1)):
        side = sg * (X[:, 0] - mid) > 0; thigh = [B['hips']] + [B[b] for b in ALL if b.startswith('thigh' + sd)]; hip = J['thigh' + sd][2]
        A = np.bincount(iz[side], Wb[side][:, thigh + [B['shin' + sd]]].sum(1), minlength=len(zl))
        k0 = int(np.round((hm - 0.01 - zl[0]) / h)); k1 = int(np.round((hip - zl[0]) / h)); ks = np.arange(k0 + 2, k1)
        body = A[k0] + (A[k1] - A[k0]) * (zl[ks] - zl[k0]) / (zl[k1] - zl[k0]); f = np.ones(len(zl)); f[ks] = np.clip(body / np.maximum(A[ks], 1e-9), 0, 1)
        cells = np.nonzero(side)[0]; Mb[np.ix_(cells, thigh)] *= f[iz[cells], None]
        notes['shorts' + sd] = dict(hem=round(float(hm), 3), air_litres=round(float(((1 - f[iz[cells]])[:, None] * Wb[np.ix_(cells, thigh)]).sum() * h3), 2))
    curls = 0.0
    if M['card'].get('curls'):
        c = J['mouth']; k = V[:, 2].max() / 1.8; ctr = np.array([0, c[1] + 0.081 * k, c[2] + 0.083 * k]); ax = np.array([0.083, 0.081, 0.083]) * k
        hr = (X[:, 2] > c[2]) & ((((X - ctr) / ax) ** 2).sum(1) > 1); Mb[hr] *= CURLS / FLESH; curls = float(Mb[hr].sum())
        notes['curls'] = dict(litres=round(float(hr.sum() * h3), 2), kg=round(curls, 2))
    shoe = {}; mitt = {}
    if M.get('worn'):                                                        # (the gloves: what is in them is weighed below)
        for sd, sg in (('L', 1), ('R', -1)):
            O, a = M['worn']['cut'][sd]; cells = (sg * (X[:, 0] - mid) > 0) & ((X - O) @ a > 0); Mb[cells] = 0; mitt[sd] = cells
        notes['gloves'] = dict(litres=round(float(sum(c.sum() for c in mitt.values()) * h3 / 2), 2))
    for sd, sg in (('L', 1), ('R', -1)):
        top = J['foot' + sd][2] + 0.06 * V[:, 2].max() / 1.8; cells = (sg * (X[:, 0] - mid) > 0) & (X[:, 2] < top); bs = [B['foot' + sd], B['toe' + sd]]
        Mb[np.ix_(cells, bs)] = 0; shoe[sd] = (cells, bs)
    flesh = Mb.sum() - curls; body = flesh / (1 - 2 * FOOT - (2 * glove.HAND if mitt else 0))
    for sd, (cells, bs) in shoe.items():
        Wc = Wb[np.ix_(cells, bs)]; Mb[np.ix_(cells, bs)] += FOOT * body * Wc / Wc.sum(); Mb[cells] += SHOE / cells.sum() * Wb[cells] / Wb[cells].sum(1, keepdims=True)
    for sd, cells in mitt.items(): Mb[cells, B['hand' + sd]] += (glove.HAND * body + glove.GLOVE) / cells.sum()
    kg = M['card'].get('kg')
    if kg:
        made = Mb.sum(); worn = curls + 2 * SHOE + (2 * glove.GLOVE if mitt else 0); f = (kg - worn) / (made - worn); own = np.zeros(len(X)); own[hr if curls else []] = 1   # (cells whose weight is hair's)
        kit = np.zeros_like(Mb)
        for sd, (cells, bs) in shoe.items(): kit[cells] += SHOE / cells.sum() * Wb[cells] / Wb[cells].sum(1, keepdims=True)
        for sd, cells in mitt.items(): kit[cells, B['hand' + sd]] += glove.GLOVE / cells.sum()
        Mb = np.where(own[:, None] > 0, Mb, (Mb - kit) * f + kit); notes['set_kg'] = dict(from_volume=round(float(made), 2), flesh_kg_per_litre=round(float(f * FLESH), 3))
    notes['kg'] = round(float(Mb.sum()), 2); return X, Mb, notes

FOLD = {d['name']: d['of'] for d in DEFORM}

def masses(M):
    """What the runtime and the motion grammar read: per control bone (the deform bones folded into theirs) kg, score
    and middle in its own rest frame. The fingers' share is placed as they are in the fist."""
    X, Mb, notes = weigh(M); ref, bind, lift = M['skel']; th = three(X)
    Rb, Pb = world(ref, bind, bind, None, -lift, fist=0.0); Rf, Pf = world(ref, bind, bind, None, -lift, fist=1.0)
    kg = {}; mom = {}
    for i, b in enumerate(ALL):
        m = Mb[:, i].sum()
        if m <= 0: continue
        c = (Mb[:, i] @ th) / m; loc = (c - Pb[b]) @ Rb[b]                           # (in the bone's own frame, at the bind)
        o = FOLD.get(b, b); at = Pf[b] + Rf[b] @ loc if b in FOLD and DEF[b]['rule'] == 'curl' else Pb[b] + Rb[b] @ loc
        kg[o] = kg.get(o, 0) + m; mom[o] = mom.get(o, 0) + m * ((at - Pb[o]) @ Rb[o])
    import mass as mz
    mb = np.array([kg.get(b, 0) for b in rig.BONES]); sc = mz.scores(mb)
    return dict(kg=round(float(mb.sum()), 3), bones={b: dict(kg=round(float(kg[b]), 4), score=float(sc[i]), com=np.round(mom[b] / kg[b], 4).tolist()) for i, b in enumerate(rig.BONES) if kg.get(b, 0) > 0}), notes

def shape(M):
    """Each shoe's lowest point as he rests, and the head and the fists as balls in their bones' own frames
    (the fist closed)."""
    ref, bind, lift = M['skel']; V3 = three(M['V']); idx, w = M['idx'], M['w']; B = {b: i for i, b in enumerate(ALL)}
    R, P = world(ref, {}, bind, None, 0.0, fist=1.0); Q = pose(V3, idx, w, M['skel'], {}, fist=1.0)
    sole = {sd: round(float(Q[(w * np.isin(idx, [B['foot' + sd], B['toe' + sd]])).sum(1) > 0.5, 1].min()), 5) for sd in 'LR'}; balls = {}
    hand = lambda sd: ['hand' + sd] + [d['name'] for d in DEFORM if d['of'] == 'hand' + sd]
    for key, bs, b in (('head', ['head'], 'head'), ('gloveL', hand('L'), 'handL'), ('gloveR', hand('R'), 'handR')):
        Xb = Q[(w * np.isin(idx, [B[x] for x in bs])).sum(1) > 0.9]
        if key == 'head': Xb = Xb[Xb[:, 1] > P['head'][1]]
        elif M.get('worn'): Xb = Q[M['worn']['body']:][M['worn']['side'] == key[-1]][:-1]     # (the glove's own points, but for its back's middle)
        else: Xb = Xb[np.linalg.norm(Xb - P[b], axis=1) > 0.04 * V3[:, 1].max() / 1.8]      # (the fist, past the wrist)
        c, r = rig.ball(Xb); balls[key] = dict(bone=b, c=np.round((c - P[b]) @ R[b], 5).tolist(), r=round(r, 5))
    return dict(sole=sole, balls=balls)

def meta(M):
    """The skeleton as the runtime and the motion grammar read it (as splats.py's meta), with the deform bones."""
    ref, bind, lift = M['skel']; mass_, notes = masses(M)
    return dict(name=M['name'], bones=rig.BONES, parent=rig.PARENT, ref={k: np.round(v, 5).tolist() for k, v in ref.items() if k in rig.BONES},
                bind={k: np.round(v, 5).tolist() for k, v in bind.items() if k in rig.BONES}, lift=round(float(lift), 5),
                deform=[dict(d, ref=np.round(ref[d['name']], 5).tolist(), **({'curl': np.round(quat(curls(ref)[d['name']])[[1, 2, 3, 0]], 6).tolist()} if d['rule'] == 'curl' else {})) for d in DEFORM],
                mass=mass_, shape=shape(M)), notes

if __name__ == '__main__':
    import splats
    name = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else '.'; os.makedirs(out, exist_ok=True)
    B = splats.from_model(name, out); M = B['M']; J = M['J']; ref = M['skel'][0]; mt, notes = meta(M)
    print(f'  {name}: {len(M["V"])} corners, {len(M["F"])} triangles, {M["card"]["height"]} m; bones {len(rig.BONES)} control + {len(DEFORM)} deform; {mt["mass"]["kg"]} kg')
    for sd in 'LR':
        print(f'  fingers {sd} (index first), knuckle to tip:', ', '.join(f'{np.linalg.norm(J[FINGER(i, sd, 0)] - J[f"fing{i}{sd}.tip"]) * 100:.1f} cm' for i in range(1, FINGERS + 1)))
    print('  weighed:', notes)
    rows = []
    for key, rots in (('T-pose', None), ('rest', {}), ('guard', rig.POSES['guard']), ('straight', rig.POSES['straight'])):
        if rots is None: V = B['V']
        else:
            A, t = skin_mats(M['skel'], {b: rig.from_euler(v) for b, v in rots.items()}); Q = np.einsum('nij,nj->ni', (B['w'][..., None, None] * A[B['idx']]).sum(1), three(B['V'])) + (B['w'][..., None] * t[B['idx']]).sum(1)
            V = np.stack([Q[:, 0], -Q[:, 2], Q[:, 1]], 1); V[:, 2] -= V[:, 2].min()
        tiles = []
        for yaw in (0, 45, 90, 180):
            cam = Cam(np.deg2rad(yaw), 0.0, [np.median(V[:, 0]), np.median(V[:, 1]), V[:, 2].max() / 2], 400, 900, 840)
            im = np.clip(splats.mesh_render(B, cam, V)[0], 0, 255).astype(np.uint8)
            if rots is None:                                                      # (the joints found, on the T-pose)
                for u, v in cam.project(np.array([J[k] for k in ALL if k in J]))[0]: cv2.circle(im, (int(u), int(v)), 3, (0, 255, 255), -1)
            cv2.putText(im, f'{name} {key} {yaw}', (6, 18), 0, 0.5, (255, 255, 255), 1); tiles.append(im)
        rows.append(np.hstack(tiles))
    cv2.imwrite(os.path.join(out, f'model_{name}.jpg'), np.vstack(rows)[::2, ::2], [cv2.IMWRITE_JPEG_QUALITY, 88]); print('  wrote', os.path.join(out, f'model_{name}.jpg'))
