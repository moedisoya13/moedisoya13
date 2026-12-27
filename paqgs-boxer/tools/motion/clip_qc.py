"""A baked clip (tools/motion/bake.mjs) held to the ground and to the body's weight, frame by frame:
  python3 -I tools/motion/clip_qc.py <name> <clip.json> <source clip.json | -> <out> [tag]
    ->  <out>/clip_<name>_<tag>.json   every frame's numbers and the summary
        <out>/clip_<name>_<tag>.jpg    frames of it (front, side, the floor from above) and the numbers over time
The mesh is skinned into every frame (tools/mesh/rig.py; a fighter with a card in tools/characters, built from one
T-pose mesh: tools/mesh/model.py, with its deform bones and the fist as the runtime makes them), so the feet are the
shoes' own soles, and the weight is each bone's mass at its middle (the model's meta: tools/mesh/mass.py · model.py),
which follows the skinning exactly.
  feet     the lowest point of each shoe while the source's foot is planted (its ball on the floor): on the floor, not
           under it; and how far the ball of a planted foot moves over the floor
  weight   the centre of mass over the floor against the soles that are down: how far inside their hull (negative:
           outside). A foot is down as pixel-boxer's audit has it (src/audit.mjs: unless the ankle is over 13 cm and
           the ball over 6 cm, at the source's size; so a foot a little off the floor in a bounce still counts), and
           its rule is kept: outside held over 0.3 s is a man who would topple. `strict` is the same against only
           what is within 2 cm of the floor
  carried  the same for where the centre is carried to by its speed (centre + velocity * sqrt(height / g)): outside
           the feet, a step is needed to stop
  speed    how fast the centre moves over the floor, and how hard it is pushed (its acceleration as a share of g: over
           about 1, no shoe grips that hard). Frames held still by a blow (pixel-boxer stops the clock) are left out
  gloves   how far each glove is into the head, and into the other glove (balls fitted to the mesh's own)
and the source's own frames by the same measures (its Dempster shares, its soles and balls as its audit has them).
A clip written in the fighters' own grammar (tools/motion/author.mjs) has no source: `-` in its place. Its feet are
down and planted as it says itself (`down` in every frame: a foot that pivots turns on its ball and stays down, a foot
that steps is off the floor and carries nothing), and nothing holds its clock. For it one more measure:
  pushed   where the floor must push him for his centre to move as it does (centre - acceleration * height / g: the
           pendulum's law, src/motion.ts `carry`): inside the soles that are down, the floor can do it; outside, he
           would tip. And how far that point is from where the clip says the floor pushes (`press`)
The rules, and the exit code 1 when one is broken (`broken` in the summary):
  any clip       he does not topple (outside the feet for at most TOPPLE frames, 0.3 s)
  a written one  also: a foot that is down has its sole on the floor (within TOL), the centre is never pushed harder than
                 1 g, and the floor always pushes from inside the soles that are down
A clip taken over from pixel-boxer keeps that game's speeds, over 1 g; that is written down, not judged."""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'mesh'))
import numpy as np, cv2
from scipy.spatial import ConvexHull
from scipy.signal import savgol_filter
import rig
from figure import figure, Cam, raster, surface, vnormals, shade
from project import mesh_points

G = 9.81
TOL = 0.02          # a sole's point this near the floor is on it (the statues' soles are not flat to better: mass.py)
TOPPLE = 18         # frames (0.3 s) outside the feet that pixel-boxer's audit calls toppling
th = lambda P: np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)             # figure -> three.js axes

CARDS = os.path.join(HERE, '..', 'characters')

