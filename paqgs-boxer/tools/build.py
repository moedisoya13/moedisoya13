"""Concept sheet -> skinned quad Gaussian splats for the game's 20-bone rig.

  python3 -I tools/build.py [infighter|outboxer|all] [--debug DIR] [--pitch N]

The front view of a character sheet is cut from the paper, split into body groups along the
joints, inflated into a relief (a Poisson solve per group: a strip of half-width r becomes a
tube of radius r), and sampled into oriented Gaussian discs (surfels): a front shell that
carries the painting pixel for pixel, a back shell painted from the front (kit as is, skin
smoothed, the face painted over), and wall splats where the relief is steep. Every splat is
bound to the rig's bones, so the game's skeleton moves it like a skinned mesh.

Output: src/splatData.ts (base64 gzip, one blob per character) read by src/splat.ts.
"""
import sys, os, json, gzip, base64, math
import numpy as np, cv2
from scipy import sparse
from scipy.sparse.linalg import spsolve
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(__file__))
from matte import matte
import turn

HERE = os.path.dirname(os.path.abspath(__file__))
BONES = ['root', 'hips', 'abd', 'chest', 'neck', 'head', 'clavL', 'upperL', 'foreL', 'handL', 'clavR', 'upperR', 'foreR', 'handR',
         'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
BI = {n: i for i, n in enumerate(BONES)}
REGION = {'skin': 0, 'trunks': 1, 'glove': 2, 'shoe': 3, 'hair': 4, 'sock': 5}

# Joints are pixels of the source sheet (the character's left is the image's right).
CHARS = {
    'infighter': dict(
        src='infighter.webp', box=(0, 0, 1024, 1536), matte=dict(close=[(630, 1290, 820, 1510), (180, 1290, 370, 1510)], carve=[(331, 442, 347, 456), (494, 862, 509, 908)]),
        height=1.80, top=38, sole=1500, pitch=5.0, cx=506,
        J=dict(hips=(506, 660), abd=(508, 565), chest=(510, 460), neck=(512, 236), head=(512, 196),
               upperL=(704, 288), foreL=(799, 500), handL=(812, 700), tipL=(800, 885),
               upperR=(320, 288), foreR=(208, 500), handR=(190, 700), tipR=(202, 885),
               thighL=(592, 715), shinL=(614, 1010), footL=(672, 1380), thighR=(402, 715), shinR=(369, 1010), footR=(318, 1380)),
        neck_cut=214, head_x=(438, 588), hem=950, collar=1296, waist=552, wrist_t=-0.2,
        rcap=dict(upper=150, fore=95, hand=105, thigh=78, shin=85),
        rho=dict(head=1.08, torso=0.72, arm=0.95, leg=0.95, foot=0.8), z0=dict(head=0.035, torso=0.0, arm=0.012, leg=0.0, foot=0.0),
        zcap=dict(torso=0.155, head=0.115), nose=(512, 150, 13, 20, 0.022), nape=178,
        # the middle of each eye on this sheet, and of the eye the side view shows (pixels of the turn-around sheet)
        eye=dict(front=[(488, 125.5), (532.5, 125.5)], side=(776.5, 241.6)),
        zbone=dict(hips=0.0, abd=-0.01, chest=-0.01, neck=0.012, head=0.03, clav=0.02, arm=0.012, leg=0.0),
        # the turn-around sheet: its side and back figures (boxes on the sheet), the sole's row, the hanging arm in the side view
        turn=dict(src='infighter_turn.webp', side=(648, 190, 830, 950), back=(840, 190, 1180, 950), sole=940,
                  arm=[(716, 335), (722, 450), (753, 532), (779, 622)], arm_r=[0.095, 0.08, 0.1]), squash=0.75,
        face=(512, 132, 50, 82), hair=lambda bgr, y: (bgr.max(-1) < 70) & (y < 105),
    ),
    'outboxer': dict(
        src='outboxer.webp', box=(60, 0, 440, 1086), matte=dict(drop=[(385, 655, 440, 1000), (150, 1040, 262, 1086), (418, 1030, 440, 1086), (60, 0, 112, 70), (60, 1063, 440, 1086)],
                                                              carve=[(60, 0, 440, 478), (325, 493, 356, 630), (122, 520, 142, 630), (236, 588, 250, 612), (251, 609, 266, 627), (321, 612, 340, 638)]),
        height=1.98, top=22, sole=1054, pitch=3.0, cx=242,
        J=dict(hips=(242, 436), abd=(241, 372), chest=(241, 302), neck=(241, 172), head=(243, 136),
               upperL=(327, 191), foreL=(346, 352), handL=(370, 524), tipL=(368, 652),
               upperR=(137, 189), foreR=(105, 351), handR=(99, 525), tipR=(108, 652),
               thighL=(292, 448), shinL=(299, 696), footL=(298, 977), thighR=(193, 447), shinR=(161, 697), footR=(124, 977)),
        neck_cut=154, head_x=(160, 328), hem=612, collar=916, waist=352, wrist_t=-0.2,
        rcap=dict(upper=52, fore=42, hand=52, thigh=46, shin=44),
        rho=dict(head=1.0, torso=0.62, arm=0.95, leg=0.95, foot=0.8), z0=dict(head=0.03, torso=0.0, arm=0.01, leg=0.0, foot=0.0),
        zcap=dict(torso=0.118, head=0.135), nose=(243, 110, 7, 11, 0.02), nape=150,
        eye=dict(front=[(228.6, 103), (260, 103.6)], side=(766.9, 126.3)),
        zbone=dict(hips=0.0, abd=-0.01, chest=-0.01, neck=0.01, head=0.025, clav=0.02, arm=0.01, leg=0.0),
        turn=dict(src='outboxer_turn.webp', side=(655, 60, 812, 820), back=(850, 60, 1135, 820), sole=806,
                  arm=[(737, 217), (733, 330), (757, 425), (773, 518)], arm_r=[0.075, 0.07, 0.1], side_carve=[(655, 60, 812, 400)],
                  # (in the back view the arms hang against the body: their joints are read off it)
                  backJ=dict(upperL=(915, 225), foreL=(898, 335), handL=(888, 415), tipL=(892, 500),
                             upperR=(1078, 225), foreR=(1098, 335), handR=(1108, 415), tipR=(1105, 500)),
                  back_rcap=dict(upper=25, fore=23, hand=34),
                  # (the concept sheet's own back view: smaller, but the arms hang clear of the body as in the front view)
                  back2=dict(src='outboxer.webp', box=(965, 0, 1200, 612), sole=596, carve=[(965, 0, 1200, 130)],
                             J=dict(upperL=(1020, 128), foreL=(997, 235), handL=(995, 288), tipL=(999, 372),
                                    upperR=(1160, 128), foreR=(1175, 235), handR=(1172, 288), tipR=(1170, 372)))), squash=0.75,
        face=(243, 104, 34, 44), head_soft=0.012, hair=lambda bgr, y: (bgr[..., 2] > 150) & (bgr[..., 1] > 120) & (bgr[..., 0] < 175) & (bgr[..., 1].astype(int) - bgr[..., 0] > 35) & (y < 150),
    ),
}
FOOT_SQUASH = 0.45   # the sheets draw the shoes from above: fold that height forward into length
FOOT_SHEAR = 0.7     # ... this much forward per unit of drawn height (front shell only: the heel stays under the ankle)
RIM = 2              # pixels at the silhouette taken from inside (paper bleeds into them)
OV = 14              # overlap between neighbouring groups at a joint, source pixels


def poisson_height(mask, free=None):
    """sqrt of the solution of lap(h) = -2, h = 0 outside: a strip of half-width r gives a half-circle of radius r.
    Across `free` pixels the surface is not pinned down (it carries on into the next body part)."""
    half = lambda m_: np.pad(cv2.resize(m_.astype(np.uint8), None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA) > 0, 1)
    sm = half(mask); fr = (half(free) & ~sm) if free is not None else np.zeros_like(sm)
    idx = -np.ones(sm.shape, np.int64); n = int(sm.sum()); idx[sm] = np.arange(n)
    ys, xs = np.nonzero(sm); me = np.arange(n)
    rows = [me]; cols = [me]; off = []; diag = np.full(n, 4.0)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        j = idx[ys + dy, xs + dx]; ok = j >= 0
        rows.append(me[ok]); cols.append(j[ok]); off.append(np.full(int(ok.sum()), -1.0))
        diag -= fr[ys + dy, xs + dx]                                  # a free neighbour does not pull toward zero
    A = sparse.csr_matrix((np.concatenate([diag] + off), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n))
    h = np.zeros(sm.shape); h[sm] = spsolve(A.tocsc(), np.full(n, 2.0))   # grid step 1 (half-res pixels)
    z = np.sqrt(np.maximum(h, 0))[1:-1, 1:-1] * 2.0                       # back to source pixels
    z = cv2.resize(z, (mask.shape[1], mask.shape[0]), interpolation=cv2.INTER_LINEAR)
    z[~mask] = 0
    return z


def strip(fg, a, b, t0, t1, cap, free_below=None):
    """Pixels of `fg` in the band around segment a->b (t0..t1 along it), as wide as the figure is
    there. A side with no paper within `cap` takes the other side's width."""
    a = np.array(a, float); b = np.array(b, float); L = np.linalg.norm(b - a); u = (b - a) / L; n = np.array([-u[1], u[0]])
    H, W = fg.shape; K = int(math.ceil((t1 - t0) * L)) + 1
    wp = np.zeros(K); wm = np.zeros(K)
    for k in range(K):
        p = a + u * (t0 * L + k)
        c = cap if free_below is None or p[1] < free_below else cap * 3
        for sgn, arr in ((1, wp), (-1, wm)):
            w = 0
            while w < c:
                q = p + n * sgn * w; x, y = int(round(q[0])), int(round(q[1]))
                if not (0 <= x < W and 0 <= y < H) or not fg[y, x]: break
                w += 1
            arr[k] = w
        if wp[k] >= c > wm[k] > 0: wp[k] = min(c, wm[k] * 1.12)
        if wm[k] >= c > wp[k] > 0: wm[k] = min(c, wp[k] * 1.12)
    wp = ndi.uniform_filter1d(wp, 9, mode='nearest'); wm = ndi.uniform_filter1d(wm, 9, mode='nearest')
    yy, xx = np.mgrid[0:H, 0:W]; d = np.stack([xx - a[0], yy - a[1]], -1)
    s = d @ u; e = d @ n; k = np.clip(np.round(s - t0 * L).astype(int), 0, K - 1)
    return fg & (s >= t0 * L) & (s <= t1 * L) & (e <= wp[k] + 0.5) & (e >= -wm[k] - 0.5)


def component(mask, seed):
    n, lb = cv2.connectedComponents(mask.astype(np.uint8))
    x, y = int(seed[0]), int(seed[1])
    if lb[y, x] == 0:
        ys, xs = np.nonzero(mask)
        if not len(ys): return mask
        k = np.argmin((xs - x) ** 2 + (ys - y) ** 2); x, y = xs[k], ys[k]
    return lb == lb[y, x]


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a + 1e-9), 0, 1); return t * t * (3 - 2 * t)


