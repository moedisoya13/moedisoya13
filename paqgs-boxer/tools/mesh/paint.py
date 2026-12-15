"""The head painted from the drawings, rendered from many sides:
  python3 -I tools/mesh/paint.py <infighter|outboxer> [out]  ->  <out>/paint_<name>.jpg (18 views: around, from above, from below)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
from project import *

# (drawing, mirrored, turn to start the fit from, opaque from / to: the cosine between the surface and the drawing's view)
SETUP = dict(infighter=[('front', False, 0, (0.45, 0.7)), ('side', False, 90, (0.25, 0.5)), ('side', True, -90, (0.25, 0.5)),
                        ('back', False, 180, (0.25, 0.5)), ('q34', False, 25, (0.6, 0.8)), ('q34', True, -25, (0.6, 0.8))],
             outboxer=[('front', False, 0, (0.45, 0.7)), ('side', False, 90, (0.25, 0.5)), ('side', True, -90, (0.25, 0.5)),
                       ('back', False, 180, (0.25, 0.5)), ('q34', False, 25, (0.6, 0.8)), ('q34', True, -25, (0.6, 0.8))])

def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# drawings taken as drawn level although they have eight landmarks or more: the outboxer's side drawing
# tips the head 14 degrees forward otherwise, for 0.3 px less miss (4.3 against 4.0)
LEVEL = dict(outboxer=('side',))

def build(name):
    V, F, UV, tex = figure(name); N = vnormals(V, F); P3 = mesh_points(name, V, F)
    chin = P3['chin'][2]; near = V[F, 2].max(1) > chin - 0.2; Fn = F[near]
    views = []
    for k, fl, y, ramp in SETUP[name]:
        v = View(name, k, V, Fn, P3, flip=fl, yaw0=y, lean=(k in LEVEL.get(name, ())) or None); v.ramp = ramp; views.append(v)
        if k in EYES.get(name, {}).get('crisp', ()): v.crispen(eye_boxes(name, v.key, v.img.shape[1], fl))
        print(f'  {v.key:7s} turn (yaw pitch roll) {np.round(np.rad2deg(v.cam.p[:3]), 1)} landmarks {len(v.ks)} miss rms {np.sqrt((v.err ** 2).sum(1).mean()):.1f} px')
    return dict(name=name, V=V, F=F, UV=UV, tex=tex, N=N, P3=P3, views=views, chin=chin)

# whose hair keeps the mesh's own paint: curls drawn flat do not land on curls modelled in the round
MESH_HAIR = dict(outboxer=True)

def hairmask(M, X, base):
    """How much a point is hair, by the mesh's own colour (pale and little saturated, or gold: hue 12 and over where the
    skin's is 7 to 10, which takes in the curls' shaded undersides too), outside the face itself."""
    if not MESH_HAIR.get(M['name']): return np.zeros(len(X), np.float32)
    hsv = cv2.cvtColor(np.clip(base, 0, 255).astype(np.uint8)[None], cv2.COLOR_BGR2HSV)[0].astype(np.float32)
    pale = np.maximum(sstep(0.62, 0.5, hsv[:, 1] / 255) * sstep(0.55, 0.7, hsv[:, 2] / 255), sstep(10.5, 12.0, hsv[:, 0]))
    P = M['P3']; mid = (P['eyeR'] + P['eyeL']) / 2; half = np.linalg.norm(P['eyeL'] - P['eyeR'])
    face = (np.abs(X[:, 0] - mid[0]) < 0.9 * half) & (X[:, 2] < mid[2] + 0.012) & (X[:, 2] > P['chin'][2] - 0.02) & (X[:, 1] < mid[1] + 0.03)
    return pale * ~face * (1 - eye_zone(M, X))                                # (the mesh's own whites are pale too)

# above the chin, how squarely a drawing must see the surface (overrides the SETUP ramp there): the outboxer's front
# drawing paints the jaw's sides, which it shows as a strip a few pixels wide, by smearing the edge of the neck's
# shadow across them (a dark band from the mouth's corner to the jaw, seen from 315 to 340 degrees); the
# three-quarter drawings paint them instead. Below the jaw (jawline) the SETUP ramp holds (the neck's shadow stays crisp).
FACE_RAMP = dict(outboxer={'front': (0.6, 0.85)})

def jawline(M, X):
    """Height of the jaw's lower edge over each point: a V from the chin up through the jaw landmarks (the chin's
    height where there are none), so that the neck under the jaw's sides counts as neck."""
    P = M['P3']; c = P['chin']; ks = [k for k in ('jaw1_R', 'jaw2_R', 'jaw1_L', 'jaw2_L') if k in P]
    if not ks: return np.full(len(X), c[2])
    slope = np.mean([(P[k][2] - c[2]) / max(abs(P[k][0] - c[0]), 1e-3) for k in ks])
    return c[2] + slope * np.abs(X[:, 0] - c[0])

