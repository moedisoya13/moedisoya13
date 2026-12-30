"""The skeleton every fighter shares (a root and pixel-boxer's 22 joints), what finds the joints on a mesh's outlines, the
surface's own measures the skin weights come from, and the rest pose, bind and posing. tools/mesh/model.py sets it into a
fighter's T-pose mesh.
Coordinates are the figure's (x its left, y back, z up, metres) until the rest pose, which is three.js's (x, z, -y).
The rest pose has the limbs hanging straight down; `bind` turns them out into the pose the mesh was made in."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, scipy.sparse as sp
from scipy.sparse.csgraph import connected_components

# the joints of pixel-boxer's skeleton (src/rig/skeleton.mjs), one for one, and a root under them;
# abd is its Spine1, the waist that turns like a disc between the pelvis and the chest
BONES = ['root', 'hips', 'abd', 'spine2', 'chest', 'neck', 'head', 'clavL', 'upperL', 'foreL', 'handL', 'clavR', 'upperR', 'foreR', 'handR',
         'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR']
PARENT = dict(hips='root', abd='hips', spine2='abd', chest='spine2', neck='chest', head='neck', clavL='chest', upperL='clavL',
              foreL='upperL', handL='foreL', clavR='chest', upperR='clavR', foreR='upperR', handR='foreR', thighL='hips',
              shinL='thighL', footL='shinL', toeL='footL', thighR='hips', shinR='thighR', footR='shinR', toeR='footR')
# where each bone's segment ends (a joint, or an end point: the crown, a glove's middle, the shoe's tip)
END = dict(hips='abd', abd='spine2', spine2='chest', chest='neck', neck='head', head='top', clavL='upperL', upperL='foreL',
           foreL='handL', handL='gloveL', clavR='upperR', upperR='foreR', foreR='handR', handR='gloveR', thighL='shinL',
           shinL='footL', footL='toeL', toeL='tipL', thighR='shinR', shinR='footR', footR='toeR', toeR='tipR')

# the toe joint (the ball of the foot, where the shoe bends) this far from the heel along the shoe
TOE = 0.68

def section(V, F, z):
    """The closed outlines where the plane at height z cuts the surface: per outline its segments' midpoints and lengths."""
    s = V[F, 2] > z; cross = np.nonzero(s.any(1) & ~s.all(1))[0]
    if not len(cross): return []
    key = []; tri = []; pts = []
    for a, b in ((0, 1), (1, 2), (2, 0)):
        m = s[cross, a] != s[cross, b]; va, vb = F[cross[m], a], F[cross[m], b]
        key.append(np.minimum(va, vb).astype(np.int64) * len(V) + np.maximum(va, vb)); tri.append(np.nonzero(m)[0])
        A, B = V[va], V[vb]; u = (z - A[:, 2]) / (B[:, 2] - A[:, 2]); pts.append(A + (B - A) * u[:, None])
    key = np.concatenate(key); tri = np.concatenate(tri); pts = np.concatenate(pts)
    o = np.argsort(key, kind='stable'); key, tri, pts = key[o], tri[o], pts[o]; same = np.nonzero(key[1:] == key[:-1])[0]
    n, lab = connected_components(sp.coo_matrix((np.ones(len(same)), (tri[same], tri[same + 1])), (len(cross), len(cross))), directed=False)
    # each crossing triangle holds one segment: its two crossing points
    o2 = np.argsort(tri, kind='stable'); P = pts[o2].reshape(-1, 2, 3); mid = P.mean(1); ln = np.linalg.norm(P[:, 1] - P[:, 0], axis=1)
    return [(mid[lab == i], ln[lab == i]) for i in range(n) if (lab == i).sum() >= 8]

def centre(V, F, z, near):
    """The middle of the outline at height z nearest the point `near` (x, y): its perimeter's centroid."""
    best = None
    for mid, ln in section(V, F, z):
        c = (mid * ln[:, None]).sum(0) / ln.sum(); d = np.hypot(c[0] - near[0], c[1] - near[1])
        if best is None or d < best[0]: best = (d, c)
    return best[1]

