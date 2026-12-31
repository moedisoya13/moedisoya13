"""How much the skin stretches, squeezes and tears as a fighter moves: the measure the motion was never held to before.
  python3 -I tools/mesh/deform_qc.py <name> <clip.json>[,<clip.json>...] <out> [variant ...]
    ->  <out>/deform_<name>.json   per pose and frame the numbers below, and the summary per variant (with each
                                   shoulder's front, back, top and armpit: the skin stretched and squeezed, cm2, worst frame)
        <out>/deform_<name>.jpg    the worst frames, the shoulders and armpits close up (front, side, from below)
Every frame of the clips (and the range-of-motion poses of rig.POSES) is skinned from the T-pose (tools/mesh/model.py).
The skin's two stretches in its own plane (singular values s1 >= s2 of the map from the T-pose to the pose), measured
over each vertex's patch of skin about a splat across (Patches: its neighbours along the surface within ~1.2 cm, the
posed offsets taken in the posed skin's plane, so a curve is not a stretch): s1 over 1.7 is skin pulled to 1.7 times its
length (rigid splats tear apart there), s2 under 0.6 skin pushed together (it folds; splats pile up). Reported as shares
of the surface (by area), per control bone the skin mostly moves with, and the worst frame. The same per triangle is
kept as `tri_*` for reference only: a sliver triangle's own stretch is large for tiny moves and says nothing about holes.
Variants (the skinning): lbs (twist bones on), lbs-notwist (each limb turns as one bone), dq (dual quaternions).
The baseline (tools/mesh/deform_baseline.json; decided 2026-12-29, saved again 2027-01-01 as approved 2026-12-31: the numbers of
the shipped 1-2-3 clips, evened, the hook's elbow low, on the bodies with fists and the jaw's edge, the shipped skinning `lbs`): after the variants, `save` writes this fighter's shares (mean and worst frame, stretched and squeezed)
there; `check` compares with them and ends with exit code 1 when any is worse (more than the last digit kept: 0.0001
of a percent). A motion that must be worse is a decision: the baseline is saved again only when that is approved."""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
import model, rig
from figure import surface, texcol

LIMITS = dict(stretch=1.7, squeeze=0.6)
BASELINE = os.path.join(HERE, 'deform_baseline.json'); KEPT = ('stretched_mean', 'stretched_max', 'squeezed_mean', 'squeezed_max'); SLACK = 1e-6
VARIANTS = {'lbs': dict(dq=False, twist=True), 'lbs-notwist': dict(dq=False, twist=False), 'dq': dict(dq=True, twist=True)}