# eyes: the drawings whose eyes are sampled crisp (`crisp`, from four times their size), and the drawing that paints
# the whole eye (`see`): within `r` times the eyes' spacing of each eye it paints what the brow hides from it too (the
# fold under the brow, which it draws as the black of the lid; the three-quarter and side drawings painted it as grey
# steps) and surfaces turned as far as 'ramp' from it, over FACE_RAMP. The outboxer's ramp is narrower: its eye sockets
# face the front camera at cos 0.54-0.62 (FACE_RAMP left them to the side drawing), but from 0.1 the black inner end
# of the brow spreads over the bridge of the nose as a blot at 45 and 70 degrees
EYES = dict(infighter=dict(crisp=('front', 'q34', 'side'), see='front', r=0.42, ramp=(0.1, 0.3)),
            outboxer=dict(crisp=('front', 'q34', 'side'), see='front', r=0.42, ramp=(0.35, 0.55)))

def eye_boxes(name, key, img_w, flip):
    """Boxes (sheet pixels) round a drawing's eyes and brows, from its landmarks."""
    lm = dict(lmk.ART[name][key.rstrip('~')]['lm'])
    if flip: lm = mirrored(lm, img_w)
    mouth = [np.array(lm[k], float) for k in ('mouth', 'mouthR', 'mouthL', 'lipsS_R', 'lipsS_L') if k in lm]
    out = []
    for k in ('eyeR', 'eyeL'):
        if k not in lm or not mouth: continue
        e = np.array(lm[k], float); s = min(np.linalg.norm(e - m) for m in mouth)
        out.append((e[0] - 0.45 * s, e[1] - 0.35 * s, e[0] + 0.45 * s, e[1] + 0.3 * s))
    return out

def eye_zone(M, X):
    """0..1: how far a point is inside the zone round either eye (a ball reaching up to the brow)."""
    E = EYES.get(M['name']); P = M['P3']
    if not E or 'eyeR' not in P: return np.zeros(len(X), np.float32)
    d = np.linalg.norm(P['eyeL'] - P['eyeR']); r = E['r'] * d; t = np.zeros(len(X), np.float32)
    for k in ('eyeR', 'eyeL'):
        c = P[k] + [0, 0, 0.15 * d]; t = np.maximum(t, sstep(r, 0.7 * r, np.linalg.norm(X - c, axis=1)))
    return t

# the shade the shading fixes left, lightened: of a colour darker than the skin (in the curls: than the hair) keep
# `nape` (`hair`) of its darkness. Behind the outboxer's ears the drawings paint the shadow of hair the mesh models
# otherwise, broad and near-black (the back drawing's band under the curls RGB 67 43 39 where the skin is 221 107 53;
# the side drawings' patches behind the ears); the undersides of the mesh's own curls are olive-brown.
LIFT = dict(outboxer=dict(nape=0.35, hair=0.5))
LUM = np.array([0.114, 0.587, 0.299], np.float32)                               # (BGR)

def lighten(c, ref, keep, w=1.0):
    """Colours darker than `ref` moved toward it: from 10 % darker on, up to (1 - keep) of the way (all of that from
    45 % darker), times w."""
    d = 1 - (c @ LUM) / max(float(ref @ LUM), 1e-3)
    return c + ((1 - keep) * sstep(0.1, 0.45, d) * w)[:, None] * (ref - c)

def nape(M, X):
    """0..1: behind the ears (the back of the head and of the neck) as far down as the drawings paint, the ears
    themselves left out."""
    P = M['P3']; ears = [P[k] for k in ('earR', 'earL') if k in P]
    if not ears: return np.zeros(len(X), np.float32)
    y = np.mean([e[1] for e in ears]); t = sstep(y, y + 0.025, X[:, 1]) * sstep(M['chin'] - 0.07, M['chin'] - 0.03, X[:, 2])
    for e in ears: t = t * sstep(0.03, 0.04, np.linalg.norm(X - e, axis=1))
    return t

