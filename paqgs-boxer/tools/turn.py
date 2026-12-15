"""What a turn-around sheet adds to the front view: the back as it was painted, how deep the
body is at every height, and the colour of its sides.

The front view stays the model's geometry and outline. The back view is carried onto it part by
part (each pixel of an arm, a leg, the trunk... goes to the same place along and across that
part in the back view), so the back shell is painted with the real back inside the front's
outline. The side view gives the silhouette from the side: front and back extent at every
height, which the relief is stretched to, and the paint for splats that face sideways.
"""
import numpy as np, cv2
from scipy import ndimage as ndi
from matte import matte


def figure(sheet, box, sole, flip=False, rim=2, carve=()):
    """One figure of a sheet cut from the paper: (image, mask, top row, sole row) in the box's pixels."""
    img, fg, _ = matte(sheet, box, carve=carve)
    fg = fg.astype(bool); fg[sole - box[1] + 3:] = False                 # the shadow under the shoes:
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(int); band = np.zeros_like(fg); band[sole - box[1] - 16:] = True
    grey = (np.hypot(lab[..., 1] - 128, lab[..., 2] - 128) < 14) & (lab[..., 0] > 45) & (lab[..., 0] < 140)   # a dry grey stroke, neither sole nor leather
    fg &= ~(band & (cv2.dilate(grey.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0))
    fg = cv2.morphologyEx(fg.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
    n, lb, st, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8))
    if n > 2: fg = lb == (1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])))
    inner = cv2.erode(fg.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * rim + 1, 2 * rim + 1))) > 0
    # (paper showing in a nick of the outline, under a hem say, is not paint either: left in, it runs on over whatever
    # of the model lies outside this drawing's outline)
    paper = np.median(lab[~cv2.dilate(fg.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)], axis=0)
    # (and a scan's fringe along a dark edge is whiter than the paper itself)
    dl = lab - paper; halo = ((np.linalg.norm(dl, axis=-1) < 16) | ((dl[..., 0] > 0) & (np.hypot(dl[..., 1], dl[..., 2]) < 12))) & (ndi.distance_transform_edt(fg) <= rim + 2)
    if (inner & ~halo).sum() > 0.5 * inner.sum(): inner &= ~halo
    _, ind = ndi.distance_transform_edt(~inner, return_indices=True)
    img = np.where((fg & ~inner)[..., None], img[ind[0], ind[1]], img)
    if flip: img, fg = img[:, ::-1].copy(), fg[:, ::-1].copy()
    ys = np.nonzero(fg.any(1))[0]
    return img, fg, int(ys.min()), int(ys.max())


def runs(row):
    d = np.diff(np.concatenate([[0], row.astype(np.int8), [0]]))
    return list(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0] - 1))


def transfer(J, fgA, topA, soleA, fgB, topB, soleB):
    """Joints of figure A found on figure B (same pose, another drawing): same height, same place across the limb."""
    s = (soleB - topB) / (soleA - topA)
    cA = np.nonzero(fgA)[1].mean(); cB = np.nonzero(fgB)[1].mean()
    out = {}
    for k, (x, y) in J.items():
        yb = topB + (y - topA) * s; xb = cB + (x - cA) * s
        ra = runs(fgA[int(np.clip(round(y), 0, fgA.shape[0] - 1))]); rb = runs(fgB[int(np.clip(round(yb), 0, fgB.shape[0] - 1))])
        if ra and rb:
            ia = min(range(len(ra)), key=lambda i: 0 if ra[i][0] <= x <= ra[i][1] else min(abs(x - ra[i][0]), abs(x - ra[i][1])))
            ib = ia if len(ra) == len(rb) else min(range(len(rb)), key=lambda i: abs((rb[i][0] + rb[i][1]) / 2 - xb))
            f = np.clip((x - ra[ia][0]) / max(1, ra[ia][1] - ra[ia][0]), 0, 1)
            xb = rb[ib][0] + f * (rb[ib][1] - rb[ib][0])
        out[k] = (float(xb), float(yb))
    for sd in 'LR':                                                       # a glove's tip: as far from its wrist as in A
        if 'tip' + sd in J and 'hand' + sd in J:
            out['tip' + sd] = tuple(float(out['hand' + sd][i] + (J['tip' + sd][i] - J['hand' + sd][i]) * s) for i in (0, 1))
    return out, s


