"""The paint without the light it was painted in: a fighter's own colours, for the light to shade at run time.

A model's texture carries its painter's light: the muscles' lines, the facets, the dark under the arms. Lit again in the
game that shade would be there twice, and where the body turns it would be on the wrong side. This file reads the
surface as parts of one own colour each and gives the paint again with the shade taken out of it. `dark` is the one
the light prototype uses (tools/mesh/light.py; chosen 2026-12-29); `flat` is kept as a view of the parts' own colours:

  dark   the broad shade taken out and the deep lines eased, the brush's grain kept; the face only half way, and
         without parts (its shade is drawn soft, and its lines are the face)
  flat   each part its own colour; on the head what is drawn darker than its part (the mouth's line, the nose) stays, faint

How the parts are found (on the mesh's vertices, each with its texture's colour):
  1. colours are sorted into classes by what does not change with shade (which way the colour leans, over its
     brightness: p, q) and, less, by brightness; a class's patches on the surface (never across head, hands, feet and
     the rest: a glove is not the forearm) are the first parts;
  2. a part goes into the neighbour it shares most of its edge with when the two lean the same way: so shade and shine
     go into the skin they lie on, and a red figure on dark trunks, edged by the trunks, stays;
     (the neighbours that lean its way count together: skin is painted in facets, each edged by several);
     shade is darker, leans more (or is very dark: DIM) and a little aside, and is let in so while it is small (a
     blush, the shadow under a muscle: a head of red hair over a face is not); a lit patch all within one large part
     of the body's skin is that part's light (LIGHT); a part more than DEEP times darker than that neighbour is its
     own thing (hair, dark trunks) unless it is small (a crease); what does not lean (white, grey, black) joins only when nearly as light;
  3. parts of nearly one colour are one material (the face's skin, the trunk's, the legs').
On the head the face and the hair are never joined: fair hair and lit skin are one colour, so each class of colours is
the face's or the hair's by where most of it lies (low on the front; the back and the top).
A part's own colour is its brighter middle (OWN: the 65th hundredth of its brightness), not its mean: the shade is
what is taken out. A point of the surface takes the part, among its triangle's corners', that its own colour fits; a
point that fits none (an iris between three corners of skin) keeps its colour.

    python3 -I tools/mesh/flat.py <name> <out> [cache]   -> <out>/flat_<name>.jpg (now, dark, flat, the parts) and the numbers
"""
import os, sys
import numpy as np, cv2
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)

LUM = np.array([0.2126, 0.7152, 0.0722])
EPS = 0.03            # the brightness under which a colour's leaning is not trusted (linear)
CLASSES = 28          # the classes the colours are sorted into
LEAN = 0.15           # a colour leans (is not white, grey or black) from this much
HUE = 18.0            # two parts lean the same way within this many degrees
SHARE = 0.4           # a part goes into the neighbour that has at least this much of its edge
DEEP = 3.0            # darker than its neighbour by more than this: its own thing, unless small
SHADOW = 150e-4       # ... smaller than this (m^2): a crease, the shadow under a muscle
LIGHT = 600e-4        # a lit patch up to this size (m^2), all within one part of its leaning, is that part's light
SMALL = 60e-4         # a patch under this (m^2) may be paler than what it lies in (a highlight)
LEANS = (1.35, 3.0, 2.2)   # ... and as much, within this ratio (shade, darker: this; a small patch: this)
SHADE = (30.0,)       # shade may lean this many degrees aside (it is redder than the skin it lies on)
DIM = 0.1             # under this brightness a colour's leaning reads weaker than it is: shade there need not lean more
ALIKE = 22.0          # white, grey and black join only within this much lightness (L*)
SPECK = 0.4e-4        # a patch under this (m^2) goes into what surrounds it
OWN = 65              # a part's own brightness: this hundredth of its surface
SAME = (10.0, 1.35, 10.0, 1.25)   # one material: leaning within these degrees, brightness within this ratio (not leaning: this much lightness), leaning as much within this ratio
BROAD = 16            # the broad shade: the brightness evened over this many rings of neighbours (about 1.5 cm)
TAGS = ['skin', 'trunks', 'gloves', 'shoes', 'hair', 'other']
TAG_BGR = np.array([(120, 170, 240), (200, 90, 40), (60, 60, 220), (70, 190, 90), (40, 200, 230), (150, 150, 150)], np.uint8)

