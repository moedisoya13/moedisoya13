"""What is behind each blow of a baked clip: how fast the fist is, what turns and when, and how much of the body moves
with it. An audit, not a threshold: it prints numbers to read a blow that looks weak by.

    python3 -I tools/motion/blow_audit.py <splats meta .json> <clip .json> [more pairs ...]

Per blow (the clip's `blows`, or its `lands` events with the hand given as name:hand after the pair):
  fist      its fastest (m/s) and how many frames before it lands that is; its speed as it lands (over the last frame);
            how far it goes on in the three frames after (cm: a blow that stops on the mark has nothing behind it)
  turn      the pelvis's and the chest's heading (about the vertical): how far each turns from the blow's start to its
            landing (deg), its fastest turning (deg/s) with the frame before landing, and its turning as the blow lands
  carried   how much of the fist's speed at landing the chest's turning alone would give it (the chest's turning times
            the fist's distance from the chest's upright axis, along the fist's way): 100 % is a fist swung by the trunk,
            0 % one moved by the arm on a still trunk
  behind    the momentum along the fist's way as it lands (kg m/s; models with masses): the punching arm, the trunk
            (pelvis to head with the other arm), the legs; and the whole body's speed along it (m/s)
  spin      the body's angular momentum about the upright through its centre of mass as the blow lands, the way the blow
            turns (kg m2/s)
  weight    how far the centre of mass goes over the ground from start to landing (cm), and along the fist's way
Speeds are central differences over two frames, except "as it lands" (the frame before to the landing frame).
"""
import sys, json
import numpy as np

