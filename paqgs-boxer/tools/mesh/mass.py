"""How heavy each bone's part of the figure is and where its middle lies, for the physics of the actions (balance, the
centre of mass over the feet, the weight behind a punch):
  python3 -I tools/mesh/mass.py <infighter|outboxer> [out]  ->  <out>/mass_<name>.json, <out>/mass_<name>.jpg

The figure is filled with cells 5 mm a side (inside the closed surface: along each vertical line between where it goes
in and where it comes out), each cell shared between the bones as the skin weights (rig.py) of the 8 surface points
nearest it share them, inversely to their distance. Flesh weighs 1 kg a litre. What the figure wears is not flesh;
which of the second source's pieces (parts.py) is what was read off a render of them (PIECES):
- a glove: the hand inside weighs Dempster's share of the body (0.6 %), the glove 0.28 kg (10 oz), both spread over the
  glove's cells (the cuff's cells as their weights share them with the forearm), the wrist in the cuff as flesh;
- a shoe: the same with the foot's share (1.45 %, on the foot and the toe as their weights share the shoe) and 0.4 kg;
- the trunks: the legs in them are thinner than they are. A leg's section grows evenly from the bare leg just below
  the hem to the body at the hip joint, where the trunks fit it; in between, the hips' and the thigh's part of each
  layer of cells is scaled down to that section where the trunks make it more (the rest is air);
- the outboxer's curls: 0.1 kg a litre, outside the skull, which is the infighter's (whose head is bare) set on the
  outboxer's eyes and scaled to his face (eyes to chin, and between the eyes).
The body is what the flesh weighs over what Dempster leaves to it once the hands and feet are taken out; the score of
a bone is its share of all that moves (equipment too), in hundredths, rounded to tenths that sum to 100.
Each bone's middle is given in its own frame (`local`: from its joint, in the rest pose: three.js axes, limbs straight
down), so that the runtime puts it where the bone is: the body's centre of mass is then exact for the skinning (each
cell's middle moves as the blend of its bones; the sum of the bones' masses at their middles is the same sum).
QC: the statue and each of rig.py's poses, stood on the floor, with the centre of mass over the soles (the points within
2 cm of the floor: their convex hull; the statues' soles are not flat on it: the infighter stands on the fronts of his
shoes, the heels 1 to 2 cm up, the outboxer's right shoe is 1 cm up), against the centre pixel-boxer's shares
(rig/body.mjs SEGMENTS) give on this skeleton. rig.py's poses are for the skinning, not balanced: legs bent by hand
lift a foot; standing them on both feet with the centre over the soles is the action port's (pixel-boxer's solver)."""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
from scipy.spatial import cKDTree, ConvexHull
from figure import figure, Cam, raster, surface, vnormals, shade
from project import mesh_points
from parts import part_of
import rig

H = 0.005                      # cell (m)
FLESH = 1.0                    # kg a litre
HAND, FOOT = 0.006, 0.0145     # Dempster's shares of the body (pixel-boxer: rig/body.mjs, the hand's 0.01 there has the glove in it)
GLOVE, SHOE = 0.28, 0.4        # kg each
CURLS = 0.1                    # kg a litre
# the second source's pieces (parts.py) by what they are, read off a render of them coloured piece by piece
PIECES = dict(infighter=dict(glove=[35, 106, 128], shoe=[45, 75, 81, 82, 100, 104, 118, 154], trunks=[90, 136]),
              outboxer=dict(glove=[73, 83], shoe=[33, 42, 69, 105, 106, 152, 154, 157, 161], trunks=[24, 96],
                            hair=[21, 34, 56, 58, 62, 108, 132, 146]))
# pixel-boxer's segments (rig/body.mjs SEGMENTS: from, to, share, how far along) on this skeleton; `top` is the head's
# end (the crown: the head's middle halfway up it), `glove` the glove's middle
SEGMENTS = [('hips', 'neck', 0.497, 0.5), ('head', 'top', 0.081, 0.5)] + [x for s in 'LR' for x in (
    ('upper' + s, 'fore' + s, 0.028, 0.436), ('fore' + s, 'hand' + s, 0.016, 0.43), ('hand' + s, 'glove' + s, 0.01, 1.0),
    ('thigh' + s, 'shin' + s, 0.1, 0.433), ('shin' + s, 'foot' + s, 0.0465, 0.433), ('foot' + s, 'toe' + s, 0.0145, 0.5))]