def load(name, cache):
    """The mesh, its skin and its skeleton (kept in `cache` between runs), and the masses the runtime reads. `own`: each
    skin weight's control bone (a deform bone's is the one it belongs to)."""
    meta = json.load(open(os.path.join(HERE, '..', '..', 'public', 'splats', f'splats_{name}.json')))
    if os.path.exists(os.path.join(CARDS, f'{name}.json')):
        import model
        M = model.build(name, cache); fold = np.array([rig.BONES.index(model.FOLD.get(b, b)) for b in model.ALL])
        return dict(name=name, V=M['V'], F=M['F'], idx=M['idx'], own=fold[M['idx']], w=M['w'], J=M['J'], skel=M['skel'], mass=meta['mass'], model=model)
    at = os.path.join(cache, f'rigcache_{name}.npz')
    if os.path.exists(at): Z = np.load(at, allow_pickle=True); V, F, idx, w, J = Z['V'], Z['F'], Z['idx'], Z['w'], Z['J'].item()
    else:
        V, F, UV, tex, O = figure(name, origin=True); P3 = mesh_points(name, V, F); J = rig.joints(name, V, F, P3)
        idx, w, lab = rig.weights(V, F, J, P3); np.savez(at, V=V, F=F, idx=idx, w=w, J=np.array(J, object))
    return dict(name=name, V=V, F=F, idx=idx, own=idx, w=w, J=J, skel=rig.skeleton(J), mass=meta['mass'], model=None)