def qmat(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def posed(meta, clip):
    """Per frame every bone's world rotation and place (three.js axes), as src/rig.ts frame() stands them."""
    bones = clip.get('bones') or meta['bones']; ref = {k: np.array(v) for k, v in meta['ref'].items()}; par = meta['parent']; root = ref.get('root', np.zeros(3))
    R = {b: [] for b in bones}; P = {b: [] for b in bones}
    for fr in clip['frames']:
        q = dict(zip(bones, fr['q'])); Rw, Pw = {}, {}
        def go(b):
            if b in Rw: return
            p = par.get(b)
            if p is None or p not in q:
                Rw[b] = qmat(q[b]); Pw[b] = np.zeros(3) if b == 'root' else ref[b] - root + np.array(fr['move'])
                if b == 'hips' and p in q: go(p); Rw[b] = Rw[p] @ qmat(q[b]); Pw[b] = Pw[p] + Rw[p] @ (ref[b] - root + np.array(fr['move']))
                return
            go(p); Rw[b] = Rw[p] @ qmat(q[b]); Pw[b] = (Pw[p] + Rw[p] @ (ref[b] - ref[p])) if b != 'hips' else Pw[p] + Rw[p] @ (ref[b] - root + np.array(fr['move']))
        for b in bones: go(b); R[b].append(Rw[b]); P[b].append(Pw[b])
    return {b: np.array(v) for b, v in R.items()}, {b: np.array(v) for b, v in P.items()}

heading = lambda R: np.degrees(np.unwrap(np.arctan2(R[:, 0, 2], R[:, 2, 2])))
def rate(x, fps):
    v = np.zeros_like(x); v[1:-1] = (x[2:] - x[:-2]) * fps / 2; v[0] = (x[1] - x[0]) * fps; v[-1] = (x[-1] - x[-2]) * fps; return v

ARM = lambda s: ['upper' + s, 'fore' + s, 'hand' + s]
LEGS = [b + s for s in 'LR' for b in ('thigh', 'shin', 'foot', 'toe')]

def audit(meta, clip, blows):
    fps = clip['fps']; R, P = posed(meta, clip); n = len(clip['frames']); mass = (meta.get('mass') or {}).get('bones')
    C = {b: P[b] + np.einsum('fij,j->fi', R[b], np.array(mass[b]['com'])) for b in mass} if mass else None       # each bone's own centre
    Vb = {b: rate(C[b], fps) for b in C} if C else None
    if C: M = sum(mass[b]['kg'] for b in mass); com = sum(mass[b]['kg'] * C[b] for b in mass) / M; vcom = rate(com, fps)
    hip, chest = heading(R['hips']), heading(R['chest']); wh, wc = rate(hip, fps), rate(chest, fps); rows = []
    for bl in blows:
        s, a, z = bl['hand'], bl['from'], bl['lands']; fist = (C['hand' + s] if C else P['hand' + s]); v = rate(fist, fps); sp = np.linalg.norm(v, axis=1)
        w = slice(max(a - 4, 0), z + 1); k = int(np.argmax(sp[w])) + w.start; vl = (fist[z] - fist[z - 1]) * fps; d = vl / max(np.linalg.norm(vl), 1e-9)
        on = np.linalg.norm(fist[min(z + 3, n - 1)] - fist[z]) * 100
        r = dict(name=bl['name'], hand=s, frames=z - a, fastest=sp[k], fastest_before=z - k, lands=np.linalg.norm(vl), on=on, elbow=bl.get('elbow'))
        sign = np.sign(chest[z] - chest[a]) or 1.0
        for nm, h, wv in (('pelvis', hip, wh), ('chest', chest, wc)):
            kk = int(np.argmax(sign * wv[w])) + w.start; r[nm] = dict(turn=sign * (h[z] - h[a]), fastest=sign * wv[kk], before=z - kk, lands=sign * wv[z])
        # the chest's turning alone, at the fist: omega (about the upright through the chest joint) x r, along the fist's way
        om = np.array([0, np.radians(wc[z]), 0]); rr = fist[z] - P['chest'][z]; r['carried'] = float(np.cross(om, rr) @ d) / max(np.linalg.norm(vl), 1e-9)
        r['radius'] = float(np.hypot(rr[0], rr[2]))
        if C:
            mom = lambda bs: sum(mass[b]['kg'] * (Vb[b][z] @ d) for b in bs if b in mass); arm = ARM(s); legs = [b for b in LEGS if b in mass]; trunk = [b for b in mass if b not in arm and b not in legs]
            r['behind'] = dict(arm=mom(arm), trunk=mom(trunk), legs=mom(legs), body=float(vcom[z] @ d))
            L = sum(mass[b]['kg'] * np.cross(C[b][z] - com[z], Vb[b][z] - vcom[z]) for b in mass); r['spin'] = float(sign * L[1])
            g = com[z] - com[a]; r['weight'] = dict(over=float(np.hypot(g[0], g[2]) * 100), along=float(g @ d * 100))
        rows.append(r)
    return rows

def show(name, rows):
    print(f'{name}')
    for r in rows:
        print(f'  {r["name"]:6s} {r["hand"]} {r["frames"]:2d} frames; fist fastest {r["fastest"]:5.2f} m/s ({r["fastest_before"]} before), lands at {r["lands"]:5.2f} m/s, goes on {r["on"]:4.1f} cm'
              + (f', elbow {r["elbow"]:.0f} deg' if r.get('elbow') else ''))
        for nm in ('pelvis', 'chest'):
            t = r[nm]; print(f'         {nm:6s} turns {t["turn"]:6.1f} deg, fastest {t["fastest"]:6.0f} deg/s ({t["before"]} before), {t["lands"]:6.0f} deg/s as it lands')
        print(f'         carried by the chest\'s turning: {100 * r["carried"]:4.0f} % of the fist\'s speed (the fist {100 * r["radius"]:.0f} cm from the chest\'s axis)')
        if 'behind' in r:
            b = r['behind']; print(f'         behind it: arm {b["arm"]:5.2f}, trunk {b["trunk"]:5.2f}, legs {b["legs"]:5.2f} kg m/s; the body {b["body"]:5.2f} m/s along the fist\'s way; spin {r["spin"]:5.2f} kg m2/s; '
                                   f'centre of mass {r["weight"]["over"]:4.1f} cm ({r["weight"]["along"]:+.1f} along)')

if __name__ == '__main__':
    args = sys.argv[1:]; out = {}
    while args:
        meta = json.load(open(args.pop(0))); clip = json.load(open(args.pop(0))); blows = clip.get('blows')
        if not blows:
            hands = dict(x.split(':') for x in args.pop(0).split(',')); ev = [e for e in clip['events'] if e['type'] in ('lands', 'punch') and e['name'] in hands]
            blows = [dict(name=e['name'], hand=hands[e['name']], lands=e['tick'], **{'from': e['tick'] - 8}) for e in ev]
        show(f'{meta.get("name", "?")}: {clip.get("id", "")}', audit(meta, clip, blows))