def split(fg, J, P):
    """The figure cut into body parts along its joints. P: cx, neck_cut, head_x, hem, collar (pixels), rcap."""
    H, W = fg.shape; yy, xx = np.mgrid[0:H, 0:W]; cx = P['cx']
    G = {}; cap = P['rcap']
    for s in 'LR':
        arm = strip(fg, J['upper' + s], J['fore' + s], -0.45, 1.0, cap['upper']) | strip(fg, J['fore' + s], J['hand' + s], -0.05, 1.0, cap['fore']) \
            | strip(fg, J['hand' + s], J['tip' + s], -0.25, 1.4, cap['hand'])
        G['arm' + s] = component(arm, J['fore' + s])
    noarm = fg & ~(G['armL'] | G['armR'])               # a glove hanging against the thigh is not leg
    for s in 'LR':
        side = (xx > cx) if s == 'L' else (xx <= cx)
        G['foot' + s] = component(fg & side & (yy > P['collar']), (J['foot' + s][0], P['collar'] + 30))
        leg = strip(noarm, J['thigh' + s], J['shin' + s], -0.12, 1.0, cap['thigh'], free_below=P['hem']) | strip(noarm, J['shin' + s], J['foot' + s], -0.05, 1.3, cap['shin'], free_below=0)
        G['leg' + s] = component(leg & (yy <= P['collar'] + OV) & side, J['shin' + s])
    # the trunks' ragged hem hangs lower than the row they are cut at: what of it is plainly cloth (no skin's colour) and
    # hangs from that row is trunks still (left to the leg it stands out from the thigh as a shelf)
    if P.get('lab') is not None:
        lab = P['lab'].astype(int); cloth = (np.hypot(lab[..., 1] - 128, lab[..., 2] - 128) < 20) | (lab[..., 2] < 122)
        cand = (G['legL'] | G['legR']) & cloth & (yy > P['hem'] - 2) & (yy <= P['hem'] + P['fringe'])
        cand = cv2.morphologyEx(cand.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) > 0
        n_, lb = cv2.connectedComponents(cand.astype(np.uint8)); hang = np.unique(lb[int(P['hem']) - 1][cand[int(P['hem']) - 1]])
        fringe = np.isin(lb, hang[hang > 0]) & (yy > P['hem']) & fg
        for s in 'LR': G['leg' + s] = G['leg' + s] & ~fringe
    hx0, hx1 = P['head_x']
    G['head'] = component(fg & (yy < P['neck_cut']) & (xx > hx0) & (xx < hx1), (J['head'][0], J['head'][1] - 40))
    taken = G['head'] | G['armL'] | G['armR'] | G['footL'] | G['footR'] | ((G['legL'] | G['legR']) & (yy > P['hem']))
    G['torso'] = component(fg & ~taken, J['chest'])
    # leftovers (fringes of the cut lines) go to the nearest group
    owner = -np.ones((H, W), int); names = list(G)
    for i, g in enumerate(names): owner[G[g] & (owner < 0)] = i
    owner[(G['legL'] | G['legR']) & (yy <= P['hem']) & G['torso']] = names.index('torso')
    lost = fg & (owner < 0)
    if lost.any():
        _, ind = ndi.distance_transform_edt(owner < 0, return_indices=True)
        owner[lost] = owner[ind[0][lost], ind[1][lost]]
        for i, g in enumerate(names): G[g] = G[g] | (lost & (owner == i))
    return G, names