def middle(V, F, z):
    """Halfway between the body's sides at height z (of the outline whose centroid is nearest x = 0)."""
    best = None
    for mid, ln in section(V, F, z):
        c = (mid * ln[:, None]).sum(0) / ln.sum()
        if best is None or abs(c[0]) < best[0]: best = (abs(c[0]), (mid[:, 0].min() + mid[:, 0].max()) / 2)
    return best[1]

def shoe_at(V, F, y, x, z=0.04):
    """The shoe's section square to its length at y (of the outline nearest (x, z)): the middle across, and up."""
    best = None
    for mid, ln in section(V[:, [0, 2, 1]], F, y):
        c = (mid * ln[:, None]).sum(0) / ln.sum(); d = np.hypot(c[0] - x, c[1] - z)
        if best is None or d < best[0]: best = (d, mid)
    m = best[1]; return np.array([(m[:, 0].min() + m[:, 0].max()) / 2, y, (m[:, 1].min() + m[:, 1].max()) / 2])

def depth_mid(V, F, z, x, half=0.02):
    """Halfway through the body from front to back at height z, across x +- half."""
    mids = np.concatenate([m for m, _ in section(V, F, z)]); m = np.abs(mids[:, 0] - x) < half
    return (mids[m, 1].min() + mids[m, 1].max()) / 2

# ── weights ──────────────────────────────────────────────────────────────────────────────────────────────────────────
def seg_dist(X, a, b):
    ab = b - a; t = np.clip(((X - a) @ ab) / max(ab @ ab, 1e-12), 0, 1); return np.linalg.norm(X - (a + t[:, None] * ab), axis=1)

def exits(O, D, T, N):
    """Where each ray (origin O inside the body, direction D) first leaves the surface: distance and triangle (inf, -1
    when it hits nothing, or first enters: it started outside). Of two surfaces within a millimetre (a glove pressed
    against the shorts, each closed by its own cap) the one it leaves through."""
    e1 = T[:, 1] - T[:, 0]; e2 = T[:, 2] - T[:, 0]; tt = np.full(len(O), np.inf); ff = np.full(len(O), -1)
    for c in range(0, len(O), 48):
        d = D[c:c + 48, None]; p = np.cross(d, e2[None]); det = (e1[None] * p).sum(-1); ok = np.abs(det) > 1e-14
        inv = np.where(ok, 1 / np.where(ok, det, 1), 0); s = O[c:c + 48, None] - T[None, :, 0]
        u = (s * p).sum(-1) * inv; q = np.cross(s, e1[None]); v = (d * q).sum(-1) * inv; t = (e2[None] * q).sum(-1) * inv
        hit = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-6); t = np.where(hit, t, np.inf)
        first = t.min(1); out = (N[None] * d).sum(-1) > 0
        cand = hit & (t <= first[:, None] + 1e-3) & out; te = np.where(cand, t, np.inf); k = te.argmin(1); good = np.isfinite(te.min(1))
        tt[c:c + 48] = np.where(good, te[np.arange(len(k)), k], np.inf); ff[c:c + 48] = np.where(good, k, -1)
    return tt, ff

def cotan(V, F):
    """The cotangent Laplacian (negative weights clamped to keep the weights within 0..1) and the lumped vertex areas."""
    n = len(V); I = []; Jx = []; W = []
    A2 = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1)
    for i, j, k in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        a = V[F[:, i]] - V[F[:, k]]; b = V[F[:, j]] - V[F[:, k]]
        ct = (a * b).sum(1) / np.maximum(np.linalg.norm(np.cross(a, b), axis=1), 1e-12)
        I += [F[:, i], F[:, j]]; Jx += [F[:, j], F[:, i]]; W += [np.clip(ct, 1e-3, 1e3) / 2] * 2
    Wm = sp.coo_matrix((np.concatenate(W), (np.concatenate(I), np.concatenate(Jx))), (n, n)).tocsr()
    L = sp.diags(np.asarray(Wm.sum(1)).ravel()) - Wm
    M = np.zeros(n); [np.add.at(M, F[:, k], A2 / 6) for k in range(3)]
    return L.tocsc(), M