def lin(bgr):
    c = np.asarray(bgr, float)[..., ::-1] / 255.0; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def bgr8(c):
    c = np.clip(c, 0, 1); c = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055); return np.round(c[..., ::-1] * 255).astype(np.uint8)
def feat(c):
    """Brightness, and which way the colour leans over it (p: red against green, q: blue against the two)."""
    Y = c @ LUM; return Y, (c[..., 0] - c[..., 1]) / (Y + EPS), (c[..., 2] - 0.5 * (c[..., 0] + c[..., 1])) / (Y + EPS)
def space(c):
    Y, p, q = feat(c); return np.stack([p, q, 0.45 * np.log2(Y + EPS)], -1)

def kmeans(X, w, k, rounds=40, seed=0):
    rng = np.random.default_rng(seed); C = [X[rng.choice(len(X), p=w / w.sum())]]
    for _ in range(k - 1):
        d = np.min(((X[:, None] - np.array(C)[None]) ** 2).sum(-1), 1) * w; C.append(X[rng.choice(len(X), p=d / d.sum())])
    C = np.array(C)
    for _ in range(rounds):
        lab = ((X[:, None] - C[None]) ** 2).sum(-1).argmin(1)
        for j in range(k):
            m = lab == j
            if m.any(): C[j] = (X[m] * w[m, None]).sum(0) / w[m].sum()
    return C, ((X[:, None] - C[None]) ** 2).sum(-1).argmin(1)

def wpct(x, w, q):
    o = np.argsort(x); c = np.cumsum(w[o]); return x[o][np.searchsorted(c, q / 100 * c[-1])]