def snap_row(img, fg, y, cols, win=12):
    """The row near `y` where the colour changes most down the columns `cols` (a waistband, a hem, a shoe's collar)."""
    H = img.shape[0]; lab = cv2.cvtColor(cv2.GaussianBlur(img, (0, 0), 1.2), cv2.COLOR_BGR2LAB).astype(float)
    y0, y1 = max(3, int(y - win)), min(H - 4, int(y + win))
    best, by = -1, int(y)
    for r in range(y0, y1 + 1):
        g = 0.0; n = 0
        for c0, c1 in cols:
            a = lab[r - 3:r, c0:c1].reshape(-1, 3); b = lab[r + 1:r + 4, c0:c1].reshape(-1, 3)
            if len(a) and len(b): g += np.linalg.norm(a.mean(0) - b.mean(0)); n += 1
        if n and g / n > best: best, by = g / n, r
    return by


def edge_look(lab, ok, y, cols):
    """What a horizontal edge looks like: the mean colour (Lab) just above and just below row y, over the columns
    `cols`, of the pixels marked `ok`. None where there are too few."""
    y = int(y); out = []
    for r0, r1 in ((y - 5, y - 1), (y + 2, y + 6)):
        px = [lab[max(0, r0):r1, max(0, c0):c1][ok[max(0, r0):r1, max(0, c0):c1]] for c0, c1 in cols]; px = np.concatenate(px)
        if len(px) < 12: return None
        out.append(px.mean(0))
    return out


def snap_like(lab, ok, y, cols, win, look):
    """The row near `y` whose edge looks most like `look` (from edge_look on another drawing of the same thing)."""
    best, by = 1e18, int(y)
    for r in range(max(6, int(y - win)), min(lab.shape[0] - 7, int(y + win)) + 1):
        e = edge_look(lab, ok, r, cols)
        if e is None: continue
        d = np.linalg.norm(e[0] - look[0]) + np.linalg.norm(e[1] - look[1]) + 0.4 * abs(r - y)
        if d < best: best, by = d, r
    return by


def tables(mask, poly, cap, calm=9):
    """For each stretch of a part's centre line: per pixel along it, how far the part reaches on either side."""
    H, W = mask.shape; d = np.arange(cap); out = []
    for a, b in zip(poly[:-1], poly[1:]):
        a = np.array(a, float); b = np.array(b, float); L = max(float(np.linalg.norm(b - a)), 1e-6); u = (b - a) / L; n = np.array([-u[1], u[0]])
        K = int(np.ceil(L)) + 1; P = a + u * np.arange(K)[:, None]; w = []
        for sgn in (1, -1):
            Q = P[:, None, :] + sgn * n * d[None, :, None]
            xi = np.round(Q[..., 0]).astype(int); yi = np.round(Q[..., 1]).astype(int)
            ok = (xi >= 0) & (xi < W) & (yi >= 0) & (yi < H); inside = np.zeros(xi.shape, bool); inside[ok] = mask[yi[ok], xi[ok]]
            far = np.where(inside.any(1), cap - 1 - np.argmax(inside[:, ::-1], 1), 0).astype(float)
            w.append(np.maximum(ndi.uniform_filter1d(ndi.median_filter(far, calm, mode='nearest'), calm, mode='nearest'), 1.0))
        out.append((a, u, n, L, w[0], w[1]))
    return out


