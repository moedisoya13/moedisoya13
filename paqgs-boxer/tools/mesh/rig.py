"""The skeleton (root and pixel-boxer's 22 joints: SOMA) set into each mesh, skin weights over its surface, and the mesh
posed with them:
  python3 -I tools/mesh/rig.py <infighter|outboxer> [out]  ->  <out>/rig_<name>.json (joints, rest pose, bind rotations)
                                                              <out>/rig_<name>.jpg (posed renders) and rig_<name>_weights.jpg
Coordinates are the figure's (x its left, y back, z up, metres) until the rest pose, which is three.js's (x, z, -y).
The rest pose has the limbs hanging straight down; `bind` turns them into the statue's pose, as in tools/build.py."""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2, scipy.sparse as sp
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.sparse.linalg import splu
from figure import vnormals, raster, surface, texcol, Cam, shade
from project import mesh_points

# the joints of pixel-boxer's skeleton (src/rig/skeleton.mjs: a subset of SOMA's), one for one, and a root under them;
# abd is its Spine1, the waist that turns like a disc between the pelvis and the chest
BONES = ['root', 'hips', 'abd', 'spine2', 'chest', 'neck', 'head', 'clavL', 'upperL', 'foreL', 'handL', 'clavR', 'upperR', 'foreR', 'handR',
         'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR']
PARENT = dict(hips='root', abd='hips', spine2='abd', chest='spine2', neck='chest', head='neck', clavL='chest', upperL='clavL',
              foreL='upperL', handL='foreL', clavR='chest', upperR='clavR', foreR='upperR', handR='foreR', thighL='hips',
              shinL='thighL', footL='shinL', toeL='footL', thighR='hips', shinR='thighR', footR='shinR', toeR='footR')
SOMA = dict(hips='Hips', abd='Spine1', spine2='Spine2', chest='Chest', neck='Neck1', head='Head',
            **{b + s: side + n for s, side in (('L', 'Left'), ('R', 'Right'))
               for b, n in (('clav', 'Shoulder'), ('upper', 'Arm'), ('fore', 'ForeArm'), ('hand', 'Hand'),
                            ('thigh', 'Leg'), ('shin', 'Shin'), ('foot', 'Foot'), ('toe', 'ToeBase'))})
# where each bone's segment ends (a joint, or an end point: the crown, a glove's middle, the shoe's tip)
END = dict(hips='abd', abd='spine2', spine2='chest', chest='neck', neck='head', head='top', clavL='upperL', upperL='foreL',
           foreL='handL', handL='gloveL', clavR='upperR', upperR='foreR', foreR='handR', handR='gloveR', thighL='shinL',
           shinL='footL', footL='toeL', toeL='tipL', thighR='shinR', shinR='footR', footR='toeR', toeR='tipR')

# heights (m) read on the meshes (renders with a 2 cm grid, horizontal sections): knee, elbow and wrist where the limb
# is narrowest, the shoulder in the middle of the deltoid's ball (`shx` out from the middle) a hand's breadth above the
# armpit, the neck where it leaves the trapezius. The hip joints follow the body's proportions, not the shorts: a thigh
# about as long as the shin, below the navel (the shorts' crotch hangs far lower). (R, L) where the sides differ.
# The head turns about a point between the ears, a little below them (from the face's landmarks). The waist (abd) is
# where the trunk is narrowest; spine2 halfway from it to the chest, as in pixel-boxer's skeleton. Across, the paired
# joints and the trunk's sit about the middle of the body at their height (halfway between its sides: the outboxer's
# pelvis is 13 mm to his left of his knees' middle, the infighter as a whole 6 mm to his right).
LEVELS = dict(
    infighter=dict(ankle=0.11, knee=0.60, hip=1.03, hipx=0.105, hips=1.07, abd=1.20, spine2=1.265, chest=1.33, neck=1.55,
                   shoulder=1.44, shx=0.25, elbow=1.22, wrist=1.00, glove=0.86),
    outboxer=dict(ankle=0.11, knee=0.645, hip=1.11, hipx=0.10, hips=1.15, abd=1.30, spine2=1.375, chest=1.45, neck=1.65,
                  shoulder=1.53, shx=0.23, elbow=(1.265, 1.29), wrist=(0.98, 1.00), glove=0.86))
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