# the groups their shares are compared in
GROUPS = [('head+neck', ['neck', 'head']), ('trunk', ['hips', 'abd', 'spine2', 'chest', 'clavL', 'clavR']),
          ('upper arms', ['upperL', 'upperR']), ('forearms', ['foreL', 'foreR']), ('hands+gloves', ['handL', 'handR']),
          ('thighs', ['thighL', 'thighR']), ('shins', ['shinL', 'shinR']), ('feet+shoes', ['footL', 'toeL', 'footR', 'toeR'])]
DEMPSTER = {'head+neck': 0.081, 'trunk': 0.497, 'upper arms': 0.056, 'forearms': 0.032, 'hands+gloves': 0.02, 'thighs': 0.2,
            'shins': 0.093, 'feet+shoes': 0.029}

def voxels(V, F, h=H):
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

def cell_weights(X, V, idx, w, near=8):
    """Each cell's share per bone: the skin weights of the `near` surface points nearest it, inversely to distance."""
    d, nn = cKDTree(V).query(X, near); wt = 1 / np.maximum(d, 1e-4); wt /= wt.sum(1, keepdims=True); Wb = np.zeros((len(X), len(rig.BONES)))
    for k in range(near):
        for j in range(idx.shape[1]): np.add.at(Wb, (np.arange(len(X)), idx[nn[:, k], j]), wt[:, k] * w[nn[:, k], j])
    return Wb

def skull(name, X, P3):
    """For the outboxer: whether each cell is inside the infighter's head set on his eyes and scaled to his face."""
    V2, F2, _, _ = figure('infighter'); Q = mesh_points('infighter', V2, F2)
    eye = lambda P: (P['eyeL'] + P['eyeR']) / 2
    s = np.sqrt(np.linalg.norm(eye(P3) - P3['chin']) / np.linalg.norm(eye(Q) - Q['chin']) *
                np.linalg.norm(P3['eyeL'] - P3['eyeR']) / np.linalg.norm(Q['eyeL'] - Q['eyeR']))
    C = voxels(V2, F2); C = C[C[:, 2] > Q['chin'][2] - 0.05]                 # (the infighter's own cells, from the chin up)
    lo = C.min(0); key = lambda P: np.round((P - lo) / H).astype(np.int64); k = key(C); dims = k.max(0) + 1
    flat = lambda k: (k[:, 0] * dims[1] + k[:, 1]) * dims[2] + k[:, 2]
    kq = key(eye(Q) + (X - eye(P3)) / s); ok = (kq >= 0).all(1) & (kq < dims).all(1)
    inside = np.zeros(len(X), bool); inside[ok] = np.isin(flat(kq[ok]), flat(k)); return inside, s