def qmat(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def frames(M, clip):
    """Every frame: the skinned mesh, each bone's rotation and place, each bone's middle (all in three.js axes, metres)."""
    ref, bind, lift = M['skel']; V3 = th(M['V']); out = []; md = M['model']
    for f in clip['frames']:
        rots = {b: qmat(q) for b, q in zip(clip['bones'], f['q'])}
        if md: R, P = md.world(ref, rots, bind, f['move']); V = md.pose(V3, M['idx'], M['w'], M['skel'], rots, f['move'])
        else: R, P = rig.world(ref, rots, 0.0, f['move']); V = rig.pose(V3, M['idx'], M['w'], ref, bind, lift, rots, f['move'])
        out.append(dict(V=V, R=R, P=P,
                        mid={b: R[b] @ np.array(m['com']) + P[b] for b, m in M['mass']['bones'].items()}))
    return out

def inside(pts, c):
    """How far inside the hull of the floor points `pts` (n, 2) the point c is (negative: outside), and the hull."""
    if len(pts) < 3: return None, None
    try: hull = ConvexHull(pts)
    except Exception: return None, None
    eq = hull.equations; return float((-(eq[:, :2] @ c + eq[:, 2])).min()), pts[hull.vertices]

def runs(bad):
    """The longest run of frames that are `bad`."""
    best = n = 0
    for b in bad: n = n + 1 if b else 0; best = max(best, n)
    return best

def moving(c, held, dt):
    """The velocity and acceleration of the points c (frames first) with the held frames taken out of the clock (each
    held frame is given what the frame before it has)."""
    live = np.nonzero(~held)[0]; v = np.zeros_like(c); a = np.zeros_like(c)
    v[live] = savgol_filter(c[live], 7, 3, deriv=1, delta=dt, axis=0, mode='interp'); a[live] = savgol_filter(c[live], 7, 3, deriv=2, delta=dt, axis=0, mode='interp')
    for i in np.nonzero(held)[0]: v[i], a[i] = v[i - 1], a[i - 1]
    return v, a

def ball(X):
    """A ball through the points X: its middle and radius (least squares)."""
    A = np.c_[2 * X, np.ones(len(X))]; s = np.linalg.lstsq(A, (X ** 2).sum(1), rcond=None)[0]; return s[:3], float(np.sqrt(s[3] + s[:3] @ s[:3]))

def balls(M):
    """The head and the gloves as balls, each in its bone's own frame (the rest pose's, three.js axes; a model's hand
    as the fist it always is in a clip)."""
    ref, bind, lift = M['skel']; bi = {b: i for i, b in enumerate(rig.BONES)}; out = {}; md = M['model']
    if md: V3 = md.pose(th(M['V']), M['idx'], M['w'], M['skel'], bind); Rb, Pb = md.world(ref, bind, bind)
    else: V3 = th(M['V']); Rb, Pb = rig.world(ref, bind, -lift)
    for key, b in (('head', 'head'), ('gloveL', 'handL'), ('gloveR', 'handR')):
        wt = (M['w'] * (M['own'] == bi[b])).sum(1); X = V3[wt > 0.9]
        if key == 'head': X = X[X[:, 1] > Pb['head'][1]]                     # (the skull: above the joint between the ears)
        c, r = ball(X); out[key] = (b, (c - Pb[b]) @ Rb[b], r)
    return out

def source(clip):
    """pixel-boxer's own frames by the same measures: its centre (its shares of the mass), its feet as its audit has them
    (down unless the ankle is over 13 cm and the ball over 6 cm; a sole 27 cm by 10 cm), in its own size."""
    F = clip['frames']; n = len(F); dt = 1 / clip['fps']; c = np.array([f['com'] for f in F]); rows = []
    held = np.r_[False, [F[i]['p'] == F[i - 1]['p'] for i in range(1, n)]]; v, a = moving(c, held, dt); rd = clip['radius']
    for i, f in enumerate(F):
        pts = []; down = {}; planted = {}
        for s, S in (('L', 'Left'), ('R', 'Right')):
            heel, toe = np.array(f['p'][S + 'Foot']), np.array(f['p'][S + 'ToeBase']); down[s] = bool(not (heel[1] > 0.13 and toe[1] > 0.06))
            planted[s] = bool(toe[1] < clip['tpose'][S + 'ToeBase'][1] + 0.005)
            if not down[s]: continue
            d = np.array([toe[0] - heel[0], toe[2] - heel[2]]); d /= np.linalg.norm(d); nrm = np.array([-d[1], d[0]])
            pts += [heel[[0, 2]] + d * al + nrm * ac for al, ac in ((-0.07, 0.05), (-0.07, -0.05), (0.2, 0.05), (0.2, -0.05))]
        pts = np.array(pts).reshape(-1, 2); w0 = np.sqrt(c[i, 1] / G); B = {k: np.array(x) for k, x in f['balls'].items()}
        rows.append(dict(down=down, planted=planted, held=bool(held[i]), com=c[i], margin=inside(pts, c[i, [0, 2]])[0], carried=inside(pts, c[i, [0, 2]] + v[i, [0, 2]] * w0)[0],
                         speed=float(np.hypot(*v[i, [0, 2]])), push=float(np.hypot(*a[i, [0, 2]]) / G),
                         into={'gloveL': rd['head'] + rd['glove'] - np.linalg.norm(B['gloveL'] - B['head']), 'gloveR': rd['head'] + rd['glove'] - np.linalg.norm(B['gloveR'] - B['head']),
                               'gloves': 2 * rd['glove'] - np.linalg.norm(B['gloveL'] - B['gloveR'])}))
    return rows

def measure(M, clip, src):
    FR = frames(M, clip); n = len(FR); dt = 1 / clip['fps']; k = clip['scale']; B = M['mass']['bones']; kg = np.array([B[b]['kg'] for b in B])
    mids = np.array([[fr['mid'][b] for b in B] for fr in FR]); com = (mids * kg[None, :, None]).sum(1) / kg.sum()
    held = np.array([r['held'] for r in src]); v, a = moving(com, held, dt); BL = balls(M)
    # each shoe: the vertices that are the foot's and the toes' (by their weights)
    bi = {b: i for i, b in enumerate(rig.BONES)}; shoe = {s: (M['w'] * np.isin(M['own'], [bi['foot' + s], bi['toe' + s]])).sum(1) > 0.5 for s in 'LR'}
    rows = []
    for i, fr in enumerate(FR):
        V = fr['V']; low = {s: float(V[shoe[s], 1].min()) for s in 'LR'}; on = V[:, 1] < TOL; strict = V[on][:, [0, 2]]
        # the soles that are down, as pixel-boxer has it: the lowest 2 cm of each shoe whose foot is down
        pts = np.concatenate([V[shoe[s] & (V[:, 1] < low[s] + TOL)][:, [0, 2]] for s in 'LR' if src[i]['down'][s]] + [np.zeros((0, 2))])
        w0 = np.sqrt(com[i, 1] / G); mg, hull = inside(pts, com[i, [0, 2]]); c = {key: fr['R'][b] @ x + fr['P'][b] for key, (b, x, r) in BL.items()}
        rows.append(dict(low=low, floor=float(V[:, 1].min()), com=com[i], hull=hull, sole=pts, margin=mg, strict=inside(strict, com[i, [0, 2]])[0],
                         carried=inside(pts, com[i, [0, 2]] + v[i, [0, 2]] * w0)[0], to=com[i, [0, 2]] + v[i, [0, 2]] * w0,
                         speed=float(np.hypot(*v[i, [0, 2]])), push=float(np.hypot(*a[i, [0, 2]]) / G),
                         at=com[i, [0, 2]] - a[i, [0, 2]] * com[i, 1] / G, pushed=inside(pts, com[i, [0, 2]] - a[i, [0, 2]] * com[i, 1] / G)[0],
                         ball={s: fr['P']['toe' + s] for s in 'LR'}, want=k * np.array(src[i]['com']) if 'com' in src[i] else None,
                         into={'gloveL': BL['head'][2] + BL['gloveL'][2] - np.linalg.norm(c['gloveL'] - c['head']), 'gloveR': BL['head'][2] + BL['gloveR'][2] - np.linalg.norm(c['gloveR'] - c['head']),
                               'gloves': BL['gloveL'][2] + BL['gloveR'][2] - np.linalg.norm(c['gloveL'] - c['gloveR'])}))
    return FR, rows, {k_: round(r, 3) for k_, (b, x, r) in BL.items()}

def summary(rows, src, clip, dt):
    n = len(rows); S = {}; k = clip['scale']
    for s in 'LR':
        pl = np.array([r['planted'][s] for r in src]); low = np.array([r['low'][s] for r in rows])
        ball = np.array([r['ball'][s] for r in rows]); step = np.r_[0, np.linalg.norm(np.diff(ball[:, [0, 2]], axis=0), axis=1)]; both = pl & np.r_[False, pl[:-1]]
        S['foot' + s] = dict(planted_frames=int(pl.sum()), lowest_cm=[round(float(low[pl].min() * 100), 2), round(float(low[pl].max() * 100), 2)] if pl.any() else None,
                             under_floor_cm=round(float(-min(0, low.min()) * 100), 2), highest_cm=round(float(low.max() * 100), 1),
                             slid_cm=round(float(step[both].sum() * 100), 1), slid_fastest_cm_s=round(float(step[both].max() / dt * 100), 1) if both.any() else 0)
    own = 'margin' in src[0]
    for key in ('margin', 'strict', 'carried') + (() if own else ('pushed',)):
        for who, R in (('', rows), ('source_', src)):
            if key not in R[0]: continue
            m = np.array([np.nan if r[key] is None else r[key] for r in R]); out = np.nan_to_num(m, nan=-1) < 0
            S[who + key] = dict(least_cm=round(float(np.nanmin(m) * 100), 1), at=int(np.nanargmin(m)), mean_cm=round(float(np.nanmean(m) * 100), 1),
                                outside_frames=int(out.sum()), longest_outside=runs(out), no_support_frames=int(np.isnan(m).sum()))
    S['topples'] = bool(S['margin']['longest_outside'] > TOPPLE)
    if 'press' in clip['frames'][0]:
        off = np.array([np.linalg.norm(r['at'] - np.array(f['press'])) for r, f in zip(rows, clip['frames'])]) * 100
        S['pushed_from_told_cm'] = dict(mean=round(float(off.mean()), 1), most=round(float(off.max()), 1), at=int(off.argmax()))
        S['feet_down_frames'] = {s: int(sum(r['down'][s] for r in src)) for s in 'LR'}
    if own: S['source_topples'] = bool(S['source_margin']['longest_outside'] > TOPPLE)
    for who, R in (('', rows), ('source_', src))[:2 if own else 1]:
        S[who + 'speed_m_s'] = round(max(r['speed'] for r in R), 2); S[who + 'push_g'] = round(max(r['push'] for r in R), 2)
        S[who + 'push_over_1g_frames'] = int(sum(r['push'] > 1 for r in R))
        S[who + 'into_cm'] = {key: [round(float(max(r['into'][key] for r in R) * 100), 1), int(np.argmax([r['into'][key] for r in R]))] for key in ('gloveL', 'gloveR', 'gloves')}
    if own: off = np.array([r['com'][[0, 2]] - r['want'][[0, 2]] for r in rows]); S['centre_from_source_cm'] = round(float(np.linalg.norm(off, axis=1).max() * 100), 2)
    S['centre_height_m'] = [round(float(min(r['com'][1] for r in rows)), 3), round(float(max(r['com'][1] for r in rows)), 3)]
    if own: S['pelvis_moved_cm'] = round(float(max(np.hypot(f['shift'][0], f['shift'][2]) for f in clip['frames']) * 100), 1)
    S['hips_lowered_cm'] = round(float(max(f['drop'] for f in clip['frames']) * 100), 1); S['leg_short_cm'] = round(float(max(f['short'] for f in clip['frames']) * 100), 1)
    S['held_frames'] = int(sum(r['held'] for r in src))
    return S

def broken(S, written):
    """The rules (above) the clip breaks, in words."""
    out = [f'topples: outside the feet for {S["margin"]["longest_outside"]} frames together (at most {TOPPLE})'] if S['topples'] else []
    if not written: return out
    for s in 'LR':
        low = S['foot' + s]['lowest_cm']
        if low and (low[0] < -100 * TOL or low[1] > 100 * TOL): out.append(f'foot {s} is down with its sole {low[0]} to {low[1]} cm from the floor (at most {100 * TOL:.0f})')
    if S['push_over_1g_frames']: out.append(f'pushed at {S["push_g"]} g, over 1 g in {S["push_over_1g_frames"]} frames')
    if S['pushed']['outside_frames']: out.append(f'the floor would have to push from outside the soles in {S["pushed"]["outside_frames"]} frames (by {-S["pushed"]["least_cm"]} cm at frame {S["pushed"]["at"]})')
    return out

def picture(M, FR, rows, src, ticks, events):
    """Frames of the clip: from the front and from the side (the centre of mass, and the floor under it), and the floor
    from above (front down): the soles that are down and their hull, the centre (red), where its speed carries it
    (ring), and where the source's is, scaled (orange); for a written clip, where the floor must push him (blue cross)."""
    fig = lambda P: np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1); F = M['F']; tiles = []; h, w, span = 440, 300, 2.25
    said = {e['tick']: e.get('name') or e['type'] for e in events if e['type'] != 'cover'}
    for t in ticks:
        Vp = fig(FR[t]['V']); r = rows[t]; c = fig(r['com']); out = []
        for yaw in (0, 90):
            cam = Cam(np.deg2rad(yaw), 0.0, [0.0, -0.2, span / 2 - 0.12], h / span, w, h); zb, tid, bc = raster(Vp, F, cam)
            m = tid >= 0; img = np.full((h, w, 3), 70, np.uint8); n = surface(Vp, F, tid, bc, vnormals(Vp, F))[m]
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); img[m] = (190 * shade(n, cam))[:, None].clip(0, 255).astype(np.uint8)
            (u, v), _ = cam.project(c); (uf, vf), _ = cam.project(c * [1, 1, 0]); cv2.line(img, (0, int(vf)), (w, int(vf)), (110, 110, 110), 1)
            cv2.line(img, (int(u), int(v)), (int(uf), int(vf)), (0, 0, 255), 1); cv2.circle(img, (int(u), int(v)), 5, (0, 0, 255), -1)
            cv2.putText(img, f'{t} ({t / 60:.2f} s) {said.get(t, "")}' if yaw == 0 else 'side', (4, 14), 0, 0.42, (255, 255, 255), 1, cv2.LINE_AA); out.append(img)
        fl = np.full((h, w, 3), 245, np.uint8); sc = 300; o = np.array([0.0, -0.2]); pt = lambda p: (int(w / 2 + (p[0] - o[0]) * sc), int(h / 2 - (-p[1] - o[1]) * sc))
        for p in r['sole'][::2]: cv2.circle(fl, pt(p), 1, (150, 150, 150), -1)
        if r['hull'] is not None: cv2.polylines(fl, [np.array([pt(p) for p in r['hull']], np.int32)], True, (0, 150, 0), 2)
        if r['want'] is not None: cv2.circle(fl, pt(r['want'][[0, 2]]), 7, (0, 140, 255), -1)
        if r['want'] is None: q = pt(r['at']); cv2.line(fl, (q[0] - 6, q[1]), (q[0] + 6, q[1]), (200, 80, 0), 2); cv2.line(fl, (q[0], q[1] - 6), (q[0], q[1] + 6), (200, 80, 0), 2)
        cv2.circle(fl, pt(r['to']), 7, (0, 0, 255), 1, cv2.LINE_AA); cv2.circle(fl, pt(r['com'][[0, 2]]), 4, (0, 0, 255), -1)
        cv2.putText(fl, 'floor (front down)', (4, 14), 0, 0.38, (0, 0, 0), 1, cv2.LINE_AA); mg = r['margin']; dn = ''.join(s_ for s_ in 'LR' if src[t]['down'][s_])
        cv2.putText(fl, f'{dn} down: {mg * 100:+.1f} cm' if mg is not None else 'no foot down', (4, h - 8), 0, 0.45, (0, 0, 180) if (mg or -1) < 0 else (0, 110, 0), 1, cv2.LINE_AA)
        tiles.append(np.hstack(out + [fl]))
    cols = 2; pad = [np.full_like(tiles[0], 255)] * (-len(tiles) % cols); tiles += pad
    return np.vstack([np.hstack(tiles[i:i + cols]) for i in range(0, len(tiles), cols)])