def joints(name, V, F, P3=None):
    """The joints and end points in the figure's coordinates, in the statue's pose."""
    L = LEVELS[name]; side = lambda v, s: v[0 if s == 'R' else 1] if isinstance(v, tuple) else v; J = {}
    for b in ('hips', 'abd', 'spine2', 'chest', 'neck'):
        x = middle(V, F, L[b]); J[b] = np.array([x, depth_mid(V, F, L[b], x), L[b]])
    mh, ms = middle(V, F, L['hip']), middle(V, F, L['shoulder'])
    P3 = mesh_points(name, V, F) if P3 is None else P3
    ears = (P3['earL'] + P3['earR']) / 2; J['head'] = ears + [0, 0.005, -0.025]; J['top'] = np.array([J['head'][0], J['head'][1], V[:, 2].max() - 0.02])
    for s, sg in (('L', 1), ('R', -1)):
        # legs: knee in its outline, ankle on the line from the knee through the sock's middle
        knee = centre(V, F, L['knee'], (sg * 0.15, 0.05)); sock = centre(V, F, 0.25, (knee[0], knee[1]))
        t = (L['ankle'] - knee[2]) / (sock[2] - knee[2]); ank = knee + (sock - knee) * t
        hx = mh + sg * L['hipx']; hip = np.array([hx, depth_mid(V, F, L['hip'], hx), L['hip']])
        foot = V[(np.abs(V[:, 0] - ank[0]) < 0.08) & (V[:, 2] < 0.08)]; heel, tip = foot[:, 1].max(), foot[:, 1].min()
        toe = shoe_at(V, F, heel + TOE * (tip - heel), ank[0]); end = shoe_at(V, F, tip + 0.03, toe[0])
        J['thigh' + s], J['shin' + s], J['foot' + s], J['toe' + s], J['tip' + s] = hip, knee, ank, toe, end
        # arms
        sx = ms + sg * L['shx']; sh = np.array([sx, depth_mid(V, F, L['shoulder'], sx), L['shoulder']])
        el = centre(V, F, side(L['elbow'], s), (sg * 0.3, 0.03)); wr = centre(V, F, side(L['wrist'], s), (el[0], el[1]))
        gl = centre(V, F, side(L['glove'], s), (wr[0], wr[1]))
        J['clav' + s] = np.array([ms + (sh[0] - ms) * 0.14, sh[1], sh[2] + 0.025]); J['upper' + s], J['fore' + s], J['hand' + s], J['glove' + s] = sh, el, wr, gl
    return {k: np.asarray(v, float) for k, v in J.items()}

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

def labels(V, F, J, P3):
    """Which bone each vertex belongs to: the nearest along the surface from where the bone's own rays leave the body
    (rays square to the bone from along it; a leaving point counts only where that bone is the nearest in a straight
    line), so that a glove resting on the shorts or an arm hanging by the side does not take the other's bone. Above the
    jaw and the back of the skull: the head. Also each vertex's distance from each bone (straight)."""
    bones = BONES[1:]; seg = {b: (J[b], J[END[b]]) for b in bones}; n = len(V)
    for s in 'LR': seg['clav' + s] = (J['clav' + s], J['clav' + s] + REACH * (J['upper' + s] - J['clav' + s]))
    T = V[F]; Nf = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); Nf /= np.maximum(np.linalg.norm(Nf, axis=1, keepdims=True), 1e-15)
    Dall = np.stack([seg_dist(V, *seg[b]) for b in bones], 1)
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); ew = np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1)
    G = np.full((n, len(bones)), np.inf)
    for bi, b in enumerate(bones):
        a, c = seg[b]; ax = (c - a) / np.linalg.norm(c - a); u = np.cross(ax, [0.3, 0.2, 1.0]); u /= np.linalg.norm(u); w = np.cross(ax, u)
        ang = np.linspace(0, 2 * np.pi, 24, endpoint=False); dirs = np.cos(ang)[:, None] * u + np.sin(ang)[:, None] * w
        ends = b in ('head', 'handL', 'handR', 'toeL', 'toeR')
        ts = np.linspace(0.05, 1.0 if ends else 0.95, 9); O = np.repeat(a + ts[:, None] * (c - a), len(dirs), 0); D = np.tile(dirs, (len(ts), 1))
        if ends: O = np.vstack([O, np.repeat(c[None], 13, 0)]); D = np.vstack([D, ax, *(ax * 0.6 + dirs[::2] * 0.8)])
        D = D / np.linalg.norm(D, axis=1, keepdims=True)
        near = seg_dist(T.reshape(-1, 3), a, c).reshape(-1, 3).min(1) < 0.45; idx = np.nonzero(near)[0]
        t, f = exits(O, D, T[idx], Nf[idx]); hit = f >= 0; X = O[hit] + D[hit] * t[hit, None]
        own = np.argmin(np.stack([seg_dist(X, *seg[k]) for k in bones], 1), 1) == bi
        sv = np.unique(F[idx[f[hit][own]]].ravel())
        # the nearest along the surface, from a source joined to the bone's leaving points by their distance from it
        src = n; rows = np.concatenate([e[:, 0], e[:, 1], np.full(len(sv), src)]); cols = np.concatenate([e[:, 1], e[:, 0], sv])
        g = sp.coo_matrix((np.concatenate([ew, ew, Dall[sv, bi] + 1e-6]), (rows, cols)), (n + 1, n + 1)).tocsr()
        G[:, bi] = dijkstra(g, indices=src)[:n]
    lab = np.argmin(G, 1); lost = ~np.isfinite(G.min(1)); lab[lost] = np.argmin(Dall[lost], 1)
    lab[V[:, 2] > jawline(V, P3)] = bones.index('head')
    return lab, Dall