def analyse(B):
    """The parts of a fighter's surface (B: splats.from_model's): per vertex its part, material and tag, the materials'
    own colours, and what a point's paint needs."""
    import model
    V, F, paint = B['V'], B['F'], B['colour']; nv = len(V)
    A3 = 0.5 * np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1)
    area = np.bincount(F.ravel(), np.repeat(A3 / 3, 3), nv) + 1e-12
    # each vertex's colour: of its corners (each a little inside its own triangle: a corner on a seam reads its own side),
    # the one nearest their middle
    t = np.repeat(np.arange(len(F)), 3); bc = np.tile(np.eye(3) * 0.7 + 0.1, (len(F), 1)); C = lin(paint(t, bc)); vid = F.ravel()
    o = np.argsort(vid, kind='stable'); vid_s, C_s = vid[o], C[o]; start = np.searchsorted(vid_s, np.arange(nv)); cnt = np.bincount(vid, minlength=nv)
    mean = np.stack([np.bincount(vid, C[:, k], nv) for k in range(3)], 1) / np.maximum(cnt, 1)[:, None]
    d = ((C_s - mean[vid_s]) ** 2).sum(1); best = np.full(nv, -1); bd = np.full(nv, np.inf)
    for i in np.argsort(-d, kind='stable'): bd[vid_s[i]] = d[i]; best[vid_s[i]] = i      # (the last written is the least)
    col = np.where(best[:, None] >= 0, C_s[np.maximum(best, 0)], 0.5)
    lab = np.asarray(B['M']['lab']); own_bone = np.array(model.ALL)[lab]
    zone = np.zeros(nv, int)
    for i, nm in enumerate(own_bone):
        s = nm[-1] if nm[-1] in 'LR' else nm.split('.')[0][-1]
        if nm == 'head': zone[i] = 1
        elif nm.startswith(('hand', 'fing', 'thumb')): zone[i] = 2 + (s == 'R')
        elif nm.startswith(('foot', 'toe')): zone[i] = 4 + (s == 'R')
    E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); L = np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1)
    X = space(col); cen, cls = kmeans(X, area, CLASSES)
    # the head: which classes are the face's and which the hair's, by where they lie (the face: low on the front, about
    # the nose and mouth; the hair: the back and the top). Colour cannot tell fair hair from lit skin; place can.
    N = B['N']; up = V[:, 2] - B['mouth']; k_ = V[:, 2].max() / 1.9; hd = zone == 1
    fs = hd & (-N[:, 1] > 0.4) & (up > 0.01 * k_) & (up < 0.07 * k_) & (np.abs(V[:, 0] - np.median(V[hd, 0])) < 0.045 * k_)
    hs_ = hd & (((N[:, 1] > 0.5) & (up > 0.10 * k_)) | ((N[:, 2] > 0.7) & (up > 0.15 * k_)))
    cf = np.bincount(cls[fs], area[fs], CLASSES) / max(area[fs].sum(), 1e-12); ch = np.bincount(cls[hs_], area[hs_], CLASSES) / max(area[hs_].sum(), 1e-12)
    cside = np.where((cf > 2 * ch) & (cf > 0.01), 1, np.where((ch > 2 * cf) & (ch > 0.01), -1, 0)); side = np.where(hd, cside[cls], 0).astype(float)
    same = (cls[E[:, 0]] == cls[E[:, 1]]) & (zone[E[:, 0]] == zone[E[:, 1]])
    G = sp.coo_matrix((np.ones(same.sum()), (E[same, 0], E[same, 1])), shape=(nv, nv)); n, part = connected_components(G, directed=False)
    Y, p, q = feat(col)
    # (a small patch of the face's colours lying in the hair, or of the hair's on the face, is its surroundings': twice)
    for _ in range(2):
        ar0 = np.bincount(part, area, n); sd = np.sign(np.round(np.bincount(part, side * area, n) / ar0, 6)); a, b = part[E[:, 0]], part[E[:, 1]]; m = a != b
        tot = np.bincount(np.concatenate([a[m], b[m]]), np.concatenate([L[m], L[m]]), n); opp = sd[a[m]] * sd[b[m]] < 0
        against = np.bincount(np.concatenate([a[m][opp], b[m][opp]]), np.concatenate([L[m][opp], L[m][opp]]), n)
        turn = (sd != 0) & (ar0 < 40e-4) & (against >= 0.6 * np.maximum(tot, 1e-12)); side = np.where(turn[part], -side, side)

    def stats(part, n):
        ar = np.bincount(part, area, n); o = np.lexsort((Y, part)); ps, Ys, ws = part[o], Y[o], area[o]; c = np.cumsum(ws); st = np.searchsorted(ps, np.arange(n)); base = np.where(st > 0, c[np.maximum(st - 1, 0)], 0.0)
        at = np.minimum(np.searchsorted(c, base + OWN / 100 * ar), len(c) - 1); own = Ys[at]
        # the part's own colour: the mean of what lies about its own brightness (between the 45th and the 85th hundredth)
        rank = (c - base[ps] - ws / 2) / ar[ps]; band = ((rank >= 0.45) & (rank <= 0.85)) | (ar[ps] < 4 * ws)
        oc = np.stack([np.bincount(ps[band], (col[o][band, k] * ws[band]), n) for k in range(3)], 1) / np.maximum(np.bincount(ps[band], ws[band], n), 1e-12)[:, None]
        none = np.bincount(ps[band], minlength=n) == 0; oc[none] = np.stack([np.bincount(part, col[:, k] * area, n) for k in range(3)], 1)[none] / ar[none, None]
        z = np.zeros(n, int); z[part] = zone
        return ar, oc
    def lean(oc):
        Yo, po, qo = feat(oc); return Yo, np.hypot(po, qo), np.degrees(np.arctan2(qo, po))

    for _ in range(40):
        ar, oc = stats(part, n); Yo, so, ho = lean(oc); Lo = 116 * np.cbrt(Yo) - 16; zp = np.zeros(n, int); zp[part] = zone
        a, b = part[E[:, 0]], part[E[:, 1]]; m = a != b
        Bd = sp.coo_matrix((np.concatenate([L[m], L[m]]), (np.concatenate([a[m], b[m]]), np.concatenate([b[m], a[m]]))), shape=(n, n)).tocsr()
        edge = np.asarray(Bd.sum(1)).ravel(); Bc = Bd.tocoo(); i, j, sh = Bc.row, Bc.col, Bc.data / np.maximum(edge[Bc.row], 1e-12)
        dh = np.abs((ho[i] - ho[j] + 180) % 360 - 180); ratio = np.maximum(Yo[i], Yo[j]) / np.maximum(np.minimum(Yo[i], Yo[j]), 1e-4)
        li, lj = so[i] > LEAN, so[j] > LEAN; bigger = (ar[j] > ar[i]) | ((ar[j] == ar[i]) & (j < i)); samez = zp[i] == zp[j]
        lr = np.maximum(so[i], so[j]) / np.maximum(np.minimum(so[i], so[j]), 1e-3); dl = np.abs(Lo[i] - Lo[j])
        # of one family: leaning the same way and about as much. Shade is darker and leans more, so that much more is
        # allowed it; a small patch may differ more (a highlight is paler); and not far darker, unless small
        shade = (ratio >= 1.25) & (Yo[i] < Yo[j]) & ((so[i] > so[j]) | (Yo[i] < DIM))        # (i: the smaller of the two)
        fam = li & lj & (((dh < HUE) & ((lr < LEANS[0]) | ((ar[i] < SMALL) & (lr < LEANS[2])))) | (shade & (dh < SHADE[0]) & (lr < LEANS[1]) & (ar[i] < SHADOW))) & ((ratio < DEEP) | (ar[i] < SHADOW))
        fam |= li & lj & (dh < HUE) & (lr < LEANS[2]) & (Yo[i] > Yo[j]) & (sh >= 0.8) & (ar[i] < LIGHT) & (ar[j] > 4 * LIGHT) & (zp[i] == 0)   # a lit patch all in the body's skin
        fam |= ~li & ~lj & (dl < ALIKE)
        ok = fam & (np.bincount(i, sh * fam, n)[i] >= SHARE)                              # (the family has that much of its edge)
        ok |= ~li & lj & (Yo[i] < Yo[j]) & (zp[i] == 0) & (ar[i] < SHADOW) & (sh >= 0.6)     # a black line or shadow on the body's skin
        ok |= (ar[i] < SPECK) & (sh >= 0.6) & (zp[i] != 1)
        sd = np.sign(np.round(np.bincount(part, side * area, n) / ar, 6)); ok &= bigger & samez & (sd[i] * sd[j] >= 0)   # (never the face with the hair)
        if not ok.any(): break
        # each part into its best such neighbour (the one with most of its edge)
        to = np.arange(n); o = np.lexsort((sh, i)); io, jo, oko = i[o], j[o], ok[o]
        for k in np.nonzero(oko)[0]: to[io[k]] = jo[k]
        for _ in range(64):
            nx = to[to]
            if (nx == to).all(): break
            to = nx
        u, part = np.unique(to[part], return_inverse=True); n = len(u)
    ar, oc = stats(part, n); Yo, so, ho = lean(oc); Lo = 116 * np.cbrt(Yo) - 16; zp = np.zeros(n, int); zp[part] = zone
    # materials: parts of nearly one colour (the bigger first, each to the first it is like)
    mat = np.full(n, -1); order = np.argsort(-ar); reps = []
    for k in order:
        for r in reps:
            ratio = max(Yo[k], Yo[r]) / max(min(Yo[k], Yo[r]), 1e-4); lk, lr = so[k] > LEAN, so[r] > LEAN
            if (lk and lr and abs((ho[k] - ho[r] + 180) % 360 - 180) < SAME[0] and ratio < SAME[1] and max(so[k], so[r]) / max(min(so[k], so[r]), 1e-3) < SAME[3]) or (not lk and not lr and abs(Lo[k] - Lo[r]) < SAME[2]):
                mat[k] = mat[r]; break
        else: mat[k] = len(reps); reps.append(k)
    nm = len(reps); mar = np.bincount(mat, ar, nm); mcol = np.stack([np.bincount(mat, oc[:, k] * ar, nm) for k in range(3)], 1) / mar[:, None]
    # the classes each part holds (a twentieth of it or more), for a point to find its part by
    hold = np.zeros((n, CLASSES)); np.add.at(hold, (part, cls), area); hold = hold >= 0.05 * ar[:, None]
    hold[np.arange(n), np.argmax(np.where(hold, 1, 0) + 1e-9 * np.arange(CLASSES)[None], 1)] |= ~hold.any(1)
    # tags: skin is the material most of the trunk and arms are; the rest by where they lie
    trunk = np.isin(np.array([b.split('.')[0] for b in own_bone]), ['chest', 'abd', 'spine2', 'neck', 'upperL', 'upperR', 'foreL', 'foreR', 'scapL', 'scapR', 'clavL', 'clavR'])
    skin = np.bincount(mat[part][trunk], area[trunk], nm).argmax()
    stem = np.array([b.split('.')[0].rstrip('LR') for b in own_bone]); tag = np.full(n, 5); psd = np.sign(np.round(np.bincount(part, side * area, n) / ar, 6))
    Ys, ss, hs = feat(mcol[skin][None]); Ys, ss, hs = Ys[0], np.hypot(ss[0], hs[0]), np.degrees(np.arctan2(hs[0], ss[0]))
    for k in range(n):
        m = part == k; z = zp[k]; names, inv = np.unique(stem[m], return_inverse=True); top = names[np.bincount(inv, area[m]).argmax()]
        # skin: the skin's material, and what is of its family (its shade, on the legs or the face) where skin is
        dh = abs((ho[k] - hs + 180) % 360 - 180); lr = max(so[k], ss) / max(min(so[k], ss), 1e-3); ratio = max(Yo[k], Ys) / max(min(Yo[k], Ys), 1e-4)
        like = so[k] > LEAN and ((dh < HUE and lr < LEANS[0]) or (Yo[k] < Ys and (so[k] > ss or Yo[k] < DIM) and dh < SHADE[0] and lr < LEANS[1] and ar[k] < SHADOW)) and ratio < DEEP
        bare = z not in (4, 5) and psd[k] >= 0 and (top not in ('hips', 'thigh') or 'shin' in names)       # (a figure on the trunks is not)
        if mat[k] == skin or (like and bare and ar[k] > 2e-4):
            tag[k] = 0
            if ratio < 1.6: mat[k] = skin
            continue
        if z in (2, 3) or top == 'fore': tag[k] = 2
        elif z in (4, 5) or top == 'shin': tag[k] = 3
        elif z == 1: tag[k] = 4 if ar[k] > 30e-4 and psd[k] <= 0 else 5
        elif top in ('hips', 'thigh', 'abd', 'spine2'): tag[k] = 1
    # (hair that hangs past the head: what is of the hair's material on the neck, shoulders and back)
    hm = np.unique(mat[tag == 4])
    for k in np.nonzero((tag == 5) & (zp == 0) & np.isin(mat, hm))[0]:
        m = part == k; names, inv = np.unique(stem[m], return_inverse=True)
        if names[np.bincount(inv, area[m]).argmax()] in ('neck', 'chest', 'spine2', 'clav', 'scap', 'upper'): tag[k] = 4
    # the broad shade: brightness evened within a material
    vm = mat[part]; keep = vm[E[:, 0]] == vm[E[:, 1]]
    W = sp.coo_matrix((np.ones(2 * keep.sum()), (np.concatenate([E[keep, 0], E[keep, 1]]), np.concatenate([E[keep, 1], E[keep, 0]]))), shape=(nv, nv)).tocsr()
    deg = np.asarray(W.sum(1)).ravel(); low = np.log(np.maximum(Y, 1e-4))
    for _ in range(BROAD): low = np.where(deg > 0, 0.5 * low + 0.5 * (W @ low) / np.maximum(deg, 1), low)
    headw = np.asarray(B['Wv'][:, model.ALL.index('head')], float)
    return dict(headw=headw, hs=(Ys, ss, hs), part=part, mat=mat, tag=tag, own=mcol, cen=cen, hold=hold, low=low, zone=zone, area=area, col=col, parts=n, skin=skin, ar=ar, oc=oc)