def layers(M, X, N, base=None):
    zf = sstep(M['chin'] - 0.07, M['chin'] - 0.03, X[:, 2])                    # (the drawings paint the head and the neck; below, the mesh)
    if base is not None: zf = zf * (1 - hairmask(M, X, base))
    out = []; E = EYES.get(M['name'], {}); ez = eye_zone(M, X) if E else None
    for v in M['views']:
        see = ez if E and v.key == E.get('see') else None
        col, ok, face, _ = v.sample(X, N, see=see); a = sstep(*v.ramp, face)
        fr = FACE_RAMP.get(M['name'], {}).get(v.key)
        if fr: t = sstep(-0.006, 0.006, X[:, 2] - jawline(M, X)); a = (1 - t) * a + t * sstep(*fr, face)
        if see is not None: a = (1 - see) * a + see * sstep(*E['ramp'], face)      # (round the eyes, over FACE_RAMP too)
        out.append((v.key, col, ok * a * zf))
    return out

def paint(M, X, N, base, match=None, under=None):
    """The drawings laid over each other in order (the front drawing on top), the mesh's own colour beneath; with
    `under` (a colour per point: the body's paint, body.py) beneath them instead from 7 cm below the chin down, blended
    in from 3 cm below it (where the drawings of the head fade out), the hair test left out there."""
    L = layers(M, X, N, base)
    if match is not None:
        L = [(k, c * match[k][0] + match[k][1] if k in match else c, a) for k, c, a in L]
        if 'mesh' in match:
            hm = hairmask(M, X, base)[:, None] if 'hair' in match else 0.0
            skin = base * match['mesh'][0] + match['mesh'][1]; hair = base * match['hair'][0] if 'hair' in match else 0
            if under is not None:
                s = sstep(M['chin'] - 0.03, M['chin'] - 0.07, X[:, 2])[:, None]; skin = (1 - s) * skin + s * under; hm = hm * (1 - s)
            if 'skin' in match:
                nw = nape(M, X); keep = LIFT[M['name']]
                L = [(k, lighten(c, match['skin'], keep['nape'], nw), a) for k, c, a in L]
                skin = lighten(skin, match['skin'], keep['nape'], nw); hair = lighten(hair, match['hairref'], keep['hair'])
            base = (1 - hm) * skin + hm * hair
    out = base.copy(); 
    for k, c, a in L[::-1]: out = a[:, None] * c + (1 - a[:, None]) * out
    return np.clip(out, 0, 255), L

def samples(M, n=80000, seed=0):
    rng = np.random.default_rng(seed); V, F = M['V'], M['F']
    keep = np.nonzero(V[F, 2].min(1) > M['chin'] - 0.05)[0]; t = rng.choice(keep, n); b = rng.dirichlet([1, 1, 1], n)
    X = (V[F[t]] * b[..., None]).sum(1); N = (M['N'][F[t]] * b[..., None]).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True)
    base = texcol((M['UV'][t] * b[..., None]).sum(1)[None], M['tex'])[0].astype(np.float32)
    return X, N, base