# how sharply the weights change from bone to bone: the heat's strength (Pinocchio's c). At 1 the trunk's weights
# spread as far as it is thick (an upper arm still moved the middle of the back by a fifth) and over more bones than
# the four kept (up to half the weight cut off); at 10 at most a tenth is cut off and the joints still bend smoothly
HEAT = 10.0

def weights(V, F, J, P3, keep=4, heat=None):
    """Skin weights by heat diffusion over the surface (as Pinocchio): each vertex is heated by the bone it belongs to
    (labels), by 1/d^2 for its distance d from it, and the heat spreads over the surface (cotangent Laplacian). The
    head above its lower edge is held at the head's alone, in the solve, so that the neck blends into it smoothly.
    At most `keep` bones a vertex."""
    heat = HEAT if heat is None else heat; bones = BONES[1:]; n = len(V)
    lab, Dall = labels(V, F, J, P3); d = Dall[np.arange(n), lab]; L, M = cotan(V, F); H = heat / np.maximum(d, 0.01) ** 2
    held = V[:, 2] > jawline(V, P3) + 0.01; H[held] = 1e9 / np.maximum(M[held], 1e-12)
    A = splu((L + sp.diags(M * H)).tocsc()); Wt = np.zeros((n, len(bones)))
    for bi in range(len(bones)):
        rhs = M * H * (lab == bi)
        if rhs.any(): Wt[:, bi] = A.solve(rhs)
    Wt = np.clip(Wt, 0, 1); top = np.argsort(-Wt, 1)[:, :keep]; w = np.take_along_axis(Wt, top, 1); w /= w.sum(1, keepdims=True)
    return top + 1, w.astype(np.float32), lab + 1      # (indices into BONES)

def jawline(X, P3):
    """Height of the head's lower edge over each point: from the chin rising to 2.5 cm below the ears, level behind them."""
    c = P3['chin']; ears = (P3['earL'] + P3['earR']) / 2; lobe = ears[2] - 0.025
    t = np.clip((X[:, 1] - c[1]) / max(ears[1] - c[1], 1e-3), 0, 1)
    return c[2] - 0.005 + t * (lobe - c[2] + 0.005)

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

def shape(V, idx, w, J, skel):
    """What the runtime needs of the surface to stand and to guard (the rest pose, three.js axes): how high the lowest
    point of each shoe is (`sole`: the statues' soles are not flat on the floor to better than a centimetre or two), and
    the head and the gloves as balls in their bones' own frames (`balls`: bone, middle from its joint, radius)."""
    ref, bind, lift = skel; Rb, Pb = world(ref, bind, -lift); bi = {b: i for i, b in enumerate(BONES)}; V3 = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)
    sole = {s: round(float(V3[(w * np.isin(idx, [bi['foot' + s], bi['toe' + s]])).sum(1) > 0.5, 1].min()), 5) for s in 'LR'}; balls = {}
    for key, b in (('head', 'head'), ('gloveL', 'handL'), ('gloveR', 'handR')):
        X = V3[(w * (idx == bi[b])).sum(1) > 0.9]
        if key == 'head': X = X[X[:, 1] > three(J['head'])[1]]                # (the skull: above the joint between the ears)
        c, r = ball(X); balls[key] = dict(bone=b, c=np.round((c - Pb[b]) @ Rb[b], 5).tolist(), r=round(r, 5))
    return dict(sole=sole, balls=balls)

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

# ── renders ──────────────────────────────────────────────────────────────────────────────────────────────────────────
def view(Vp, F, colour, yaw, w=300, h=560, span=2.25, N=None):
    """Orthographic, from the floor up `span` m; colour(tid, bc) gives the pixels' colours."""
    zc = span / 2 - 0.02; cam = Cam(np.deg2rad(yaw), 0.0, [np.median(Vp[:, 0]), np.median(Vp[:, 1]), zc], h / span, w, h)
    zb, tid, bc = raster(Vp, F, cam); m = tid >= 0; img = np.full((h, w, 3), 70, np.uint8); col = colour(tid, bc, m)
    if N is not None:
        n = surface(Vp, F, tid, bc, vnormals(Vp, F))[m]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        col = col * (0.55 + 0.45 * shade(n, cam)[:, None])
    img[m] = np.clip(col, 0, 255).astype(np.uint8); return img