def build(name):
    V, F, UV, tex, O = figure(name, origin=True); P3 = mesh_points(name, V, F)
    J = rig.joints(name, V, F, P3); idx, w, lab = rig.weights(V, F, J, P3); ref, bind, lift = rig.skeleton(J)
    pc = part_of(name, F, O); kind = np.full(pc.max() + 1, '', object)
    for k, ids in PIECES[name].items(): kind[ids] = k
    X = voxels(V, F); Wb = cell_weights(X, V, idx, w); h3 = H ** 3 * 1000
    _, t = cKDTree(V[F].mean(1)).query(X); what = kind[pc[t]]
    B = {b: i for i, b in enumerate(rig.BONES)}
    Mb = Wb * FLESH * h3                                                    # kg per cell per bone, flesh to begin with
    notes = {}
    # the trunks: per side and per layer of cells, the leg's section (its cells' weights on the hips, thigh and shin)
    # from the bare leg just below the hem's lowest point to the body at the hip joint, evenly; the hips' and thigh's
    # part of each cell in between scaled down to it where the trunks make it more
    mid = J['hips'][0]; z0 = X[:, 2].min(); iz = np.round((X[:, 2] - z0) / H).astype(int); zl = z0 + np.arange(iz.max() + 1) * H
    E = np.sort(F[np.isin(pc, PIECES[name]['trunks'])][:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); u, c = np.unique(E, axis=0, return_counts=True)
    rim = V[u[c == 1]].mean(1)                                              # (the trunks' edges: the hems, the top)
    for s, sg in (('L', 1), ('R', -1)):
        side = sg * (X[:, 0] - mid) > 0; bs = [B['hips'], B['thigh' + s]]
        hem = rim[(sg * (rim[:, 0] - mid) > 0) & (rim[:, 2] < J['thigh' + s][2] - 0.1), 2].min(); hip = J['thigh' + s][2]
        A = np.bincount(iz[side], Wb[side][:, bs + [B['shin' + s]]].sum(1), minlength=len(zl))
        k0 = int(np.round((hem - 0.01 - zl[0]) / H)); k1 = int(np.round((hip - zl[0]) / H)); ks = np.arange(k0 + 2, k1)
        body = A[k0] + (A[k1] - A[k0]) * (zl[ks] - zl[k0]) / (zl[k1] - zl[k0]); f = np.ones(len(zl)); f[ks] = np.clip(body / np.maximum(A[ks], 1e-9), 0, 1)
        cells = np.nonzero(side)[0]; Mb[np.ix_(cells, bs)] *= f[iz[cells], None]
        notes['trunks' + s] = dict(hem=round(float(hem), 3), leg_cm2=round(float(A[k0] * H * H * 1e4)), hip_cm2=round(float(A[k1] * H * H * 1e4)),
                                   air_litres=round(float(((1 - f[iz[cells]])[:, None] * Wb[np.ix_(cells, bs)]).sum() * h3), 2),
                                   fill_at=[[round(float(z), 2), round(float(f[int(np.round((z - zl[0]) / H))]), 2)] for z in np.arange(hem, hip, 0.05)])
    # the curls
    curls = 0.0
    if 'hair' in PIECES[name]:
        hr = what == 'hair'; ins, s = skull(name, X[hr], P3); cu = np.nonzero(hr)[0][~ins]
        Mb[cu] *= CURLS / FLESH; curls = float(Mb[cu].sum())
        notes['curls'] = dict(litres=round(float(len(cu) * h3), 2), kg=round(curls, 2), skull_litres=round(float(ins.sum() * h3), 2), skull_scale=round(float(s), 3))
    # gloves and shoes: the hand's (foot's) part of their cells taken out of the flesh; put back below once the body is known
    gear = {}
    for k, ends in (('glove', ('hand',)), ('shoe', ('foot', 'toe'))):
        for s in 'LR':
            cells = (what == k) & ((X[:, 0] - mid) * (1 if s == 'L' else -1) > 0); bs = [B[e + s] for e in ends]
            Mb[np.ix_(cells, bs)] = 0; gear[k + s] = (cells, bs)
    flesh = Mb.sum() - curls; body = flesh / (1 - 2 * (HAND + FOOT))
    for key, (cells, bs) in gear.items():
        share, kit = (HAND, GLOVE) if key.startswith('glove') else (FOOT, SHOE)
        Wc = Wb[np.ix_(cells, bs)]; Mb[np.ix_(cells, bs)] += share * body * Wc / Wc.sum()     # the hand (foot) inside
        Mb[cells] += kit / cells.sum() * Wb[cells] / Wb[cells].sum(1, keepdims=True)           # the glove (shoe) over all its cells
        notes[key + '_cells_L'] = round(float(cells.sum() * h3), 2)
    total = Mb.sum(); mb = Mb.sum(0)
    # the bones' middles: in the statue (figure coordinates) and in their own frames (rest pose, three.js axes)
    com = (Mb.T @ X) / np.maximum(mb[:, None], 1e-12)
    Rb, Pb = rig.world(ref, bind, -lift); th = lambda P: np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)
    local = {b: (th(com[i]) - Pb[b]) @ Rb[b] for i, b in enumerate(rig.BONES)}
    return dict(name=name, V=V, F=F, J=J, idx=idx, w=w, skel=(ref, bind, lift), X=X, Mb=Mb, mb=mb, total=total, body=body, curls=curls,
                com=com, local=local, notes=notes, what=what)

def for_runtime(M):
    """What the splats' meta carries (splats.py): all that moves (kg), and per bone its kg, score and middle in its own
    rest frame."""
    sc = scores(M['mb'])
    return dict(kg=round(float(M['total']), 3), bones={b: dict(kg=round(float(M['mb'][i]), 4), score=float(sc[i]), com=np.round(M['local'][b], 4).tolist())
                                                       for i, b in enumerate(rig.BONES) if M['mb'][i] > 0})

def scores(mb):
    """Shares in hundredths, to tenths that sum to 100 (largest remainders)."""
    p = mb / mb.sum() * 1000; f = np.floor(p).astype(int); f[np.argsort(-(p - f))[:1000 - f.sum()]] += 1; return f / 10