def build(name, debug=None, pitch=None):
    C = CHARS[name]; x0, y0, x1, y1 = C['box']
    squash = C.get('squash', FOOT_SQUASH); shear = 0.0 if 'turn' in C else FOOT_SHEAR   # (a side view gives the shoe its real length)
    sheetT = cv2.imread(os.path.join(HERE, 'art', C['turn']['src'])) if 'turn' in C else None
    bgr_full = cv2.imread(os.path.join(HERE, 'art', C['src']))
    img, fg, paper = matte(bgr_full, C['box'], **C['matte'])
    fg = fg.astype(bool); H, W = fg.shape
    fg[C['sole'] - C['box'][1] + 3:] = False          # floor shadows under the shoes
    J = {k: (v[0] - x0, v[1] - y0) for k, v in C['J'].items()}
    cx = C['cx'] - x0; top = C['top'] - y0; sole = C['sole'] - y0
    q = pitch or C['pitch']
    yy, xx = np.mgrid[0:H, 0:W]

    # ── world mapping (metres): shoes folded forward, then the whole figure scaled to its height ──
    collar = C['collar'] - y0

    def world_y(py):
        up = sole - py; cu = sole - collar
        return np.where(up < cu, up * squash, cu * squash + (up - cu))
    S = C['height'] / float(world_y(np.array(float(top))))
    def world(px, py, zpx, foot=False):
        X = (px - cx) * S; Y = world_y(py) * S; Zw = zpx * S
        if foot: Zw = Zw + np.clip((py - collar), 0, None) * shear * S
        return np.stack([X, Y, Zw], -1)

    # the outermost pixels are half paper: paint them from just inside
    inner = cv2.erode(fg.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * RIM + 1, 2 * RIM + 1))) > 0
    _, ind = ndi.distance_transform_edt(~inner, return_indices=True)
    img = np.where((fg & ~inner)[..., None], img[ind[0], ind[1]], img)

    # ── groups ──
    cuts = dict(cx=cx, neck_cut=C['neck_cut'] - y0, head_x=(C['head_x'][0] - x0, C['head_x'][1] - x0), hem=C['hem'] - y0, collar=C['collar'] - y0, waist=C['waist'] - y0, rcap=C['rcap'],
                lab=cv2.cvtColor(img, cv2.COLOR_BGR2LAB), fringe=int(0.07 / S))
    G, names = split(fg, J, cuts); cap = C['rcap']
    base = {g: G[g].copy() for g in names}
    # trunks under a glove: carry the trunks' edge on down behind it
    arms = base['armL'] | base['armR']; tb = base['torso']
    for sgn in (-1, 1):
        rows = []
        for y in range(C['waist'] - y0, min(H, C['hem'] - y0)):
            xs = np.nonzero(tb[y] & ((xx[y] - cx) * sgn > 0))[0]
            if not len(xs): continue
            e = xs.max() if sgn > 0 else xs.min()
            rows.append((y, e, bool(arms[y, np.clip(e + 2 * sgn, 0, W - 1)])))
        free = [(y, e) for y, e, c in rows if not c]; cut = [(y, e) for y, e, c in rows if c]
        if len(free) > 20 and cut:
            fy_ = np.array(free[-60:], float); a_, b_ = np.polyfit(fy_[:, 0], fy_[:, 1], 1)
            for y, e in cut:
                ne = int(round(a_ * y + b_))
                lo_, hi_ = (e, ne) if sgn > 0 else (ne, e)
                if hi_ > lo_: G['torso'][y, max(0, lo_):min(W, hi_ + 1)] |= arms[y, max(0, lo_):min(W, hi_ + 1)]
    # overlap at the joints so the relief has no groove where two groups meet
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * OV + 1, 2 * OV + 1))
    for g, others in (('torso', ['armL', 'armR', 'head']), ('armL', ['torso']), ('armR', ['torso']), ('head', ['torso']), ('footL', ['legL']), ('footR', ['legR'])):
        grow = cv2.dilate(base[g].astype(np.uint8), k) > 0
        for o in others: G[g] = G[g] | (grow & base[o])
        G[g] = component(G[g], np.argwhere(base[g])[len(np.argwhere(base[g])) // 2][::-1])

    # ── relief ──
    # the neck runs on into the trunk and the shin into the shoe: no pinch where those were cut apart
    legs_out = (base['legL'] | base['legR']) & (yy > C['hem'] - y0)      # trunks are open at the hem
    if 'turn' in C:
        # shorts end in an opening, not a bag's bottom: under their hem nothing closes them
        under = cv2.dilate(G['torso'].astype(np.uint8), np.ones((2 * int(0.03 / S) + 1, 1), np.uint8)) > 0
        legs_out = legs_out | (under & ~G['torso'] & (yy > C['hem'] - y0 - 0.05 / S))
    joins = {'head': base['torso'], 'torso': base['head'] | legs_out, 'legL': base['footL'], 'legR': base['footR'], 'footL': base['legL'], 'footR': base['legR']}
    side = turn.Side(sheetT, C['turn'], C['height'], C['turn']['arm_r'], debug=f'{debug}/{name}_side.png' if debug else None) if sheetT is not None else None
    if side is not None:
        hh = sole - top; wy = lambda r: float(world_y(np.array(float(r)))) * S
        band = lambda keys, a, b: [c for k in keys for c in ((int(J[k][0] - b * hh), int(J[k][0] - a * hh)), (int(J[k][0] + a * hh), int(J[k][0] + b * hh)))]
        marks = [(C['waist'] - y0, band(['hips'], 0.045, 0.09)), (C['hem'] - y0, band(['shinL', 'shinR'], 0.0, 0.025)), (collar, band(['footL', 'footR'], 0.0, 0.02))]
        lab_ = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(float)
        chin_ = C['face'][1] + C['face'][3] - y0
        eye_ = [(wy(np.mean([e[1] for e in C['eye']['front']]) - y0), float(C['eye']['side'][1] - C['turn']['side'][1]))] if 'eye' in C else []
        side.calibrate([(wy(r), turn.edge_look(lab_, fg, r, cols)) for r, cols in marks] + [(wy(chin_), 'chin')] + eye_)
        side.cover(wy(C['waist'] - y0) - C.get('band', 0.07), wy(C['hem'] - y0))     # (the waistband: about 7 cm on both)
        print('  side view rows of chin / waist / hem / collar:', side.marks[1][1:-1][::-1].tolist(), 'by height alone:', [round(side.sole - wy(r) / side.S) for r in [chin_] + [m[0] for m in marks]])
    flat_sole = (yy > sole + 2) if side is not None else np.zeros_like(fg)    # with a real profile the shoe keeps its depth down to a flat sole
    Z = {g: poisson_height(G[g], (joins[g] | flat_sole) if g.startswith('foot') else joins.get(g)) * C['rho'][g.rstrip('LR')] for g in names}
    for g, cap in C['zcap'].items():                     # a wide trunk is not as deep as it is wide
        c = cap / S; Z[g] = Z[g] / (1 + (Z[g] / c) ** 4) ** 0.25
    # front and back surface of every part, pixels forward of the plumb line through the ankles
    Zf, Zb = {}, {}; isarm = lambda g: g.startswith('arm')
    if side is not None:
        # the side view says how far forward and back the body reaches at each height: stretch the relief to it
        F, Bk = side.profile(world_y(np.arange(H, dtype=float)) * S)
        midpx = (F + Bk) / 2 / S; halfd = (F - Bk) / 2 / S
        a0 = float(midpx[int((J['upperL'][1] + J['upperR'][1]) / 2)])           # the arms hang from the middle of the shoulder
        rows_ = np.arange(H); mids = {}; pad_ = int(0.02 / S); hem_, col_ = int(C['hem'] - y0), int(collar)
        for g in names:
            if isarm(g): Zf[g], Zb[g] = a0 + Z[g], a0 - Z[g]; continue
            # where one part runs inside another the outline is the other's: a thigh keeps going up into the trunks
            # as it was below the hem, a shin down into the shoe as above its collar, the shoe up the ankle as below it
            lo_, hi_ = (hem_ + int(2.2 * pad_), col_ - pad_) if g.startswith('leg') else (col_ + pad_ // 2, H - 1) if g.startswith('foot') else (int(C['face'][1] + C['face'][3] - y0 + 0.03 / S), hem_ - int(1.5 * pad_)) if g == 'torso' else (0, H - 1)
            src_ = np.clip(rows_, lo_, hi_); md_, hd_ = midpx[src_], halfd[src_]
            if g == 'torso':                                                # (its back is its own all the way up: the nape, not the chin, is held off)
                bsrc = np.clip(rows_, 0, hi_); f_, b_ = md_ + hd_, midpx[bsrc] - halfd[bsrc]; md_, hd_ = (f_ + b_) / 2, (f_ - b_) / 2
            if g == 'head' and C.get('head_soft', 0) > 0.005:               # (a mop of hair over a brow: a slope, not a shelf)
                md_, hd_ = (ndi.gaussian_filter1d(v, C['head_soft'] / S) for v in (md_, hd_))
            # each part reaches the profile where it is thickest in a row (where it thins to nothing the ratio means little)
            mrow = np.where(G[g], Z[g], 0).max(1); ok_ = mrow > 0.3 * mrow.max(); top_k = 3.0
            if g == 'head':
                # a head is the side view's outline right up to the crown (a relief thins to an edge there, and the head
                # with it); a tuft that stands above the side view's crown is as deep as it is wide
                ok_ = mrow > 0.06 * mrow.max(); top_k = 8.0
                tuft = rows_ < top; hd_ = np.where(tuft, 0.45 * G[g].sum(1), hd_)
            kk = np.interp(rows_, rows_[ok_], np.clip(hd_[ok_] / mrow[ok_], 0.25, top_k))
            kk = ndi.gaussian_filter1d(kk, (C.get('head_soft', 0.005) if g == 'head' else 0.014) / S)
            kk = np.minimum(kk, ndi.gaussian_filter1d(hd_ / np.maximum(mrow, 1.0), 2.0) * 1.03)        # (and nowhere beyond the outline)
            Zf[g], Zb[g] = md_[:, None] + kk[:, None] * Z[g], md_[:, None] - kk[:, None] * Z[g]; mids[g] = md_
            if g == 'head' and 'eye' in C:
                # the eyes lie back under the brow, as far as the side view draws its eye behind the face's outline (a relief
                # alone is round there, and the two drawings' eyes then sit on different parts of the head)
                (xa, ya), (xb, yb) = C['eye']['front']; er = int(round((ya + yb) / 2 - y0)); half = abs(xb - xa) / 2
                zt = (C['eye']['side'][0] - C['turn']['side'][0] - side.xr) * side.S / S
                rel = float(np.mean([Zf[g][er, int(round(x - x0))] for x in (xa, xb)])) - md_[er]
                r0 = float(np.clip(1 - (zt - md_[er]) / max(rel, 1.0), 0, 0.6))
                sock = r0 * sstep(0.2, 0.85, np.abs(xx - ((xa + xb) / 2 - x0)) / half) * np.exp(-((yy - er) / (0.013 / S)) ** 2)
                Zf[g] = md_[:, None] + (Zf[g] - md_[:, None]) * (1 - sock)
                print(f'  eyes: {rel * S * 100:.1f} cm forward of the head\'s middle by the relief, {(zt - md_[er]) * S * 100:.1f} cm in the side view (set back by {r0:.2f})')
            if g in ('head', 'torso'):
                # a neck is a column, however wide the shoulders it rises from: beside it the body falls back
                fx, fy, frx, fry = C['face']; jr, cr = fy - y0 + 0.5 * fry, fy - y0 + fry; rn = int(min(H - 1, cr + 0.025 / S))
                u_ = np.abs(xx - (fx - x0)) / (1.25 * frx)                  # (beside the column the shoulders' tops lie behind its middle)
                col_n = np.sqrt(np.clip(1 - u_ ** 2, 0, 1)) - 0.4 * np.clip((u_ - 0.85) / 0.4, 0, 1)
                if g == 'head':
                    # beside the chin and under the jaw's corners is neck: as far forward as the neck is just below the chin
                    t_ = (yy - jr) / (cr - jr); half_ = frx * np.where(t_ < 1, 1 - 0.65 * np.clip(t_, 0, 1), 0.35 * np.clip(1 - (t_ - 1) * 4, 0, 1))
                    w_ = np.clip((half_ - np.abs(xx - (fx - x0))) / (0.006 / S) + 1, 0, 1)
                    Zf[g] = np.where(yy > jr, w_ * Zf[g] + (1 - w_) * np.minimum(Zf[g], midpx[rn] + halfd[rn] * col_n), Zf[g])
                else:
                    ease = np.clip((yy - cr) / (0.09 / S), 0, 1)             # (down to the collar bones)
                    Zf[g] = np.minimum(Zf[g], md_[:, None] + hd_[:, None] * (col_n + (1 - col_n) * ease))
        midof = lambda g: np.full((H, W), a0) if isarm(g) else np.repeat(mids[g][:, None], W, 1)
    else:
        nx, ny, nrx, nry, nh = C['nose']
        nose = (nh / S) * np.exp(-((xx - (nx - x0)) / nrx) ** 2 - ((yy - (ny - y0)) / nry) ** 2)
        for g in names:
            z0 = C['z0'][g.rstrip('LR')] / S
            Zf[g] = z0 + Z[g] + (nose if g == 'head' else 0); Zb[g] = z0 - Z[g] * (0.7 if g.startswith('foot') else 1.0)
        midpx = None; midof = lambda g: np.full((H, W), C['z0'][g.rstrip('LR')] / S)
    # one part shows at each pixel from the front, one from behind; the others are tucked inside it
    over_hem = (yy <= C['hem'] - y0) & (G['legL'] | G['legR'])
    bias = np.zeros((len(names), H, W)); bias[names.index('torso')] += 1e3 * over_hem
    bias[names.index('armL')] += 50; bias[names.index('armR')] += 50
    zf = np.stack([np.where(G[g], Zf[g], -1e9) for g in names]); zb = np.stack([np.where(G[g], Zb[g], 1e9) for g in names])
    own = np.argmax(zf + bias, 0); own[~fg] = -1; ownB = np.argmin(zb - bias, 0); ownB[~fg] = -1
    zown = np.take_along_axis(zf, np.maximum(own, 0)[None], 0)[0]; zownB = np.take_along_axis(zb, np.maximum(ownB, 0)[None], 0)[0]
    for i, g in enumerate(names):
        md = midof(g); room = 0.6 if g.startswith('leg') else 1.0     # a thigh sits well inside its trunk leg, which moves a little differently
        hid = G[g] & (own != i); Zf[g] = np.where(hid, np.minimum(Zf[g], md + (zown - md) * room - 5.0), Zf[g])
        hid = G[g] & (ownB != i); Zb[g] = np.where(hid, np.maximum(Zb[g], md - (md - zownB) * room + 5.0), Zb[g])
        thin = Zf[g] < Zb[g] + 0.6; c_ = (Zf[g] + Zb[g]) / 2
        Zf[g] = np.where(thin, c_ + 0.3, Zf[g]); Zb[g] = np.where(thin, c_ - 0.3, Zb[g])

    # ── paint: front as is; back from the front (kit as is, skin smoothed, the head given its hair) ──
    front = img.copy()
    hair = C['hair'](img, yy + y0) & base['head']
    region = np.zeros((H, W), np.uint8)
    region[base['torso'] & (yy > C['waist'] - y0)] = REGION['trunks']
    sat = img.max(-1).astype(int) - img.min(-1)
    for s in 'LR':
        a = np.array(J['hand' + s], float); b = np.array(J['tip' + s], float); u = (b - a) / np.linalg.norm(b - a)
        region[base['arm' + s] & (((xx - a[0]) * u[0] + (yy - a[1]) * u[1]) > C['wrist_t'] * np.linalg.norm(b - a))] = REGION['glove']
        region[base['foot' + s]] = REGION['shoe']
        low = base['leg' + s] & (yy > J['shin' + s][1] + 0.5 * (J['foot' + s][1] - J['shin' + s][1]))
        sock = cv2.morphologyEx((low & (sat < 70) & (img.min(-1) > 140)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)) > 0
        ys_ = np.nonzero(sock.any(1))[0]
        if len(ys_): region[low & (yy >= ys_.min())] = REGION['sock']      # everything below the sock's top edge
    region[hair] = REGION['hair']
    kit = (region > 0) & ~hair
    skinm = fg & ~kit & ~hair
    back = img.copy()
    blur = masked_blur(img, skinm, 0.02 / (C['height'] / (sole - top)))
    back[skinm] = blur[skinm]
    # the back of the head: hair down to the nape, each pixel from the nearest painted hair
    hd = base['head'] & (yy < C['nape'] - y0)
    if hair.any() and hd.any():
        _, ind = ndi.distance_transform_edt(~hair, return_indices=True)
        fill = cv2.GaussianBlur(img[ind[0], ind[1]], (0, 0), 1.5)
        a_ = sstep(C['nape'] - y0, C['nape'] - y0 - 14, yy + 0.0 * xx)[..., None]
        back = np.where(hd[..., None], (fill * a_ + back * (1 - a_)).astype(np.uint8), back)
    # a spine and shoulder blades, so the bare back is not a blank
    sk_t = skinm & base['torso']
    if sk_t.any():
        half = abs(J['upperL'][0] - J['upperR'][0]) / 2; shy = (J['upperL'][1] + J['upperR'][1]) / 2; wy = C['waist'] - y0
        dx = (xx - J['chest'][0]) / half; ty = (yy - shy) / max(1.0, wy - shy)
        groove = np.exp(-(dx / 0.045) ** 2) * sstep(-0.05, 0.15, ty) * 0.22
        blade = np.exp(-((np.abs(dx) - 0.42) / 0.16) ** 2 - ((ty - 0.3) / 0.16) ** 2) * 0.10
        lat = np.exp(-((np.abs(dx) - 0.55) / 0.10) ** 2) * sstep(0.35, 0.6, ty) * sstep(1.0, 0.8, ty) * 0.08
        shade = (1 - groove - lat + blade)[..., None]
        back = np.where(sk_t[..., None], np.clip(back * shade, 0, 255).astype(np.uint8), back)

    if sheetT is not None:
        Tb = C['turn']; sheetB = sheetT
        if 'back2' in Tb:                                                    # (a back view on another sheet, its arms clear of the body)
            sheetB = cv2.imread(os.path.join(HERE, 'art', Tb['back2']['src'])); Tb = dict(back=Tb['back2']['box'], sole=Tb['back2']['sole'], backJ=Tb['back2'].get('J', {}), torso_spans=False, back_carve=Tb['back2'].get('carve', ()))
        real, okb = turn.back_paint(sheetB, Tb, dict(img=img, fg=fg, base=base, names=names, J=J, top=top, sole=sole, cuts=cuts), split,
                                    debug=f'{debug}/{name}_backfig.png' if debug else None)
        back = np.where(okb[..., None], real, back)
    # each kind of surface blurred within itself: the colour of what the sheet never showed (the sides)
    sig = 0.03 / S
    def smooth(im):
        out_ = im.copy()
        pale = (sat < 60) & (img.min(-1) > 150)
        for rid in range(6):
            wide = rid in (REGION['shoe'], REGION['glove'])          # a shoe's or glove's side: one calm colour
            for sub in ((pale, ~pale) if rid == REGION['glove'] else (np.ones_like(fg),)):   # (cuffs apart from leather)
                mk = fg & (region == rid) & sub
                if mk.any(): out_[mk] = masked_blur(im, mk, sig * (2 if wide else 1))[mk]
        return out_
    frontS = smooth(front); backS = smooth(back)

    # ── skeleton: rest pose (limbs straight down) and the sheet's pose as bind rotations ──
    Jw = {k: world(np.array(float(v[0])), np.array(float(v[1])), np.array(0.0)) for k, v in J.items()}
    zb = C['zbone']
    if side is not None:
        mz = lambda *ks: float(np.mean([midpx[int(np.clip(J[k][1], 0, H - 1))] for k in ks])) * S
        zb = dict(hips=mz('hips'), abd=mz('abd'), chest=mz('chest'), neck=mz('neck'), head=mz('head'), clav=a0 * S, arm=a0 * S, leg=mz('shinL', 'shinR'))
    def sym(a, b):
        pa, pb = Jw[a], Jw[b]; return np.array([(abs(pa[0]) + abs(pb[0])) / 2, (pa[1] + pb[1]) / 2])
    ln = lambda a, b: float(np.linalg.norm((Jw[a] - Jw[b])[:2]))
    Lu = (ln('upperL', 'foreL') + ln('upperR', 'foreR')) / 2; Lf = (ln('foreL', 'handL') + ln('foreR', 'handR')) / 2
    Lt = (ln('thighL', 'shinL') + ln('thighR', 'shinR')) / 2; Ls = (ln('shinL', 'footL') + ln('shinR', 'footR')) / 2
    sh = sym('upperL', 'upperR'); hp = sym('thighL', 'thighR')
    ankle = float((Jw['footL'][1] + Jw['footR'][1]) / 2)
    hip_y = Lt + Ls + ankle                       # legs straight: the rest pose stands a touch taller than the sheet
    lift = hip_y - hp[1]
    ref = {'root': [0, 0, 0]}
    for b in ('hips', 'abd', 'chest', 'neck', 'head'): ref[b] = [0.0, float(Jw[b][1] + lift), zb[b]]
    ref['thighL'] = [float(hp[0]), hip_y, zb['leg']]; ref['shinL'] = [float(hp[0]), hip_y - Lt, zb['leg']]; ref['footL'] = [float(hp[0]), ankle, zb['leg']]
    ref['clavL'] = [float(sh[0]) * 0.14, float(sh[1] + lift) + 0.025, zb['clav']]
    ref['upperL'] = [float(sh[0]), float(sh[1] + lift), zb['arm']]; ref['foreL'] = [float(sh[0]), float(sh[1] + lift) - Lu, zb['arm']]; ref['handL'] = [float(sh[0]), float(sh[1] + lift) - Lu - Lf, zb['arm']]
    for b in ('thigh', 'shin', 'foot', 'clav', 'upper', 'fore', 'hand'): ref[b + 'R'] = [-ref[b + 'L'][0], ref[b + 'L'][1], ref[b + 'L'][2]]
    ang = lambda a, b: float(math.atan2(Jw[b][0] - Jw[a][0], -(Jw[b][1] - Jw[a][1])))   # rotation about z taking -Y onto a->b
    bind = {}
    for s in 'LR':
        au, af = ang('upper' + s, 'fore' + s), ang('fore' + s, 'hand' + s); at, ash = ang('thigh' + s, 'shin' + s), ang('shin' + s, 'foot' + s)
        bind['upper' + s] = au; bind['fore' + s] = af - au; bind['thigh' + s] = at; bind['shin' + s] = ash - at; bind['foot' + s] = -ash
    # bind-pose joints (where the bones are when the splats are attached): forward kinematics in the plane
    Jb = {b: np.array(ref[b], float) for b in ref}
    for b in ('hips', 'abd', 'chest', 'neck', 'head', 'clavL', 'clavR', 'upperL', 'upperR', 'thighL', 'thighR'): Jb[b] = Jb[b] - np.array([0, lift, 0])
    for s in 'LR':
        rz = lambda t: np.array([math.sin(t), -math.cos(t), 0.0])
        Jb['fore' + s] = Jb['upper' + s] + rz(bind['upper' + s]) * Lu; Jb['hand' + s] = Jb['fore' + s] + rz(bind['upper' + s] + bind['fore' + s]) * Lf
        Jb['shin' + s] = Jb['thigh' + s] + rz(bind['thigh' + s]) * Lt; Jb['foot' + s] = Jb['shin' + s] + rz(bind['thigh' + s] + bind['shin' + s]) * Ls

    # ── skin weights per pixel (2D rules along the chains), per group ──
    def wmap(g):
        w = np.zeros((len(BONES), H, W), np.float32)
        def along(a, b):   # signed pixels past joint a along a->b
            a = np.array(J[a], float); b = np.array(J[b], float); u = (b - a) / np.linalg.norm(b - a)
            return (xx - a[0]) * u[0] + (yy - a[1]) * u[1]
        base_g = g.rstrip('LR'); s = g[-1] if g[-1] in 'LR' and base_g != g else ''
        if base_g == 'arm':
            r_sh = C['rcap']['upper'] * 0.55; r_el = C['rcap']['fore'] * 0.5; r_wr = C['rcap']['fore'] * 0.35
            a_u = sstep(-r_sh, r_sh * 0.6, along('upper' + s, 'fore' + s))
            a_f = sstep(-r_el, r_el, along('fore' + s, 'hand' + s)); a_h = sstep(-r_wr, r_wr, along('hand' + s, 'tip' + s))
            w[BI['clav' + s]] = (1 - a_u) * 0.6; w[BI['chest']] = (1 - a_u) * 0.4
            w[BI['upper' + s]] = a_u * (1 - a_f); w[BI['fore' + s]] = a_u * a_f * (1 - a_h); w[BI['hand' + s]] = a_u * a_f * a_h
        elif base_g == 'leg':
            r_h = C['rcap']['thigh'] * 0.7; r_k = C['rcap']['thigh'] * 0.5; r_a = C['rcap']['shin'] * 0.3
            a_t = sstep(-r_h, r_h * 0.5, along('thigh' + s, 'shin' + s)); a_s = sstep(-r_k, r_k, along('shin' + s, 'foot' + s))
            a_f = sstep(-r_a, r_a * 2.5, yy - J['foot' + s][1] + 0.0 * xx)
            w[BI['hips']] = 1 - a_t; w[BI['thigh' + s]] = a_t * (1 - a_s); w[BI['shin' + s]] = a_t * a_s * (1 - a_f); w[BI['foot' + s]] = a_t * a_s * a_f
        elif base_g == 'foot':
            a_f = sstep(-OV * 1.5, OV * 0.2, yy - (C['collar'] - y0) + 0.0 * xx)
            w[BI['foot' + s]] = a_f; w[BI['shin' + s]] = 1 - a_f
        elif base_g == 'head':
            a_h = sstep(J['head'][1] + 10, J['head'][1] - 12, yy + 0.0 * xx)
            a_n = sstep(J['neck'][1] + 14, J['neck'][1] - 14, yy + 0.0 * xx)
            w[BI['head']] = a_h; w[BI['neck']] = (1 - a_h) * a_n; w[BI['chest']] = (1 - a_h) * (1 - a_n)
        else:  # torso and trunks
            bw = 0.22 * (J['abd'][1] - J['chest'][1])
            a_abd = sstep(J['hips'][1] + bw * 0.2, J['hips'][1] - bw * 2.2, yy + 0.0 * xx)          # 0 at pelvis -> 1 above
            a_ch = sstep(J['abd'][1] + bw * 0.6, J['chest'][1] + bw * 0.6, yy + 0.0 * xx)
            a_nk = sstep(J['neck'][1] + 26, J['neck'][1] - 6, yy + 0.0 * xx) * sstep(0.45, 0.2, np.abs(xx - cx) / max(1.0, abs(J['upperL'][0] - cx)))
            hipsw = 1 - a_abd; abdw = a_abd * (1 - a_ch); chw = a_abd * a_ch
            # shoulder girdle: the outer upper chest follows the clavicles
            shy = (J['upperL'][1] + J['upperR'][1]) / 2; half = abs(J['upperL'][0] - J['upperR'][0]) / 2
            lat = sstep(0.42, 0.95, np.abs(xx - cx) / half) * sstep(shy + half * 0.75, shy + half * 0.1, yy + 0.0 * xx) * 0.75
            clL = chw * lat * (xx > cx); clR = chw * lat * (xx <= cx)
            w[BI['neck']] = chw * a_nk * 0.6
            w[BI['chest']] = chw * (1 - lat) * (1 - a_nk * 0.6) if False else chw - clL - clR - chw * a_nk * 0.6 * (1 - lat)
            w[BI['neck']] = chw * a_nk * 0.6 * (1 - lat)
            w[BI['clavL']] = clL; w[BI['clavR']] = clR; w[BI['abd']] = abdw
            # trunks: below the hip joints each side goes with its thigh
            hy = (J['thighL'][1] + J['thighR'][1]) / 2
            a_leg = sstep(hy - 0.03 / S, hy + 0.9 * (C['hem'] - y0 - hy), yy + 0.0 * xx) * 0.85     # (over the whole trunk leg: a short blend tears the cloth open when the thigh lifts)
            sL = sstep(-22, 22, xx - cx + 0.0 * yy)
            w[BI['thighL']] = hipsw * a_leg * sL; w[BI['thighR']] = hipsw * a_leg * (1 - sL); w[BI['hips']] = hipsw * (1 - a_leg)
        w = np.maximum(w, 0); w /= np.maximum(w.sum(0, keepdims=True), 1e-6)
        return w

    # ── sample the shells ──
    gs = max(1, int(round(q)))                 # grid step in source pixels
    area = lambda im: cv2.resize(im, (W // gs, H // gs), interpolation=cv2.INTER_AREA)
    fcol = cv2.resize(front, (W // gs, H // gs), interpolation=cv2.INTER_AREA)
    bcol = cv2.resize(back, (W // gs, H // gs), interpolation=cv2.INTER_AREA)
    gy, gx = np.mgrid[0:H // gs, 0:W // gs]; py = gy * gs + (gs - 1) / 2; px = gx * gs + (gs - 1) / 2
    ipy = np.clip(np.round(py).astype(int), 0, H - 1); ipx = np.clip(np.round(px).astype(int), 0, W - 1)
    qw = gs * S
    out = dict(pos=[], nrm=[], col=[], reg=[], bw=[], aux=[])
    stats = {}
    for gi, g in enumerate(names):
        base_g = g.rstrip('LR') if g not in ('head', 'torso') else g
        m = G[g][ipy, ipx]
        if not m.any(): continue
        # a thigh runs on up inside the trunks so that the cut does not show, but only a hand's breadth is ever needed:
        # the rest, turning with the thigh alone, comes out through the cloth when the knee lifts
        emit = m & (py > C['hem'] - y0 - 0.06 / S) if base_g == 'leg' else m
        z = Z[g]; zs = cv2.GaussianBlur(z, (0, 0), 1.0)
        zx = np.gradient(zs, axis=1)[ipy, ipx]; zy = np.gradient(zs, axis=0)[ipy, ipx]
        zg = z[ipy, ipx]; own_here = (own[ipy, ipx] == gi); own_back = (ownB[ipy, ipx] == gi)
        wm_ = wmap(g)[:, ipy, ipx]                                      # (bones, gh, gw)
        # colours where this group is hidden behind another: its nearest visible colour
        vis = base[g] & (own == gi)
        if base_g == 'leg': vis &= yy > C['hem'] - y0 + 0.035 / S   # (not the trunks' ragged edge)
        deep = cv2.erode(vis.astype(np.uint8), np.ones((2 * int(0.006 / S) + 3,) * 2, np.uint8)) > 0   # (clear of the edge's line work)
        if deep.any():
            _, ind = ndi.distance_transform_edt(~deep, return_indices=True)
            iy, ix = np.where(vis, yy, ind[0])[ipy, ipx], np.where(vis, xx, ind[1])[ipy, ipx]
        elif vis.any():
            _, ind = ndi.distance_transform_edt(~vis, return_indices=True)
            iy, ix = ind[0][ipy, ipx], ind[1][ipy, ipx]
        else: iy, ix = ipy, ipx
        fown = front[iy, ix]; bown = back[iy, ix]; rown = region[iy, ix]
        fsm = frontS[iy, ix]; bsm = backS[iy, ix]
        if g == 'torso':
            # trunks behind a hanging glove: their ground colour (the nearest paint that shows is as likely a stripe's end
            # or the cuff's edge, and would be drawn out over the whole hidden flank)
            tr = py > C['waist'] - y0                                     # (below the waistband's top the torso group is trunks)
            for own_, src_, near_, calm_ in ((own_here, front, fown, fsm), (own_back, back, bown, bsm)):
                seen = src_[ipy, ipx][tr & own_ & m].astype(np.float32); hid = tr & ~own_ & m
                if len(seen) > 60 and hid.any():
                    _, lab_, cen = cv2.kmeans(seen, 3, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 4, cv2.KMEANS_PP_CENTERS)
                    ground = cen[int(np.argmax(np.bincount(lab_.ravel(), minlength=3)))].astype(np.uint8)
                    near_[hid] = ground; calm_[hid] = ground
        fc = np.where(own_here[..., None], fcol, fown); bc = np.where(own_back[..., None], bcol, bown)
        rg = np.where(own_here, region[ipy, ipx], rown)
        isfoot = base_g == 'foot'
        Pfront = world(px, py, Zf[g][ipy, ipx], foot=isfoot); Pback = world(px, py, Zb[g][ipy, ipx])
        flat = lambda n_: np.tile([0.0, 0.0, 1.0, gi], (n_, 1))          # (not painted from the sheet; may take the side view's paint)
        for layer, sgn, colr, cols in (('front', 1.0, fc, fsm), ('back', -1.0, bc, bsm)):
            P = Pfront if sgn > 0 else Pback                             # (gh, gw, 3)
            # normals from the sampled surface itself (covers the shoe's fold and the nose)
            du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0)
            N = np.cross(du, dv) * (-sgn if True else 1)
            N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
            flip = (N[..., 2] * sgn) < 0; N[flip] *= -1
            # where this group is what the sheet shows, the splat is painted from the sheet itself
            # (blurrier the more it turns away from the sheet's view); elsewhere, a flat colour
            mode = np.where(own_here, 1, 0) if sgn > 0 else np.where(own_back, 2, 0)
            lod = np.clip(0.7 * np.log2(1.0 / np.maximum(np.abs(N[..., 2]), 0.03)), 0, 4)
            sel = emit
            out['pos'].append(P[sel]); out['nrm'].append(N[sel]); out['col'].append(cols[sel]); out['reg'].append(rg[sel])
            out['bw'].append(wm_[:, sel].T); out['aux'].append(np.stack([mode[sel], lod[sel], (np.abs(N[..., 2]) < 0.5)[sel], np.full(int(sel.sum()), gi)], -1))
            # walls: where neighbouring samples are far apart in depth, fill the gap
            for dy, dx in ((0, 1), (1, 0)):
                a = (slice(0, m.shape[0] - dy), slice(0, m.shape[1] - dx)); b = (slice(dy, None), slice(dx, None))
                both = emit[a] & emit[b]
                Pa, Pb = P[a][both], P[b][both]; dist = np.linalg.norm(Pb - Pa, axis=-1)
                nfill = np.clip(np.round(dist / (qw * 1.15)).astype(int) - 1, 0, 40)
                for kf in range(1, int(nfill.max()) + 1 if len(nfill) else 0):
                    need = nfill >= kf
                    if not need.any(): break
                    t = (kf / (nfill[need] + 1.0))[:, None]
                    near_a = (t < 0.5)[:, 0]
                    Na, Nb = N[a][both][need], N[b][both][need]
                    nn = Na * (1 - t) + Nb * t; nn /= np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-6)
                    out['pos'].append(Pa[need] * (1 - t) + Pb[need] * t); out['nrm'].append(nn)
                    ca, cb = cols[a][both][need], cols[b][both][need]; out['col'].append(np.where(near_a[:, None], ca, cb))
                    ra, rb = rg[a][both][need], rg[b][both][need]; out['reg'].append(np.where(near_a, ra, rb))
                    wa, wb = wm_[:, a[0], a[1]][:, both][:, need].T, wm_[:, b[0], b[1]][:, both][:, need].T
                    out['bw'].append(wa * (1 - t) + wb * t)
                    # (between two painted samples a wall is painted too: seen as the sheet saw it, it is the sheet)
                    ma, mb = mode[a][both][need], mode[b][both][need]; fl_ = flat(int(need.sum())); fl_[:, 0] = np.where(ma == mb, ma, 0); fl_[:, 1] = 4.0
                    out['aux'].append(fl_)
        # rim: join the two shells where the mask ends
        er = cv2.erode(m.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        rim = m & ~er & emit
        if g in joins: rim &= ~(cv2.dilate(joins[g].astype(np.uint8), np.ones((2 * gs + 3, 2 * gs + 3), np.uint8)) > 0)[ipy, ipx]   # open ends stay open
        if rim.any():
            Pf = Pfront[rim]; Pb_ = Pback[rim]
            dist = np.linalg.norm(Pf - Pb_, axis=-1); nfill = np.clip(np.round(dist / (qw * 1.15)).astype(int) - 1, 0, 40)
            nr = np.stack([-zx[rim], zy[rim], np.zeros(int(rim.sum()))], -1); nr /= np.maximum(np.linalg.norm(nr, axis=-1, keepdims=True), 1e-6)
            for kf in range(1, int(nfill.max()) + 1 if len(nfill) else 0):
                need = nfill >= kf
                if not need.any(): break
                t = (kf / (nfill[need] + 1.0))[:, None]
                out['pos'].append(Pf[need] * (1 - t) + Pb_[need] * t); out['nrm'].append(nr[need])
                out['col'].append(np.where(t < 0.5, fsm[rim][need], bsm[rim][need])); out['reg'].append(rg[rim][need])
                out['bw'].append(wm_[:, rim][:, need].T)
                fl_ = flat(int(need.sum())); fl_[:, 1] = 4.0
                fl_[:, 0] = np.where(t[:, 0] < 0.5, np.where(own_here[rim][need], 1, 0), np.where(own_back[rim][need], 2, 0)); out['aux'].append(fl_)
        stats[g] = int(m.sum())
    pos = np.concatenate(out['pos']).astype(np.float32); nrm = np.concatenate(out['nrm']).astype(np.float32)
    col = np.concatenate(out['col']).astype(np.uint8)[:, ::-1]; reg = np.concatenate(out['reg']).astype(np.uint8)
    bw = np.concatenate(out['bw']).astype(np.float32); n = len(pos)
    aux = np.concatenate(out['aux'])
    # seen from the flank a splat shows the side view (both flanks: the same drawing, mirrored): where on it, in 1/32 pixels
    fuv = np.full((n, 2), 65535, np.uint16)
    if side is not None:
        gidx = aux[:, 3].astype(int); arm_ = np.array([isarm(g) for g in names])[gidx]
        put = lambda idx, x_, y_, ok: fuv.__setitem__(idx[ok], np.clip(np.round(np.stack([x_, y_], 1)[ok] * 32), 0, 65534).astype(np.uint16))
        idx = np.nonzero(~arm_)[0]; yv = pos[idx, 1].astype(float)
        tr = gidx[idx] == names.index('torso'); yv[tr] = np.maximum(yv[tr], float(world_y(np.array(C['hem'] - y0 - 0.02 / S))) * S)   # (the trunks' edge is trunks)
        put(idx, *side.where(pos[idx, 2].astype(float), yv))
        for sd in 'LR':
            idx = np.nonzero(gidx == names.index('arm' + sd))[0]
            pts = [Jw[k + sd][:2] for k in ('upper', 'fore', 'hand', 'tip')]; p_ = pos[idx, :2].astype(float)
            best = np.full(len(idx), 1e9); seg = np.zeros(len(idx), int); tt = np.zeros(len(idx))
            for i_, (a_, b_) in enumerate(zip(pts[:-1], pts[1:])):
                L_ = np.linalg.norm(b_ - a_); u_ = (b_ - a_) / L_; t_ = (p_ - a_) @ u_ / L_
                t_ = np.clip(t_, -0.45 if i_ == 0 else 0, 1.4 if i_ == 2 else 1); d_ = np.linalg.norm(p_ - (a_ + (t_ * L_)[:, None] * u_), axis=1)
                m_ = d_ < best; best[m_] = d_[m_]; seg[m_] = i_; tt[m_] = t_[m_]
            put(idx, *side.arm_where(seg, tt, pos[idx, 2].astype(float) - a0 * S))
    reg = (reg | (aux[:, 0].astype(np.uint8) << 3)).astype(np.uint8); lod = np.clip(np.round(aux[:, 1] * 32), 0, 255).astype(np.uint8)
    # top-4 bones
    order = np.argsort(-bw, axis=1)[:, :4]; w4 = np.take_along_axis(bw, order, 1); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-6)
    # surfel axes: a disc of radius R in the tangent plane
    R = 1.9 * qw                                  # wide enough that a bent joint does not open gaps between rows
    upv = np.where(np.abs(nrm[:, 1:2]) > 0.95, np.array([[1.0, 0, 0]]), np.array([[0, 1.0, 0]]))
    a1 = np.cross(upv, nrm); a1 /= np.linalg.norm(a1, axis=1, keepdims=True); a2 = np.cross(nrm, a1)
    a1 *= R; a2 *= R
    # ── pack ──
    lo = pos.min(0); hi = pos.max(0)
    pq = np.round((pos - lo) / (hi - lo) * 65535).astype(np.uint16)
    aq = np.clip(np.round(np.concatenate([a1, a2], 1) / R * 127), -127, 127).astype(np.int8)
    wq = np.round(w4 * 255).astype(np.uint8)
    key = np.lexsort((pq[:, 0], pq[:, 1] >> 6))                         # scanline-ish order: compresses better
    blob = b''.join(x[key].tobytes() for x in (pq, aq, col, reg, lod, fuv, order.astype(np.uint8), wq))
    _, ind = ndi.distance_transform_edt(~fg, return_indices=True)
    pad = lambda im: im[ind[0], ind[1]]
    atlas = np.hstack([pad(front), pad(back)])
    masks = np.stack([fg, region == REGION['glove'], region == REGION['trunks']], -1).astype(np.uint8) * 255   # BGR
    masks = cv2.resize(masks, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    ok, webp = cv2.imencode('.webp', atlas, [cv2.IMWRITE_WEBP_QUALITY, 93]); assert ok
    ok, png = cv2.imencode('.png', masks, [cv2.IMWRITE_PNG_COMPRESSION, 9]); assert ok
    ok, flank = cv2.imencode('.webp', side.sheet if side is not None else np.zeros((2, 2, 3), np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 93]); assert ok
    hc = (np.array(J['head'], float) + np.array([0, -(J['head'][1] - top) * 0.5]))
    head_c = world(np.array(hc[0]), np.array(hc[1]), np.array(float(midof('head')[int(hc[1]), int(hc[0])])))
    glove_c = [float(np.linalg.norm(world(np.array(float((J['hand' + s][0] + J['tip' + s][0]) / 2)), np.array(float((J['hand' + s][1] + J['tip' + s][1]) / 2)), np.array(0.0)) - Jw['hand' + s])) for s in 'LR']
    sk = front[skinm & (base['torso'] | base['armL'] | base['armR'])][:, ::-1].astype(float) / 255
    sk = np.where(sk <= 0.04045, sk / 12.92, ((sk + 0.055) / 1.055) ** 2.4)
    tips = [float(np.linalg.norm((Jw['tip' + s] - Jw['hand' + s])[:2])) for s in 'LR']
    meta = dict(name=name, n=n, map=dict(S=S, cx=float(cx), sole=float(sole), cu=float(sole - collar), squash=squash, W=W, H=H),
                 lo=lo.tolist(), hi=hi.tolist(), R=R, height=C['height'], bones=BONES, ref=ref, bind=bind, lift=lift,
                dims=dict(upper=Lu, fore=Lf, thigh=Lt, shin=Ls, ankle=ankle, hipY=ref['hips'][1]),
                headC=[float(head_c[1] - (ref['head'][1] - lift)), float(head_c[2] - ref['head'][2])], headR=float((J['head'][1] - top) * 0.5 * S),
                glove=float(sum(tips) / 2), shoulder=float(sh[0]), pitch=qw, skin=np.median(sk, 0).round(4).tolist(),
                flank=dict(W=int(side.sheet.shape[1]), H=int(side.sheet.shape[0]), S=float(side.S)) if side is not None else None)
    print(f'{name}: {n} splats, {qw * 1000:.1f} mm pitch, {len(blob) / 1e6:.2f} MB raw', stats, 'dims', {k: round(v, 3) for k, v in meta['dims'].items()})
    if debug:
        os.makedirs(debug, exist_ok=True)
        vis = img.copy()
        pal = [(60, 60, 255), (60, 200, 60), (255, 120, 60), (0, 200, 255), (255, 60, 200), (200, 200, 0), (120, 60, 255), (60, 160, 160)]
        lay = np.zeros_like(img)
        for i, g in enumerate(names): lay[base[g]] = pal[i % len(pal)]
        vis = (vis * 0.45 + lay * 0.55).astype(np.uint8)
        chain = [('hips', 'abd'), ('abd', 'chest'), ('chest', 'neck'), ('neck', 'head')] + [(a + s, b + s) for s in 'LR' for a, b in (('upper', 'fore'), ('fore', 'hand'), ('hand', 'tip'), ('thigh', 'shin'), ('shin', 'foot'))]
        for a, b in chain: cv2.line(vis, tuple(map(int, J[a])), tuple(map(int, J[b])), (255, 255, 255), 2)
        for k_, v in J.items(): cv2.circle(vis, tuple(map(int, v)), 5, (0, 255, 0), -1)
        cv2.imwrite(f'{debug}/{name}_groups.png', vis)
        zall = zown - zown[fg].min(); zall[~fg] = 0
        cv2.imwrite(f'{debug}/{name}_depth.png', np.clip(zall / zall.max() * 255, 0, 255).astype(np.uint8))
        cv2.imwrite(f'{debug}/{name}_back.png', np.where(fg[..., None], back, 255).astype(np.uint8))
        np.savez(f'{debug}/{name}_cloud.npz', pos=pos, nrm=nrm, col=col, S=S, R=R, part=aux[:, 3], mode=aux[:, 0])
        cv2.imwrite(f'{debug}/{name}_front_src.png', np.where(fg[..., None], img, 0).astype(np.uint8))
        json.dump(dict(S=S, cx=float(cx), sole=float(sole), collar=float(collar), top=float(top), W=W, H=H, squash=squash), open(f'{debug}/{name}_map.json', 'w'))
    return meta, blob, webp.tobytes(), png.tobytes(), flank.tobytes()


def paper_bgr(paper_lab):
    return cv2.cvtColor(np.uint8([[paper_lab]]), cv2.COLOR_LAB2BGR)[0, 0].astype(int)


def masked_blur(img, mask, sigma):
    m = mask.astype(np.float32)
    num = cv2.GaussianBlur(img.astype(np.float32) * m[..., None], (0, 0), sigma); den = cv2.GaussianBlur(m, (0, 0), sigma)
    return np.clip(num / np.maximum(den[..., None], 1e-4), 0, 255).astype(np.uint8)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    opt = lambda k, d=None: (sys.argv[sys.argv.index('--' + k) + 1] if '--' + k in sys.argv else d)
    which = args[0] if args else 'all'
    names = list(CHARS) if which == 'all' else [which]
    res = {}
    for nm in names:
        res[nm] = build(nm, debug=opt('debug'), pitch=float(opt('pitch')) if opt('pitch') else None)
    if '--no-write' not in sys.argv:
        path = os.path.join(HERE, '..', 'src', 'splatData.ts')
        old = {}
        with open(path, 'w') as f:
            f.write('// Generated by tools/build.py — do not edit.\n')
            f.write('// data: gzip of the splat records; atlas: the painting, front | back (WebP); masks: figure / gloves / trunks (PNG); flank: the side view (WebP)\n')
            f.write('export const SPLAT_DATA: Record<string, { meta: string; data: string; atlas: string; masks: string; flank: string }> = {\n')
            for nm, (meta, blob, webp, png, flank) in res.items():
                b64 = lambda x: base64.b64encode(x).decode()
                print(f'  {nm}: splats {len(gzip.compress(blob, 9)) / 1e6:.2f} MB gz, atlas {len(webp) / 1e6:.2f} MB, masks {len(png) / 1e3:.0f} kB')
                f.write(f"  {nm}: {{ meta: {json.dumps(json.dumps(meta))}, data: '{b64(gzip.compress(blob, 9))}', atlas: '{b64(webp)}', masks: '{b64(png)}', flank: '{b64(flank)}' }},\n")
            f.write('};\n')
        print('wrote', os.path.normpath(path), os.path.getsize(path) / 1e6, 'MB')