if __name__ == '__main__':
    name, clip_at, src_at, out = sys.argv[1:5]; tag = sys.argv[5] if len(sys.argv) > 5 else 'clip'; os.makedirs(out, exist_ok=True)
    M = load(name, out); clip = json.load(open(clip_at)); dt = 1 / clip['fps']
    if src_at == '-':
        sc = dict(events=clip['events']); dn = [f.get('down', [True, True]) for f in clip['frames']]
        src = [dict(down=dict(L=bool(d[0]), R=bool(d[1])), planted=dict(L=bool(d[0]), R=bool(d[1])), held=False) for d in dn]
    else: sc = json.load(open(src_at)); src = source(sc)
    FR, rows, BL = measure(M, clip, src); S = summary(rows, src, clip, dt); S['balls_m'] = BL; S['broken'] = broken(S, src_at == '-')
    print(f'{name} {clip["id"]} ({tag}): {len(rows)} frames, scale {clip["scale"]}, balance {clip.get("balance", "written")}')
    for k, v in S.items(): print('  ', k, v)
    num = lambda x: None if x is None else round(float(x), 4)
    side = lambda s: dict(down=s['down'], planted=s['planted'], held=s['held']) if 'margin' not in s else dict(
        down=s['down'], planted=s['planted'], held=s['held'], margin=num(s['margin']), carried=num(s['carried']), speed=num(s['speed']), push=num(s['push']), into={k: num(v) for k, v in s['into'].items()})
    json.dump(dict(name=name, clip=clip['id'], scale=clip['scale'], balance=clip.get('balance'), summary=S,
                   frames=[dict(low={s: num(r['low'][s]) for s in 'LR'}, com=np.round(r['com'], 4).tolist(), margin=num(r['margin']), strict=num(r['strict']), carried=num(r['carried']), pushed=num(r['pushed']), at=np.round(r['at'], 4).tolist(),
                                speed=num(r['speed']), push=num(r['push']), into={k: num(v) for k, v in r['into'].items()},
                                source=side(s)) for r, s in zip(rows, src)]),
              open(os.path.join(out, f'clip_{name}_{tag}.json'), 'w'))
    # (the frames to look at: the guard, the worst of the weight, and each blow as it lands)
    ticks = sorted({0, S['margin']['at']} | {e['tick'] for e in sc['events'] if e['type'] in ('hit', 'block', 'graze', 'whiff', 'parry', 'lands')} | {len(rows) * 5 // 8})
    cv2.imwrite(os.path.join(out, f'clip_{name}_{tag}.jpg'), picture(M, FR, rows, src, ticks, sc['events']), [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(f'{name} {clip["id"]}: ' + ('NOT held: ' + '; '.join(S['broken']) if S['broken'] else 'the rules held')); sys.exit(1 if S['broken'] else 0)