def paints(B, P=None):
    """The fighter's paint again: {'dark', 'flat', 'tags'} as functions of points of the surface (triangles and their
    barycentric coordinates), as B['colour'] is (BGR, 8 bits); and 'ids', the points' tags (TAGS' places)."""
    P = P or analyse(B); F, base = B['F'], B['colour']
    part, mat, own, cen, hold, low, zone = P['part'], P['mat'], P['own'], P['cen'], P['hold'], P['low'], P['zone']
    def at(t, b):
        c = lin(base(t, b)); Y = c @ LUM; f = space(c); vs = F[t]; ps = part[vs]
        D = np.sqrt(((f[:, None] - cen[None]) ** 2).sum(-1))                             # (to every class)
        fit = np.stack([np.where(hold[ps[:, k]], D, np.inf).min(1) for k in range(3)], 1)   # how far from each corner's part
        fit -= 1e-3 * b                                                                  # (alike: the nearest corner's)
        k = fit.argmin(1); r = np.arange(len(t)); sel = ps[r, k]; known = fit[r, k] < 0.9
        m = mat[sel]; O = own[m]; Yo = O @ LUM
        w = b * (mat[ps] == m[:, None]); ws = w.sum(1); lp = np.where(ws > 0, np.exp((w * low[vs]).sum(1) / np.maximum(ws, 1e-9)), Yo)
        head = zone[vs[r, k]] == 1
        return c, Y, O, Yo, lp, known, head, sel
    def dark(t, b):
        c, Y, O, Yo, lp, known, head, sel = at(t, b); lo = lp / Yo; d = Y / np.maximum(lp, 1e-4)
        lo2 = np.where(lo < 1, lo ** 0.15, lo ** 0.6); d2 = np.where(d < 1, 1 - 0.3 * np.tanh((1 - d ** 0.8) / 0.3), d ** 0.8)
        def toned(O, Yo, Y2):
            s = Y / Yo; wc = 0.5 * np.clip(2 * s, 0, 1) + 0.5 * np.clip((s - 1.5) / 1.5, 0, 1)   # (a light on a dark part keeps its own hue: a dark colour's is not known well)
            way = (1 - wc)[:, None] * O / Yo[:, None] + wc[:, None] * c / np.maximum(Y, 1e-4)[:, None]; way /= (way @ LUM)[:, None]; return way * Y2[:, None]
        out = np.where(known[:, None], toned(O, Yo, Yo * lo2 * d2), c)
        # the face: no parts (a blush has no edge to cut along). What leans as the skin does is brought half way to the
        # skin's own brightness, the darker the less: the brows, the eyes' lines and the mouth stay. Hair is a part.
        hw = (b * P['headw'][F[t]]).sum(1); hw = np.clip((hw - 0.3) / 0.4, 0, 1); hw = hw * hw * (3 - 2 * hw)
        if (hw > 0).any():
            Os = own[P['skin']]; Ysk, ssk, hsk = P['hs']; _, p, q = feat(c); ln = np.hypot(p, q); dh = np.abs((np.degrees(np.arctan2(q, p)) - hsk + 180) % 360 - 180)
            w = np.clip((ln - 0.1) / 0.3, 0, 1) * (1 - np.clip((dh - 25) / 15, 0, 1)); s = Y / Ysk
            face = toned(np.broadcast_to(Os, c.shape), np.full(len(c), Ysk), Ysk * np.where(s < 1, s ** 0.5, s ** 0.8))
            face = w[:, None] * face + (1 - w[:, None]) * c
            f = hw * (P['tag'][sel] != 4); out = f[:, None] * face + (1 - f[:, None]) * out
        out = bgr8(out)
        if B['M'].get('worn'):                                               # (a glove's own colours are drawn with it: tools/mesh/glove.py)
            import glove
            g = t >= B['M']['worn']['faces']; out[g] = glove.own(B['M'], t[g], b[g])
        return out
    def flat(t, b):
        c, Y, O, Yo, lp, known, head, sel = at(t, b); s = np.minimum(Y / Yo, 1.0)
        Y2 = np.where(head, Yo * s ** 0.25, Yo)
        return bgr8(np.where(known[:, None], O * (Y2 / Yo)[:, None], c))
    def tags(t, b):
        c, Y, O, Yo, lp, known, head, sel = at(t, b); return TAG_BGR[np.where(known, P['tag'][sel], 5)]
    def ids(t, b):
        c, Y, O, Yo, lp, known, head, sel = at(t, b); return np.where(known, P['tag'][sel], 5)
    return dict(dark=dark, flat=flat, tags=tags, ids=ids), P