def qmat(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def stretches(A, B, F):
    """Per triangle the singular values of the in-plane map from A's shape to B's."""
    a1 = A[F[:, 1]] - A[F[:, 0]]; a2 = A[F[:, 2]] - A[F[:, 0]]; b1 = B[F[:, 1]] - B[F[:, 0]]; b2 = B[F[:, 2]] - B[F[:, 0]]
    g = lambda u, v: np.stack([(u * u).sum(1), (u * v).sum(1), (v * v).sum(1)], 1); Ga, Gb = g(a1, a2), g(b1, b2)
    det = Ga[:, 0] * Ga[:, 2] - Ga[:, 1] ** 2; ok = det > 1e-20; inv = np.stack([Ga[:, 2], -Ga[:, 1], Ga[:, 0]], 1) / np.where(ok, det, 1)[:, None]
    m00 = inv[:, 0] * Gb[:, 0] + inv[:, 1] * Gb[:, 1]; m01 = inv[:, 0] * Gb[:, 1] + inv[:, 1] * Gb[:, 2]; m10 = inv[:, 1] * Gb[:, 0] + inv[:, 2] * Gb[:, 1]; m11 = inv[:, 1] * Gb[:, 1] + inv[:, 2] * Gb[:, 2]
    tr = m00 + m11; dt = m00 * m11 - m01 * m10; disc = np.sqrt(np.maximum(tr * tr / 4 - dt, 0))
    return np.sqrt(np.maximum(tr / 2 + disc, 0)), np.sqrt(np.maximum(tr / 2 - disc, 0)), ok

class Patches:
    """Each vertex's neighbours within RADIUS on the T-pose (Gaussian-weighted), in its tangent plane: the skin's
    stretch at the size of a splat, where a sliver triangle's own stretch says nothing."""
    RADIUS = 0.012
    def __init__(self, M, near=24, rings=3):
        import scipy.sparse as sp
        V = model.three(M['V']); N = model.three(M['N']); F = M['F']; n = len(V)
        e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); A = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr()
        R = sp.identity(n, format='csr')
        for _ in range(rings): R = R + R @ A; R.data[:] = 1                          # (along the surface: the k-ring)
        R = R.tocoo(); dd = np.linalg.norm(V[R.row] - V[R.col], axis=1); o = np.lexsort((dd, R.row)); row, col, dd = R.row[o], R.col[o], dd[o]
        start = np.searchsorted(row, np.arange(n)); rank = np.arange(len(row)) - start[row]; keep = rank < near
        nn = np.tile(np.arange(n)[:, None], (1, near)); d = np.full((n, near), np.inf); nn[row[keep], rank[keep]] = col[keep]; d[row[keep], rank[keep]] = dd[keep]
        sig = np.maximum(self.RADIUS / 2, d[:, min(6, near - 1)])                   # (where the mesh is coarse: its 6 nearest)
        self.nn = nn; self.wt = np.where(np.isfinite(d), np.exp(-(np.where(np.isfinite(d), d, 0) / sig[:, None]) ** 2), 0.0); self.F = F
        t = np.cross(N, [0.3, 0.9, 0.2]); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12); b = np.cross(N, t)
        X = V[nn] - V[:, None]; self.U = np.stack([(X * t[:, None]).sum(2), (X * b[:, None]).sum(2)], 2)
        UU = np.einsum('nk,nki,nkj->nij', self.wt, self.U, self.U); self.good = np.linalg.det(UU) > 1e-12
        UU[~self.good] = np.eye(2); self.inv = np.linalg.inv(UU)
        Fa = 0.5 * np.linalg.norm(np.cross(V[M['F'][:, 1]] - V[M['F'][:, 0]], V[M['F'][:, 2]] - V[M['F'][:, 0]]), axis=1); self.tri_area = Fa
        self.area = np.zeros(len(V)); [np.add.at(self.area, M['F'][:, j], Fa / 3) for j in range(3)]
    def __call__(self, P):
        from figure import vnormals
        Np = vnormals(P, self.F); Y = P[self.nn] - P[:, None]; Y -= Np[:, None] * (Y * Np[:, None]).sum(2, keepdims=True)   # (in the posed skin's own plane)
        B = np.einsum('nij,nk,nkj,nkl->nil', self.inv, self.wt, self.U, Y)      # (2 x 3: Y ~ U B)
        s = np.linalg.svd(B, compute_uv=False); return s[:, 0], s[:, 1], self.good

def measure(M, P, patches, owner):
    """The numbers for one posed copy P (three.js axes) of the T-pose, and the patch stretches per vertex."""
    p1, p2, g = patches(P); a = patches.area * g; A = a.sum(); share = lambda m: float(a[m].sum() / A)
    out = dict(stretched=share(p1 > LIMITS['stretch']), squeezed=share(p2 < LIMITS['squeeze']), stretched13=share(p1 > 1.3), most=float(p1[g].max()), least=float(p2[g].min()))
    for key, m in (('stretched_by', p1 > LIMITS['stretch']), ('squeezed_by', p2 < LIMITS['squeeze'])):
        by = np.bincount(owner[m], a[m], minlength=len(rig.BONES)) * 1e4; out[key] = {rig.BONES[i]: round(float(v), 1) for i, v in sorted(enumerate(by), key=lambda x: -x[1])[:6] if v > 0}
    s1, s2, ok = stretches(model.three(M['V']), P, M['F']); ta = patches.tri_area; T = ta[ok].sum()
    out.update(tri_stretched=float(ta[ok & (s1 > LIMITS['stretch'])].sum() / T), tri_squeezed=float(ta[ok & (s2 < LIMITS['squeeze'])].sum() / T))
    return out, p1, p2

REGIONS = ('front', 'back', 'top', 'pit')