if __name__ == '__main__':
    import paint
    name = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else '.'; os.makedirs(out, exist_ok=True)
    M = paint.build(name); match = paint.colour_match(M); V, F, UV, tex = M['V'], M['F'], M['UV'], M['tex']
    J = joints(name, V, F, M['P3']); idx, w, lab = weights(V, F, J, M['P3']); ref, bind, lift = skeleton(J)
    print('  joints', {k: np.round(v, 3).tolist() for k, v in J.items()})
    print('  lift', round(lift, 3), 'bind', {k: np.round(v, 3).tolist() for k, v in bind.items()})
    json.dump(dict(bones=BONES, parent=PARENT, joints={k: np.round(v, 4).tolist() for k, v in J.items()},
                   ref={k: np.round(v, 4).tolist() for k, v in ref.items()}, bind={k: np.round(v, 4).tolist() for k, v in bind.items()},
                   lift=round(float(lift), 4)), open(os.path.join(out, f'rig_{name}.json'), 'w'), indent=1)
    N = M['N']
    def painted(tid, bc, m):
        """Coloured where the pixel's point is in the statue's pose: the head painted from the drawings (paint.py, which
        is for the head alone: its hair test takes the outboxer's grey shorts for curls), the body the mesh's own
        colours (its paint is the next step), blended over the neck."""
        X = surface(V, F, tid, bc, V)[m]; n = surface(V, F, tid, bc, N)[m]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        base = texcol(surface(V, F, tid, bc, UV), tex)[m].astype(np.float32); col = base.copy(); hd = X[:, 2] > M['chin'] - 0.12
        t = paint.sstep(M['chin'] - 0.12, M['chin'] - 0.07, X[hd, 2])[:, None]
        col[hd] = t * paint.paint(M, X[hd], n[hd], base[hd], match)[0] + (1 - t) * base[hd]; return col
    V3 = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1); rows = []
    for pn in ['sheet'] + list(POSES):
        Q = V3 if pn == 'sheet' else pose(V3, idx, w, ref, bind, lift, POSES[pn]); Vp = np.stack([Q[:, 0], -Q[:, 2], Q[:, 1]], 1); Vp[:, 2] -= Vp[:, 2].min()
        tiles = []
        for yaw in (0, 45, 90, 180):
            img = view(Vp, F, painted, yaw); cv2.putText(img, f'{pn} {yaw}', (4, 14), 0, 0.45, (255, 255, 255), 1); tiles.append(img)
        tiles.append(view(Vp, F, lambda t, b, m: np.full((m.sum(), 3), 200.0), 30, N=True))
        rows.append(np.hstack(tiles)); print('  posed', pn)
    cv2.imwrite(os.path.join(out, f'rig_{name}.jpg'), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
    # the weights: each bone a colour (BGR; the trunk red to violet, the left limbs greens, the right ones blues and
    # violets, darker down the limb), mixed by weight; and the joints
    PAL = dict(root=[0, 0, 0], hips=[60, 60, 200], abd=[60, 160, 230], spine2=[40, 110, 150], chest=[60, 220, 220], neck=[160, 60, 200],
               head=[220, 120, 255], clavL=[40, 140, 40], upperL=[60, 220, 60], foreL=[140, 255, 140], handL=[30, 90, 30],
               clavR=[140, 40, 40], upperR=[230, 80, 80], foreR=[255, 160, 160], handR=[110, 30, 30], thighL=[200, 140, 40],
               shinL=[255, 200, 90], footL=[150, 100, 20], toeL=[90, 255, 255], thighR=[120, 40, 160], shinR=[200, 120, 240],
               footR=[80, 20, 110], toeR=[255, 90, 255])
    pal = np.array([PAL[b] for b in BONES], np.float32)
    Cv = (pal[idx] * w[..., None]).sum(1)
    tiles = []
    for yaw in (0, 90, 180, 270):
        img = view(V, F, lambda t, b, m: surface(V, F, t, b, Cv)[m], yaw, N=True)
        cam = Cam(np.deg2rad(yaw), 0.0, [np.median(V[:, 0]), np.median(V[:, 1]), 2.25 / 2 - 0.02], 560 / 2.25, 300, 560)
        for k, p in J.items():
            (u, v), _ = cam.project(p); cv2.circle(img, (int(u), int(v)), 3, (0, 0, 0), -1); cv2.circle(img, (int(u), int(v)), 2, (255, 255, 255), -1)
        tiles.append(img)
    cv2.imwrite(os.path.join(out, f'rig_{name}_weights.jpg'), np.hstack(tiles), [cv2.IMWRITE_JPEG_QUALITY, 90])