def carry(maskA, tabA, tabB):
    """Where each pixel of part A lies in part B: same stretch, same way along it, same share of the width."""
    ys, xs = np.nonzero(maskA); p = np.stack([xs, ys], 1).astype(float)
    best = np.full(len(p), 1e18); seg = np.zeros(len(p), int); tf = np.zeros(len(p)); e = np.zeros(len(p))
    for i, (a, u, n, L, wp, wm) in enumerate(tabA):
        t = np.clip((p - a) @ u, 0, L); dist = np.linalg.norm(p - (a + t[:, None] * u), axis=1)
        m = dist < best; best[m] = dist[m]; seg[m] = i; tf[m] = t[m] / L; e[m] = ((p - a) @ n)[m]
    q = np.zeros_like(p)
    for i, ((a, u, n, L, wp, wm), (a2, u2, n2, L2, wp2, wm2)) in enumerate(zip(tabA, tabB)):
        m = seg == i
        if not m.any(): continue
        ends = (i == 0, i == len(tabA) - 1)                               # (not onto the part's very first and last rows: their widths mean little)
        t2 = np.clip(tf[m] * L2, 2.0 if ends[0] else 0.0, L2 - 2.0 if ends[1] else L2); tf[m] = t2 / L2
        k = np.clip(np.round(tf[m] * L).astype(int), 0, len(wp) - 1); k2 = np.clip(np.round(t2).astype(int), 0, len(wp2) - 1)
        pos = e[m] >= 0
        share = np.clip(np.abs(e[m]) / np.where(pos, wp[k], wm[k]), 0, 1.1)
        q[m] = a2 + (tf[m] * L2)[:, None] * u2 + (np.where(pos, 1, -1) * share * np.where(pos, wp2[k2], wm2[k2]))[:, None] * n2
    return ys, xs, q


def spans(mask, J, waist):
    """The trunk as a few rows and how wide it is there: its top and the shoulders (joint to joint), the waistband,
    the middle of the trunks, its bottom. Enough to lay one drawing of a trunk over another without following
    the edge it shares with the arms, which is no outline at all."""
    ys = np.nonzero(mask.any(1))[0]; top, bot = float(ys.min()), float(ys.max())
    ext = lambda r: (lambda xs: (float(xs.min()), float(xs.max())))(np.nonzero(mask[int(r) - 2:int(r) + 3].any(0))[0])
    sh = (J['upperL'][1] + J['upperR'][1]) / 2; s0 = tuple(sorted((J['upperL'][0], J['upperR'][0])))
    mid = waist + 0.55 * (bot - waist); w, m = ext(waist + 4), ext(mid)
    cols = np.arange(int(m[0]) + 4, int(m[1]) - 3); low = np.array([np.nonzero(mask[:, c])[0].max() for c in cols if mask[:, c].any()])
    bot = float(np.median(low)) - 2                                       # (a hem is ragged and slanted: where most of it ends)
    k = (bot - waist - 4) / (mid - waist - 4); b = tuple(w[i] + (m[i] - w[i]) * k for i in (0, 1))
    return np.array([top, sh, waist + 4, mid, bot]), np.array([s0, s0, w, m, b])


def carry_spans(maskA, a, b):
    """Where each pixel of trunk A lies in trunk B: same share of the way between two rows, same share across."""
    ys, xs = np.nonzero(maskA); (ra, sa), (rb, sb) = a, b
    y2 = np.interp(ys, ra, rb)
    l1, r1 = np.interp(ys, ra, sa[:, 0]), np.interp(ys, ra, sa[:, 1]); l2, r2 = np.interp(ys, ra, sb[:, 0]), np.interp(ys, ra, sb[:, 1])
    return ys, xs, np.stack([l2 + (xs - l1) / np.maximum(r1 - l1, 1.0) * (r2 - l2), y2], 1)