def shoulders(M, P, p1, p2, area, R, Pw):
    """Near each shoulder (within 14 cm of its joint at 1.8 m tall), in the chest's frame from the joint: the stretched and
    the squeezed skin (cm2) in front of it (the chest), behind it (the shoulder blade), over it and under it (the armpit),
    the last two within 3 cm of the joint's front-back plane."""
    out = {}; bad = {'stretch': p1 > LIMITS['stretch'], 'squeeze': p2 < LIMITS['squeeze']}; reach = 0.14 * M['card']['height'] / 1.8
    for sd in 'LR':
        sh = Pw['upper' + sd]; Q = (P - sh) @ R['chest']; near = np.linalg.norm(P - sh, axis=1) < reach; mid = np.abs(Q[:, 2]) <= 0.03
        part = dict(front=near & (Q[:, 2] > 0.03), back=near & (Q[:, 2] < -0.03), top=near & mid & (Q[:, 1] > 0), pit=near & mid & (Q[:, 1] <= 0))
        out[sd] = {k: {r: round(float(area[m & part[r]].sum() * 1e4), 1) for r in REGIONS} for k, m in bad.items()}
    return out

def owners(M):
    """Per vertex the control bone it mostly moves with (deform bones counted as theirs)."""
    fold = np.array([rig.BONES.index(model.FOLD.get(b, b)) for b in model.ALL]); Wc = np.zeros((len(M['V']), len(rig.BONES)))
    for j in range(M['idx'].shape[1]): np.add.at(Wc, (np.arange(len(M['V'])), fold[M['idx'][:, j]]), M['w'][:, j])
    return np.argmax(Wc, 1)

def frames_of(clips):
    out = []
    for c in clips:
        C = json.load(open(c))
        for i, f in enumerate(C['frames']): out.append((f'{C["name"]}:{i}', {b: qmat(q) for b, q in zip(C['bones'], f['q'])}, f['move']))
    return out

def close(M, P, p1, p2, title):
    """The shoulders and armpits of a posed copy: coloured by stretch (red) and squeeze (blue) over the paint."""
    V, F = M['V'], M['F']; Vp = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); Vp[:, 2] -= Vp[:, 2].min()
    s1, s2 = p1[F].mean(1), p2[F].mean(1); tint = np.zeros((len(F), 3, 3), np.float32); r = np.clip((s1 - 1.3) / 0.6, 0, 1); b = np.clip((0.8 - s2) / 0.4, 0, 1)
    tint[:, :, 2] = r[:, None]; tint[:, :, 0] = b[:, None]
    def col(tid, bc, m):
        c = texcol(surface(V, F, tid, bc, M['UV']), M['tex'])[m].astype(np.float32); t = tint[tid[m], 0]; a = np.clip(t.sum(1, keepdims=True), 0, 1)
        return c * (1 - 0.7 * a) + 255 * t * 0.7
    tiles = []
    for yaw, pitch in ((0, 0), (60, 0), (-60, 0), (180, 0), (0, -35)):
        from figure import Cam, raster
        ch = M['J']['chest']; cam = Cam(np.deg2rad(yaw), np.deg2rad(pitch), [np.median(Vp[:, 0]), np.median(Vp[:, 1]), ch[2] + 0.08], 360 / 0.75, 360, 360)
        zb, tid, bc = raster(Vp, F, cam); m = tid >= 0; img = np.full((360, 360, 3), 70, np.uint8); img[m] = np.clip(col(tid, bc, m), 0, 255).astype(np.uint8)
        cv2.putText(img, f'{title} {yaw}/{pitch}', (4, 14), 0, 0.42, (255, 255, 255), 1); tiles.append(img)
    return np.hstack(tiles)