def ends(M):
    """Each bone's end points in the rest pose's frame (as `local`): the crown, the gloves' middles, the shoes' tips."""
    ref, bind, lift = M['skel']; Rb, Pb = rig.world(ref, bind, -lift); th = lambda P: np.array([P[0], P[2], -P[1]])
    return {e: (b, (th(M['J'][e]) - Pb[b]) @ Rb[b]) for b, e in rig.END.items() if e not in rig.BONES}

def posed(M, rots):
    """The mesh, the centre of mass and pixel-boxer's centre in a pose, in figure coordinates, stood on the floor."""
    ref, bind, lift = M['skel']; th = lambda P: np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1); fig = lambda Q: np.stack([Q[..., 0], -Q[..., 2], Q[..., 1]], -1)
    if rots is None: Vp = M['V'].copy(); R, P = rig.world(ref, bind, -lift)
    else: Vp = fig(rig.pose(th(M['V']), M['idx'], M['w'], ref, bind, lift, rots)); R, P = rig.world(ref, rots)
    at = lambda b, x: fig(R[b] @ x + P[b])
    c = sum(M['mb'][i] * at(b, M['local'][b]) for i, b in enumerate(rig.BONES)) / M['total']
    pts = {b: at(b, np.zeros(3)) for b in rig.BONES}; pts.update({e: at(b, x) for e, (b, x) in ends(M).items()})
    d = sum(sh * (pts[a] + al * (pts[b] - pts[a])) for a, b, sh, al in SEGMENTS) / sum(s[2] for s in SEGMENTS)
    dz = np.array([0, 0, Vp[:, 2].min()]); return Vp - dz, c - dz, d - dz

def support(Vp, c, tol=0.02):
    """The soles' points within `tol` of the floor, their hull, and how far inside it the centre is (negative: outside)."""
    P = Vp[Vp[:, 2] < tol, :2]; hull = ConvexHull(P); Hp = P[hull.vertices]
    eq = hull.equations; dist = -(eq[:, :2] @ c[:2] + eq[:, 2])                 # (inside: every facet's distance positive)
    return Hp, float(dist.min()), sorted({'L' if x > 0 else 'R' for x in P[:, 0]})

def lean(M, rots, a):
    """The pose leant forward (a > 0, radians) or back about the floor, as on the ankles: the whole body turned, the feet
    turned back so that the soles keep their slope."""
    ref, bind, lift = M['skel']; Rw, _ = rig.world(ref, rots); L = rig.from_euler([a, 0, 0]); out = dict(rots)
    out['hips'] = rig.euler_xyz(L @ rig.from_euler(rots.get('hips', [0, 0, 0])))
    for s in 'LR':
        P = Rw['shin' + s]; out['foot' + s] = rig.euler_xyz(P.T @ L.T @ P @ rig.from_euler(rots.get('foot' + s, [0, 0, 0])))
    return out

def balance(M, rots):
    """The lean (to a degree) that puts the centre of mass farthest inside the soles."""
    best = None
    for a in np.deg2rad(np.arange(-15, 15.5, 1.0)):
        Vp, c, _ = posed(M, lean(M, rots, a)); _, mg, feet = support(Vp, c)
        if best is None or mg > best[1]: best = (a, mg)
    return lean(M, rots, best[0]), float(np.rad2deg(best[0]))

QC_POSES = ['statue'] + list(rig.POSES) + ['tiptoe, leant']