def centre_lines(J, masks, cuts, names):
    """The line each part is laid out along (its bones; for trunk, head and feet a plumb line with the cuts as stops)."""
    V = lambda k: np.array(J[k], float); out = {}
    for g in names:
        ys = np.nonzero(masks[g].any(1))[0]; top, bot = float(ys.min()), float(ys.max())
        if g.startswith('arm'):
            s = g[-1]; a, b, c, d = V('upper' + s), V('fore' + s), V('hand' + s), V('tip' + s)
            out[g] = [a - 0.45 * (b - a), b, c, c + 1.4 * (d - c)]
        elif g.startswith('leg'):
            s = g[-1]; a, b, c = V('thigh' + s), V('shin' + s), V('foot' + s)
            hem = cuts.get('hem' + s); at = (hem - a[1]) / (b[1] - a[1]) if hem is not None else 0
            out[g] = [a - 0.12 * (b - a)] + ([a + at * (b - a)] if 0.15 < at < 0.9 else []) + [b, b + 1.3 * (c - b)]   # (the trunks' hem is a stop on the thigh)
        elif g == 'torso':
            x = J['chest'][0]; stops = [v for v in (cuts['waist'],) if top + 4 < v < bot - 4] + [bot]            # (a hem is ragged and slanted: no stop there)
            # (the neck is not always right over the chest: a drawing that leans has its top where its neck is)
            xt = float(np.nonzero(masks[g][int(top):int(top) + 4])[1].mean()); cy = float(np.clip(J['chest'][1], top + 4, stops[0] - 4))
            out[g] = [(xt, top), (x, cy)] + [(x, v) for v in stops]
        else:
            x = float(np.nonzero(masks[g])[1].mean()); out[g] = [(x, top), (x, bot)]
    return out