if __name__ == '__main__':
    name, clips, out = sys.argv[1], sys.argv[2].split(','), sys.argv[3]; flags = [a for a in sys.argv[4:] if a in ('save', 'check')]
    variants = [a for a in sys.argv[4:] if a not in flags] or list(VARIANTS); os.makedirs(out, exist_ok=True)
    M = model.build(name, out); V3 = model.three(M['V']); F = M['F']; pt = Patches(M); own = owners(M)
    poses = [(f'pose:{k}', {b: rig.from_euler(v) for b, v in r.items()}, None) for k, r in rig.POSES.items()] + frames_of(clips)
    res = {}; rows = []
    for vn in variants:
        o = VARIANTS[vn]; per = {}; worst = None
        for key, rots, mv in poses:
            P = model.pose(V3, M['idx'], M['w'], M['skel'], rots, mv, 1.0, **o); m, s1, s2 = measure(M, P, pt, own); per[key] = m
            Rw, Pw = model.world(M['skel'][0], rots, M['skel'][1], mv, 0.0, 1.0); m['shoulders'] = shoulders(M, P, s1, s2, pt.area * pt.good, Rw, Pw)
            score = m['stretched'] + m['squeezed']
            if key.startswith('pose:') is False and (worst is None or score > worst[0]): worst = (score, key, P, s1, s2)
        fr = [v for k, v in per.items() if not k.startswith('pose:')]
        summ = dict(stretched_mean=float(np.mean([v['stretched'] for v in fr])), stretched_max=float(max(v['stretched'] for v in fr)),
                    squeezed_mean=float(np.mean([v['squeezed'] for v in fr])), squeezed_max=float(max(v['squeezed'] for v in fr)),
                    most=float(max(v['most'] for v in fr)), least=float(min(v['least'] for v in fr)), worst=worst[1],
                    tri_stretched_mean=float(np.mean([v['tri_stretched'] for v in fr])), tri_squeezed_mean=float(np.mean([v['tri_squeezed'] for v in fr])))
        summ['shoulders'] = {f'{sd} {k} {r}': max(((v['shoulders'][sd][k][r], key) for key, v in per.items() if not key.startswith('pose:'))) for sd in 'LR' for k in ('stretch', 'squeeze') for r in REGIONS}
        res[vn] = dict(summary=summ, frames=per)
        print(f'  {name} {vn:12s}: over {LIMITS["stretch"]}x stretched mean {100 * summ["stretched_mean"]:.2f} % (worst {100 * summ["stretched_max"]:.2f} %), '
              f'under {LIMITS["squeeze"]}x squeezed mean {100 * summ["squeezed_mean"]:.2f} % (worst {100 * summ["squeezed_max"]:.2f} %), most {summ["most"]:.1f}x, least {summ["least"]:.2f}x; worst frame {worst[1]}')
        print(f'     poses:', {k[5:]: (round(100 * v['stretched'], 2), round(100 * v['squeezed'], 2)) for k, v in per.items() if k.startswith('pose:')})
        print(f'     worst frame stretched by', per[worst[1]]['stretched_by'], 'squeezed by', per[worst[1]]['squeezed_by'])
        for sd in 'LR':
            print(f'     {sd} shoulder, the worst frame (cm2, frame):', '; '.join(f'{k} ' + ' '.join(f'{r} {summ["shoulders"][f"{sd} {k} {r}"][0]:.0f} ({summ["shoulders"][f"{sd} {k} {r}"][1].split(":")[-1]})' for r in REGIONS) for k in ('stretch', 'squeeze')))
        rows.append(close(M, worst[2], worst[3], worst[4], f'{vn} {worst[1]}'))
    json.dump(res, open(os.path.join(out, f'deform_{name}.json'), 'w'))
    cv2.imwrite(os.path.join(out, f'deform_{name}.jpg'), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
    if flags:
        if 'lbs' not in res: print('the baseline is of the shipped skinning: run the variant lbs'); sys.exit(2)
        base = json.load(open(BASELINE)) if os.path.exists(BASELINE) else {}; now = {k: round(res['lbs']['summary'][k], 8) for k in KEPT}
        if 'check' in flags:
            if name not in base: print(f'  {name}: no baseline saved'); sys.exit(1)
            worse = [k for k in KEPT if now[k] > base[name][k] + SLACK]
            for k in KEPT: print(f'  {name} {k:15s} {100 * now[k]:.4f} % (baseline {100 * base[name][k]:.4f} %)' + ('  WORSE' if k in worse else ''))
            if worse: print(f'  {name}: the skin is worse than the baseline ({", ".join(worse)})'); sys.exit(1)
            print(f'  {name}: within the baseline')
        if 'save' in flags:
            base[name] = dict(now, clips=[os.path.basename(c) for c in clips], worst=res['lbs']['summary']['worst'])
            json.dump(dict(sorted(base.items())), open(BASELINE, 'w'), indent=1); open(BASELINE, 'a').write('\n'); print(f'  {name}: baseline saved -> {BASELINE}')