# how far along a collarbone its pull reaches: short of the shoulder joint, so that the deltoid's ball goes with the
# arm (with the whole collarbone the ball stayed on the trunk and folded under the raised arm)
REACH = 0.55

# how sharply the weights change from bone to bone: the heat's strength (Pinocchio's c). At 1 the trunk's weights
# spread as far as it is thick (an upper arm still moved the middle of the back by a fifth) and over more bones than
# the four kept (up to half the weight cut off); at 10 at most a tenth is cut off and the joints still bend smoothly
HEAT = 10.0

# ── rest pose, bind, posing ──────────────────────────────────────────────────────────────────────────────────────────
three = lambda p: np.array([p[0], p[2], -p[1]])

def towards(d):
    """The least rotation turning straight down (-Y) onto the direction d."""
    a = np.array([0, -1.0, 0]); d = d / np.linalg.norm(d); v = np.cross(a, d); c = a @ d
    if np.linalg.norm(v) < 1e-9: return np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)

def euler_xyz(R):
    """three.js Euler 'XYZ' angles of a rotation matrix."""
    y = np.arcsin(np.clip(R[0, 2], -1, 1))
    if abs(R[0, 2]) < 0.9999999: x = np.arctan2(-R[1, 2], R[2, 2]); z = np.arctan2(-R[0, 1], R[0, 0])
    else: x = np.arctan2(R[2, 1], R[1, 1]); z = 0.0
    return np.array([x, y, z])

def from_euler(a):
    x, y, z = a; cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rx @ Ry @ Rz

def skeleton(J):
    """Rest pose (three.js coordinates, limbs straight down, the hips raised by `lift` so that the feet stay where they
    are), and the bind rotations (Euler XYZ, local) that bring the limbs into the statue's pose."""
    Q = {k: three(v) for k, v in J.items()}; ln = lambda a, b: float(np.linalg.norm(Q[a] - Q[b]))
    legs = [ln('thigh' + s, 'shin' + s) + ln('shin' + s, 'foot' + s) for s in 'LR']
    ankle = (Q['footL'][1] + Q['footR'][1]) / 2; hip_y = ankle + float(np.mean(legs)); lift = hip_y - (Q['thighL'][1] + Q['thighR'][1]) / 2
    up = np.array([0, lift, 0]); ref = {'root': np.zeros(3)}
    for b in ('hips', 'abd', 'spine2', 'chest', 'neck', 'head', 'clavL', 'clavR', 'upperL', 'upperR', 'thighL', 'thighR'): ref[b] = Q[b] + up
    for s in 'LR':
        ref['fore' + s] = ref['upper' + s] - [0, ln('upper' + s, 'fore' + s), 0]; ref['hand' + s] = ref['fore' + s] - [0, ln('fore' + s, 'hand' + s), 0]
        ref['shin' + s] = ref['thigh' + s] - [0, ln('thigh' + s, 'shin' + s), 0]; ref['foot' + s] = ref['shin' + s] - [0, ln('shin' + s, 'foot' + s), 0]
        ref['toe' + s] = ref['foot' + s] + (Q['toe' + s] - Q['foot' + s])     # (the foot keeps the statue's turn in the rest pose)
    W = {b: np.eye(3) for b in BONES}
    for s in 'LR':
        for b in ('upper', 'fore', 'hand', 'thigh', 'shin'): W[b + s] = towards(Q[END[b + s]] - Q[b + s])
    bind = {b: euler_xyz(W[PARENT[b]].T @ W[b]) for b in BONES if b != 'root' and not np.allclose(W[PARENT[b]].T @ W[b], np.eye(3))}
    return ref, bind, lift

def world(ref, rots, hips_dy=0.0, move=None):
    """Forward kinematics: each bone's world rotation and position from local rotations (Euler XYZ, or a matrix) about the
    rest pose; the hips raised by `hips_dy` and moved by `move` (a clip's frames: tools/motion)."""
    R = {}; P = {}
    for b in BONES:
        loc = (from_euler(rots[b]) if np.ndim(rots[b]) == 1 else np.asarray(rots[b])) if b in rots else np.eye(3)
        off = ref[b] - (ref[PARENT[b]] if b != 'root' else 0)
        if b == 'hips': off = off + [0, hips_dy, 0] + (0 if move is None else np.asarray(move))
        if b == 'root': R[b], P[b] = loc, off
        else: p = PARENT[b]; R[b] = R[p] @ loc; P[b] = P[p] + R[p] @ off
    return R, P