def colour_match(M):
    """Each drawing brought to the front drawing's colours (per channel: gain and offset) where both see the surface:
    the sides from the front, the back from the sides, the mesh's colour from all of them."""
    X, N, base = samples(M); L = {k: (c, a) for k, c, a in layers(M, X, N, base)}; match = {}
    def fit(src, dst, w):
        """A gain per channel, no offset: the ratio of the means where both see. (A regression flattens the contrast, as
        the drawings do not agree stroke for stroke; one gain with per-channel offsets turned the near-black hair blue.
        Gains alone keep black black and every colour's hue moved as the skin's.)"""
        m = w > 0.05; ww = w[m]
        g = [np.average(dst[m, ch], weights=ww) / max(np.average(src[m, ch], weights=ww), 1e-3) for ch in range(3)]
        return np.clip(np.array(g), 0.75, 1.33), np.zeros(3)
    fc, fa = L['front']
    for k in L:
        if k in ('front', 'back') or (L[k][1] * fa > 0.05).sum() < 100: continue
        c, a = L[k]; match[k] = fit(c, fc, a * fa)
    sides = [k for k in L if k.startswith('side')]
    if 'back' in L:
        c, a = L['back']; best = None
        for k in sides:
            sc = L[k][0] * match[k][0] + match[k][1]; w = a * L[k][1]
            if (w > 0.05).sum() > 100: best = fit(c, sc, w) if best is None else tuple((np.array(x) + y) / 2 for x, y in zip(best, fit(c, sc, w)))
        if best is not None: match['back'] = best
    # the mesh's colour: to whatever drawing sees each point best
    tgt = np.zeros_like(base); wt = np.zeros(len(base))
    for k, (c, a) in L.items():
        cc = c * match[k][0] + match[k][1] if k in match else c; better = a > wt; tgt[better] = cc[better]; wt[better] = a[better]
    match['mesh'] = fit(base, tgt, wt)
    # the modelled curls keep the mesh's own paint, in the drawings' gold: the drawings' colour where they see the
    # curls, which they paint only as flat strokes (the reason the curls keep the mesh's paint)
    hm = hairmask(M, X, base)
    if hm.sum() > 100:
        tgt = np.zeros_like(base); wt = np.zeros(len(base))
        for v in M['views']:
            c, ok, face, _ = v.sample(X, N); a = ok * sstep(*v.ramp, face) * hm; better = a > wt
            cc = c * match[v.key][0] + match[v.key][1] if v.key in match else c; tgt[better] = cc[better]; wt[better] = a[better]
        m = wt > 0.05
        g = [np.average(tgt[m, ch], weights=wt[m]) / max(np.average(base[m, ch], weights=wt[m]), 1e-3) for ch in range(3)]
        match['hair'] = (np.clip(np.array(g), 0.5, 1.5), np.zeros(3))
    # what LIFT lightens toward: the skin behind the ears and the curls, each its median colour in the mesh's paint
    if M['name'] in LIFT and 'hair' in match:
        sk = nape(M, X) * (1 - hm) > 0.5; hr = hm > 0.5
        match['skin'] = np.median(base[sk] * match['mesh'][0] + match['mesh'][1], 0).astype(np.float32)
        match['hairref'] = np.median(base[hr] * match['hair'][0], 0).astype(np.float32)
    return match

def render(M, yaw, pitch=0.0, match=None, w=420, h=480):
    """From the crown to a little below the chin, whatever the hair."""
    V, F = M['V'], M['F']; top = V[:, 2].max(); chin = M['chin']; keep = V[F, 2].max(1) > chin - 0.2; Fh, UVh = F[keep], M['UV'][keep]
    hd = V[V[:, 2] > chin]; zc = (top + chin - 0.05) / 2; ppm = 0.92 * h / (top - chin + 0.05)
    cam = Cam(np.deg2rad(yaw), pitch, [np.median(hd[:, 0]), np.median(hd[:, 1]), zc], ppm, w, h)
    zb, tid, bc = raster(V, Fh, cam); m = tid >= 0
    X = surface(V, Fh, tid, bc, V)[m]; N = surface(V, Fh, tid, bc, M['N'])[m]; N /= np.linalg.norm(N, axis=1, keepdims=True)
    base = texcol(surface(V, Fh, tid, bc, UVh), M['tex'])[m].astype(np.float32)
    col, _ = paint(M, X, N, base, match)
    img = np.full((h, w, 3), 90, np.uint8); img[m] = np.clip(col, 0, 255).astype(np.uint8)
    raw = np.full((h, w, 3), 90, np.uint8); raw[m] = base.astype(np.uint8)
    return img, raw

if __name__ == '__main__':
    name = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else '.'; os.makedirs(out, exist_ok=True)
    M = build(name); match = colour_match(M)
    for k, v in match.items():
        print('  colour', k, *(('gain', np.round(v[0], 2), 'offset', np.round(v[1], 1)) if isinstance(v, tuple) else ('BGR', np.round(v))))
    rows = []
    for row in ([0, 20, 45, 70, 90, 135], [180, 225, 270, 290, 315, 340]):
        tiles = []
        for y in row:
            img, raw = render(M, y, match=match); cv2.putText(img, f'yaw {y}', (4, 14), 0, 0.45, (255, 255, 255), 1); tiles.append(img)
        rows.append(np.hstack(tiles))
    tiles = []
    for y, p in ((0, 0.4), (45, 0.4), (315, 0.4), (0, -0.35), (45, -0.35), (315, -0.35)):
        img, raw = render(M, y, p, match=match); cv2.putText(img, f'yaw {y} pitch {p}', (4, 14), 0, 0.45, (255, 255, 255), 1); tiles.append(img)
    rows.append(np.hstack(tiles))
    cv2.imwrite(os.path.join(out, f'paint_{name}.jpg'), np.vstack(rows))