def normals(B, texture=True):
    """The surface's own way at a point (the mesh's smooth normal, turned by the model's normal texture where it has
    one and `texture`), as a paint: three.js axes, -1..1 as 0..255 (BGR holds z, y, x: the page reads x, y, z)."""
    from figure import texcol
    import splats
    M = B['M']; V, F, N, UV, nrm = B['V'], B['F'], B['N'], M['UV'], M.get('nrm')
    e1, e2 = V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]; u1, u2 = UV[:, 1] - UV[:, 0], UV[:, 2] - UV[:, 0]
    det = u1[:, 0] * u2[:, 1] - u1[:, 1] * u2[:, 0]; ok = np.abs(det) > 1e-12; inv = 1 / np.where(ok, det, 1)
    T = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) * inv[:, None]; Bt = (e2 * u1[:, :1] - e1 * u2[:, :1]) * inv[:, None]    # dP/du, dP/dv (v from the bottom)
    def at(t, b):
        n = splats.unit((N[F[t]] * b[..., None]).sum(1))
        if nrm is not None and texture:
            m = texcol((UV[t] * b[..., None]).sum(1), nrm)[:, ::-1] / 255.0 * 2 - 1
            tt = T[t] - n * (T[t] * n).sum(1, keepdims=True); bb = Bt[t] - n * (Bt[t] * n).sum(1, keepdims=True)
            good = ok[t] & (np.linalg.norm(tt, axis=1) > 1e-9) & (np.linalg.norm(bb, axis=1) > 1e-9)
            d = splats.unit(splats.unit(tt) * m[:, :1] + splats.unit(bb) * m[:, 1:2] + n * m[:, 2:]); n = np.where(good[:, None], d, n)
        q = splats.three(n); return np.round((q[:, ::-1] * 0.5 + 0.5) * 255).astype(np.uint8)
    return at