def pose(V3, idx, w, ref, bind, lift, rots, move=None):
    """Linear blend skinning: the vertices (three.js coordinates, in the statue's pose) moved into a pose."""
    Rb, Pb = world(ref, bind, -lift); Rp, Pp = world(ref, rots, 0.0, move)
    out = np.zeros_like(V3)
    for k in range(idx.shape[1]):
        for bi in np.unique(idx[:, k]):
            m = idx[:, k] == bi; b = BONES[bi]; X = (V3[m] - Pb[b]) @ Rb[b]          # (into the bone's frame)
            out[m] += w[m, k, None] * (X @ Rp[b].T + Pp[b])
    return out

def ball(X):
    """A ball through the points X: its middle and radius (least squares)."""
    A = np.c_[2 * X, np.ones(len(X))]; s = np.linalg.lstsq(A, (X ** 2).sum(1), rcond=None)[0]; return s[:3], float(np.sqrt(s[3] + s[:3] @ s[:3]))

# (the chest's turn split 0.4 : 0.6 between spine2 and chest, its lean and bend to the side evenly, as pixel-boxer's
# animator does: anim/animator.mjs trunk)
POSES = dict(
    rest={},
    guard=dict(thighL=[-0.55, 0, 0.1], shinL=[0.7, 0, 0], thighR=[-0.15, 0, -0.12], shinR=[0.5, 0, 0], abd=[0.12, -0.35, 0], spine2=[0.05, -0.1, 0], chest=[0.05, -0.15, 0],
               upperL=[-1.15, 0, 0.35], foreL=[-2.0, 0, 0], upperR=[-0.85, 0, -0.45], foreR=[-2.25, 0, 0]),
    straight=dict(thighL=[-0.5, 0, 0.1], shinL=[0.55, 0, 0], thighR=[0.25, 0, -0.1], shinR=[0.35, 0, 0], abd=[0.15, 0.45, 0], spine2=[0.06, 0.2, 0], chest=[0.06, 0.3, 0],
                  upperL=[-1.0, 0, 0.4], foreL=[-2.1, 0, 0], upperR=[-1.55, 0, -0.1], foreR=[-0.1, 0, 0]),
    crouch=dict(thighL=[-1.0, 0, 0.15], shinL=[1.5, 0, 0], footL=[-0.5, 0, 0], thighR=[-1.0, 0, -0.15], shinR=[1.5, 0, 0], footR=[-0.5, 0, 0],
                abd=[0.25, 0, 0], spine2=[0.075, 0, 0], chest=[0.075, 0, 0], neck=[-0.2, 0, 0], head=[-0.15, 0, 0],
                upperL=[-1.2, 0, 0.3], foreL=[-2.2, 0, 0], upperR=[-1.2, 0, -0.3], foreR=[-2.2, 0, 0]),
    # the waist (abd: pixel-boxer's Spine1) turning like a disc under the chest, the pelvis still
    twist=dict(abd=[0, 0.45, 0], spine2=[0, 0.12, 0], chest=[0, 0.18, 0]),
    # on the balls of the feet: the heels up, the toes flat
    tiptoe=dict(footL=[0.55, 0, 0], toeL=[-0.55, 0, 0], footR=[0.55, 0, 0], toeR=[-0.55, 0, 0]),
    reach=dict(upperL=[0, 0, 1.45], upperR=[-2.6, 0, -0.2], foreR=[-0.3, 0, 0], clavL=[0, 0, 0.25], clavR=[0, 0, -0.2],
               head=[0.2, 0.5, 0], neck=[0, 0.3, 0], spine2=[0, 0, 0.075], chest=[0, 0, 0.075], thighL=[0, 0, 0.5], footL=[0, 0, -0.5]),
)