def back_paint(sheet, T, front, split, debug=None):
    """The back view carried onto the front's parts. front: img, fg, base (part masks), names, J, top, sole,
    cuts (neck_cut, waist, hem, collar, head_x, cx, rcap). Returns (image in the front's pixels, where it is valid)."""
    imgB, fgB, topB, soleB = figure(sheet, T['back'], T['sole'], flip=True, carve=T.get('back_carve', ()))
    A = front; H, W = A['fg'].shape
    JB, s = transfer(A['J'], A['fg'], A['top'], A['sole'], fgB, topB, soleB)
    for k, (x, y) in T.get('backJ', {}).items():                            # joints read off the back view (sheet pixels), where the pose differs
        JB[k] = (float(T['back'][2] - 1 - x), float(y - T['back'][1]))
    row = lambda v: topB + (v - A['top']) * s
    cA = dict(A['cuts']); cB = dict(neck_cut=int(row(cA['neck_cut'])), waist=int(row(cA['waist'])), hem=int(row(cA['hem'])), collar=int(row(cA['collar'])),
                                     cx=JB['hips'][0], head_x=tuple(JB['head'][0] + (v - A['J']['head'][0]) * s for v in cA['head_x']),
                                     rcap={k: max(6, int(v * s * 1.1)) for k, v in cA['rcap'].items()})
    # the waistband, the hems and the shoes' collars sit where each drawing put them
    around = lambda J_, keys, half: [(int(J_[k][0] - half), int(J_[k][0] + half)) for k in keys]
    for key, keys, hf in (('waist', ['hips'], 0.10), ('hem', ['shinL', 'shinR'], 0.035), ('collar', ['footL', 'footR'], 0.03)):
        ha = (A['sole'] - A['top']) * hf
        cA[key] = snap_row(A['img'], A['fg'], cA[key], around(A['J'], keys, ha), win=int(0.012 * (A['sole'] - A['top'])))
        cB[key] = snap_row(imgB, fgB, cB[key], around(JB, keys, ha * s), win=int(0.02 * (soleB - topB)))
    cB['rcap'].update(T.get('back_rcap', {}))
    GB, namesB = split(fgB, JB, cB)
    for sd in 'LR':                                                       # each leg's own hem, in each drawing
        for c_, J_, im_, fg_, h_ in ((cA, A['J'], A['img'], A['fg'], A['sole'] - A['top']), (cB, JB, imgB, fgB, soleB - topB)):
            a, b = np.array(J_['thigh' + sd], float), np.array(J_['shin' + sd], float); x = a[0] + (b[0] - a[0]) * (c_['hem'] - a[1]) / (b[1] - a[1])
            c_['hem' + sd] = snap_row(im_, fg_, c_['hem'], [(int(x - 0.03 * h_), int(x + 0.03 * h_))], win=int(0.03 * h_))
    linesA = centre_lines(A['J'], A['base'], cA, A['names']); linesB = centre_lines(JB, GB, cB, A['names'])
    mx = np.full((H, W), -1, np.float32); my = np.full((H, W), -1, np.float32)
    order = [g for g in A['names'] if g.startswith('leg')] + [g for g in A['names'] if g.startswith('foot')] + ['torso', 'head'] + [g for g in A['names'] if g.startswith('arm')]
    for g in order:
        cap = int(max(W, fgB.shape[1]))
        calm = 0.022 if g in ('torso', 'head') else 0.008                    # (the trunk's edge against an arm is not an outline: follow it loosely)
        ca, cb_ = [2 * int(calm * h_ / 2) + 3 for h_ in (A['sole'] - A['top'], soleB - topB)]
        if g == 'torso' and T.get('torso_spans', 'backJ' in T): ys, xs, q = carry_spans(A['base'][g], spans(A['base'][g], A['J'], cA['waist']), spans(GB[g], JB, cB['waist']))
        else: ys, xs, q = carry(A['base'][g], tables(A['base'][g], linesA[g], cap, ca), tables(GB[g], linesB[g], cap, cb_))
        mx[ys, xs] = q[:, 0]; my[ys, xs] = q[:, 1]
    _, ind = ndi.distance_transform_edt(~fgB, return_indices=True)
    padded = imgB[ind[0], ind[1]]                                           # a miss by a pixel lands on the figure's edge colour
    out = cv2.remap(padded, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    near = cv2.remap(cv2.distanceTransform((~fgB).astype(np.uint8), cv2.DIST_L2, 3), mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=99)
    valid = A['fg'] & (mx >= 0) & (near < 10)
    if debug: cv2.imwrite(debug.replace('.png', '_valid.png'), valid.astype(np.uint8) * 255)
    if debug:
        vis = imgB.copy(); pal = [(60, 60, 255), (0, 200, 255), (60, 200, 60), (255, 120, 60), (255, 60, 200), (200, 200, 0), (120, 60, 255), (60, 160, 160)]
        lay = np.zeros_like(vis)
        for i, g in enumerate(A['names']): lay[GB[g]] = pal[i % len(pal)]
        vis = (vis * 0.5 + lay * 0.5).astype(np.uint8)
        for g, ln in linesB.items():
            for a, b in zip(ln[:-1], ln[1:]): cv2.line(vis, (int(a[0]), int(a[1])), (int(b[0]), int(b[1])), (255, 255, 255), 1)
        for v in JB.values(): cv2.circle(vis, (int(v[0]), int(v[1])), 3, (0, 255, 0), -1)
        for k in ('neck_cut', 'waist', 'hem', 'collar'): cv2.line(vis, (0, cB[k]), (vis.shape[1], cB[k]), (255, 0, 255), 1)
        cv2.imwrite(debug, vis)
    return out, valid


class Side:
    """The side view: the body's front and back extent at every height, and the paint of its sides."""

    def __init__(self, sheet, T, height, arm_r, debug=None):
        self.img, self.fg, top, bot = figure(sheet, T['side'], T['sole'], carve=T.get('side_carve', ()))
        self.S = height / (bot - top); self.sole = bot; H, W = self.fg.shape; x0, y0 = T['side'][0], T['side'][1]
        _, ind = ndi.distance_transform_edt(~self.fg, return_indices=True); self.img = self.img[ind[0], ind[1]]   # (paper never shows: the edge's paint runs on)
        # the plumb line through the ankle: the middle of the shin where it is narrowest above the shoe
        rows = range(int(bot - 0.36 / self.S), int(bot - 0.24 / self.S)); best = None
        for r in rows:
            xs = np.nonzero(self.fg[r])[0]
            if len(xs) and (best is None or xs.max() - xs.min() < best[0]): best = (xs.max() - xs.min(), (xs.max() + xs.min()) / 2)
        self.xr = best[1]
        # the arm hangs in front of the trunk: its paint is not the trunk's, and it must not pass for the trunk's outline
        self.poly = [np.array([x - x0, y - y0], float) for x, y in T['arm']]
        am = np.zeros((H, W), np.uint8)
        for (a, b), r in zip(zip(self.poly[:-1], self.poly[1:]), arm_r):
            cv2.line(am, (int(a[0]), int(a[1])), (int(b[0]), int(b[1])), 1, int(2 * r / self.S))
        self.arm = (am > 0) & self.fg
        self.W = W
        xmin = np.zeros(H); xmax = np.zeros(H); okF = np.zeros(H, bool); okB = np.zeros(H, bool)
        for r in range(H):
            xs = np.nonzero(self.fg[r])[0]
            if not len(xs): continue
            xmin[r], xmax[r] = xs.min(), xs.max()
            okF[r] = not self.arm[r, max(0, xs.max() - 2):xs.max() + 1].any(); okB[r] = not self.arm[r, xs.min():xs.min() + 3].any()
        rr = np.arange(H)
        fill = lambda v, ok: ndi.gaussian_filter1d(np.interp(rr, rr[ok], v[ok]), 1.5) if ok.sum() > 2 else v
        self.xmin, self.xmax = fill(xmin, okB), fill(xmax, okF); self.top = top
        self.debug = debug
        if debug:
            vis = np.where(self.fg[..., None], self.img, 255).astype(np.uint8); vis[self.arm] = (vis[self.arm] * 0.5 + np.array([255, 0, 255]) * 0.5).astype(np.uint8)
            cv2.line(vis, (int(self.xr), 0), (int(self.xr), H), (0, 200, 0), 1)
            for r in range(top, bot):
                vis[r, int(np.clip(self.xmin[r], 0, W - 1))] = (255, 0, 0); vis[r, int(np.clip(self.xmax[r], 0, W - 1))] = (0, 0, 255)
            cv2.imwrite(debug, vis)

    def calibrate(self, marks):
        """The same edges (waistband, hem, shoe collar) sit at other heights in this drawing than in the front view:
        marks = [(height in metres on the model, what the edge looks like there)].
        After this a height on the model is looked up between the matching edges."""
        H, W = self.fg.shape; ys, rs = [0.0], [float(self.sole)]
        lab = cv2.cvtColor(self.img, cv2.COLOR_BGR2LAB).astype(float); ok = self.fg & ~self.arm      # (the arm in front is not the body's edge)
        for Y, look in sorted(marks, key=lambda m: m[0]):
            r0 = int(self.sole - Y / self.S)
            if isinstance(look, float): ys.append(Y); rs.append(look); continue      # (a row read off the drawing)
            if look == 'chin':
                # under the chin the outline steps back to the neck: the biggest such step below the nose
                lo, hi = int(max(r0 - 0.04 * (self.sole - self.top), self.top + 12)), int(r0 + 0.04 * (self.sole - self.top))
                step = [self.xmax[r - 2] - self.xmax[r + 5] for r in range(lo, hi)]; ys.append(Y); rs.append(float(lo + int(np.argmax(step)) + 1))
            else: ys.append(Y); rs.append(float(snap_like(lab, ok, r0, [(0, W)], 0.05 * (self.sole - self.top), look)))
        ys.append((self.sole - self.top) * self.S); rs.append(float(self.top))
        self.marks = (np.array(ys), np.array(rs))

    def cover(self, Ytop, Ybot):
        """The body as it would be without the arm in front of it (the right half of `sheet`; the left is as drawn, for the arm).
        Skin and the waistband: row by row, the middle colour of what shows of the body at that height, so a band carries on
        under the arm. The trunks between heights Ytop and Ybot (metres; under the waistband, down to the hem): their own
        ground colour, since a stripe that happens to show beside the arm does not run on across what is hidden.
        The paint is taken a little way clear of the arm (right beside it is still forearm, cuff or glove), and what no
        drawing shows comes out plain rather than streaked."""
        H, W = self.fg.shape
        clear = max(3, int(0.03 / self.S)); wide = cv2.dilate(self.arm.astype(np.uint8), np.ones((1, 2 * clear + 1), np.uint8)) > 0
        hid = wide | ~self.fg; fill = self.img.astype(np.float32).copy()
        r0, r1 = int(round(float(self.row(Ytop)))), int(round(float(self.row(Ybot))))
        ground = None; zone = np.zeros((H, W), bool); zone[r0:r1] = True; px = self.img[zone & ~hid].astype(np.float32)
        if len(px) >= 60:
            _, lab_, cen = cv2.kmeans(px, 3, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5), 4, cv2.KMEANS_PP_CENTERS)
            big = int(np.argmax(np.bincount(lab_.ravel(), minlength=3))); ground = cen[big]
        todo = []; span = max(2, int(0.012 / self.S))
        for r in range(H):
            xs = np.nonzero(self.arm[r])[0]
            if not len(xs): continue
            seen = self.img[max(0, r - span):r + span + 1][~hid[max(0, r - span):r + span + 1]].astype(np.float32)
            if ground is not None and r0 <= r < r1:
                if len(seen): seen = seen[np.linalg.norm(seen - ground, axis=1) < 45]
                fill[r, xs] = np.median(seen, axis=0) if len(seen) >= 12 else ground; continue
            if len(seen) < 12: todo.append((r, xs)); continue
            fill[r, xs] = np.median(seen, axis=0)
        if todo:                                                           # a row the arm covers from edge to edge: the paint of the nearest row that has some
            done = self.arm.copy()
            for r, run in todo: done[r, run] = False
            known = ~self.arm | done; _, ind = ndi.distance_transform_edt(~known, return_indices=True)
            for r, run in todo: fill[r, run] = fill[ind[0][r, run], ind[1][r, run]]
        m = self.arm.astype(np.float32); calm = cv2.GaussianBlur(fill * m[..., None], (0, 0), 1.5) / np.maximum(cv2.GaussianBlur(m, (0, 0), 1.5), 1e-3)[..., None]
        self.body = np.where(self.arm[..., None], np.clip(calm, 0, 255).astype(np.uint8), self.img)
        self.sheet = np.hstack([self.img, self.body])
        if getattr(self, 'debug', None): cv2.imwrite(self.debug.replace('.png', '_body.png'), self.sheet)

    def row(self, Y):
        if getattr(self, 'marks', None) is None: return np.clip(self.sole - np.asarray(Y, float) / self.S, self.top, self.sole)
        return np.interp(np.asarray(Y, float), self.marks[0], self.marks[1])

    def profile(self, Y):
        """Front and back extent (metres from the ankle's plumb line) at heights Y (metres)."""
        r = self.row(Y)
        rows = np.arange(len(self.xmin), dtype=float)
        return (np.interp(r, rows, self.xmax) - self.xr) * self.S, (np.interp(r, rows, self.xmin) - self.xr) * self.S

    def where(self, z, Y):
        """Where on the side view the paint for depth z, height Y (metres) is: (x, y pixels, valid). Not valid where the arm hides the body."""
        H, W = self.fg.shape
        y = self.row(Y); r = np.round(y).astype(int)
        x = np.clip(self.xr + z / self.S, self.xmin[r] + 1.5, self.xmax[r] - 1.5); xi = np.clip(np.round(x).astype(int), 0, W - 1)
        return x + self.W, y, self.fg[r, xi]

    def arm_where(self, seg, t, dz):
        """The same for the arm: stretch `seg` (upper, fore, hand), `t` along it, dz metres forward of its middle."""
        H, W = self.fg.shape
        a = np.stack(self.poly[:-1])[seg]; b = np.stack(self.poly[1:])[seg]; p = a + (b - a) * t[:, None]
        x = p[:, 0] + dz / self.S; y = p[:, 1]
        xi = np.clip(np.round(x).astype(int), 0, W - 1); yi = np.clip(np.round(y).astype(int), 0, H - 1)
        return x, y, self.fg[yi, xi]