def qc_image(M, rows):
    V, F = M['V'], M['F']; tiles = []
    for pn, Vp, c, d, Hp, mg in rows:
        h, w, span = 420, 210, 2.2; zc = span / 2 - 0.02; out = []
        for yaw in (0, 90):
            cam = Cam(np.deg2rad(yaw), 0.0, [np.median(Vp[:, 0]), np.median(Vp[:, 1]), zc], h / span, w, h); zb, tid, bc = raster(Vp, F, cam)
            m = tid >= 0; img = np.full((h, w, 3), 70, np.uint8); n = surface(Vp, F, tid, bc, vnormals(Vp, F))[m]
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); img[m] = (190 * shade(n, cam))[:, None].clip(0, 255).astype(np.uint8)
            (u, v), _ = cam.project(c); (uf, vf), _ = cam.project(c * [1, 1, 0]); (ud, vd), _ = cam.project(d)
            cv2.line(img, (int(u), int(v)), (int(uf), int(vf)), (0, 0, 255), 1)
            cv2.circle(img, (int(ud), int(vd)), 4, (255, 160, 0), -1); cv2.circle(img, (int(u), int(v)), 5, (0, 0, 255), -1)
            cv2.putText(img, f'{pn} {yaw}', (4, 14), 0, 0.42, (255, 255, 255), 1); out.append(img)
        # the floor seen from above: the soles' hull, the centre's foot (red) and pixel-boxer's (orange)
        fl = np.full((h, w, 3), 245, np.uint8); s = 290; o = np.r_[Hp.mean(0)]; pt = lambda p: (int(w / 2 + (p[0] - o[0]) * s), int(h / 2 - (p[1] - o[1]) * s))
        foot = Vp[Vp[:, 2] < 0.02, :2]
        for p in foot[::2]: cv2.circle(fl, pt(p), 1, (150, 150, 150), -1)
        cv2.polylines(fl, [np.array([pt(p) for p in Hp], np.int32)], True, (0, 150, 0), 2)
        cv2.circle(fl, pt(d), 5, (0, 140, 255), -1); cv2.circle(fl, pt(c), 5, (0, 0, 255), -1)
        cv2.putText(fl, 'floor (front down)', (4, 14), 0, 0.38, (0, 0, 0), 1)
        cv2.putText(fl, f'margin {mg * 100:+.1f} cm', (4, h - 8), 0, 0.45, (0, 0, 180) if mg < 0 else (0, 110, 0), 1)
        tiles.append(np.hstack(out + [fl]))
    cols = 3; rws = [np.hstack(tiles[i:i + cols] + [np.full_like(tiles[0], 255)] * (cols - len(tiles[i:i + cols]))) for i in range(0, len(tiles), cols)]
    return np.vstack(rws)

if __name__ == '__main__':
    name = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else '.'; os.makedirs(out, exist_ok=True)
    M = build(name); mb = M['mb']; sc = scores(mb)
    top = float(M['J']['top'][2]); cz = float(M['com'][:, 2] @ mb / M['total'])
    print(f'  cells {len(M["X"])}, flesh {M["body"] * (1 - 2 * (HAND + FOOT)):.1f} kg, body {M["body"]:.1f} kg, all that moves {M["total"]:.1f} kg; '
          f'centre of mass {cz:.3f} m up, {cz / top:.1%} of the crown ({top:.3f} m)')
    print('  ', M['notes'])
    grp = {g: float(mb[[rig.BONES.index(b) for b in bs]].sum() / M['total']) for g, bs in GROUPS}
    print('  groups (ours / Dempster):', {g: (round(v * 100, 1), round(DEMPSTER[g] * 100, 1)) for g, v in grp.items()})
    rows = []; poses = {}
    for pn in QC_POSES:
        rots, deg = (None, 0.0) if pn == 'statue' else balance(M, rig.POSES['tiptoe']) if pn == 'tiptoe, leant' else (rig.POSES[pn], 0.0)
        Vp, c, d = posed(M, rots); Hp, mg, feet = support(Vp, c); _, mgd, _ = support(Vp, d)
        if deg: print(f'  (leant {deg:+.0f} degrees on the ankles)')
        poses[pn] = dict(lean_degrees=deg, com=np.round(c, 4).tolist(), height=round(float(c[2]), 3), feet=feet, margin=round(mg, 4), pixel_boxer=np.round(d, 4).tolist(),
                         pixel_boxer_margin=round(mgd, 4), apart=round(float(np.linalg.norm(c - d)), 4))
        rows.append((pn, Vp, c, d, Hp, mg)); print(f'  {pn:8s} centre {np.round(c, 3)} on {feet}: {mg * 100:+.1f} cm inside the soles; pixel-boxer\'s off by {np.round((d - c) * 100, 1)} cm ({mgd * 100:+.1f} cm)')
    json.dump(dict(name=name, kg=round(float(M['total']), 2), body_kg=round(float(M['body']), 2), flesh_kg_per_litre=FLESH, crown=round(top, 3),
                   bones={b: dict(score=float(sc[i]), kg=round(float(mb[i]), 3), com=np.round(M['com'][i], 4).tolist(), local=np.round(M['local'][b], 4).tolist())
                          for i, b in enumerate(rig.BONES) if mb[i] > 0},
                   com=np.round(M['com'].T @ mb / M['total'], 4).tolist(), groups={g: [round(v * 100, 2), DEMPSTER[g] * 100] for g, v in grp.items()},
                   notes=M['notes'], poses=poses), open(os.path.join(out, f'mass_{name}.json'), 'w'), indent=1)
    cv2.imwrite(os.path.join(out, f'mass_{name}.jpg'), qc_image(M, rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