if __name__ == '__main__':
    import splats
    from splats import Cam, mesh_render
    name, out = sys.argv[1], sys.argv[2]; cache = sys.argv[3] if len(sys.argv) > 3 else out; os.makedirs(out, exist_ok=True)
    B = splats.from_model(name, cache); L, P = paints(B)
    V, F = B['V'], B['F']; rng = np.random.default_rng(0); A = splats.areas(V, F); t = rng.choice(len(F), 300000, p=A / A.sum()); b = rng.dirichlet([1, 1, 1], len(t))
    tagp = P['tag'][P['part'][F[t][np.arange(len(t)), b.argmax(1)]]]
    print(f'{name}: {P["parts"]} parts, {len(P["own"])} materials; skin {P["ar"][P["mat"] == P["skin"]].sum() * 1e4:.0f} cm2 of {A.sum() * 1e4:.0f}')
    for k, nm in enumerate(TAGS): print(f'  {nm:7s} {A.sum() * np.mean(tagp == k) * 1e4:6.0f} cm2')
    Ys = {k: lin(f(t, b)) @ LUM for k, f in (('now', B['colour']), ('dark', L['dark']), ('flat', L['flat']))}
    for k, nm in enumerate(TAGS):
        m = tagp == k
        if m.sum() < 500: continue
        print(f'  {nm:7s} brightness, the 10th hundredth under the 90th (stops): ' + ', '.join(f'{v} {np.log2(np.percentile(Y[m], 90) / max(np.percentile(Y[m], 10), 1e-4)):.2f}' for v, Y in Ys.items()))
    rows = []
    for ppm, h, w, up, yaws in ((420, 900, 520, None, (0, 180)), (1700, 600, 520, B['mouth'] + 0.11, (0, 35))):
        tiles = []
        for key in ('now', 'dark', 'flat', 'tags'):
            Bk = dict(B) if key == 'now' else dict(B, colour=L[key])
            for yaw in yaws:
                cam = Cam(np.deg2rad(yaw), 0.0, [np.median(V[:, 0]), np.median(V[:, 1]), 0.98 * V[:, 2].max() / 1.9 if up is None else up], ppm, w, h)
                im, _ = mesh_render(Bk, cam); im = np.clip(im, 0, 255).astype(np.uint8).copy(); cv2.putText(im, key, (6, 18), 0, 0.5, (255, 255, 255), 1); tiles.append(im)
        rows.append(np.hstack(tiles))
    wd = max(r.shape[1] for r in rows); cv2.imwrite(os.path.join(out, f'flat_{name}.jpg'), np.vstack([np.pad(r, ((0, 0), (0, wd - r.shape[1]), (0, 0))) for r in rows]), [cv2.IMWRITE_JPEG_QUALITY, 88])
