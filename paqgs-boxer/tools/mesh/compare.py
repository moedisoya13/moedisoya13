"""Each drawing beside the painted head seen through that drawing's own fitted camera, over the same crop of the sheet:
  python3 -I tools/mesh/compare.py <infighter|outboxer> [out]  ->  <out>/qc_<name>.jpg (the head; below, the face close)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
from paint import *

def through(M, v, match, H=480, pad=0.25, box=None):
    V, F = M['V'], M['F']; chin = M['chin']; keep = V[F, 2].max(1) > chin - 0.2; Fh, UVh = F[keep], M['UV'][keep]
    if box is None:
        P, _ = v.cam.project(V[V[:, 2] > chin - 0.02]); lo, hi = P.min(0), P.max(0); d = hi - lo; lo, hi = lo - pad * d, hi + pad * d
    else: lo, hi = np.array(box[:2], float), np.array(box[2:], float)
    k = H / (hi[1] - lo[1]); W = int(round((hi[0] - lo[0]) * k))
    class C:
        w, h = W, H
        def project(_, X): q, D = v.cam.project(X); return (q - lo) * k, D
    zb, tid, bc = raster(V, Fh, C()); m = tid >= 0
    X = surface(V, Fh, tid, bc, V)[m]; N = surface(V, Fh, tid, bc, M['N'])[m]; N /= np.linalg.norm(N, axis=1, keepdims=True)
    base = texcol(surface(V, Fh, tid, bc, UVh), M['tex'])[m].astype(np.float32)
    col, _ = paint(M, X, N, base, match)
    out = np.full((H, W, 3), 90, np.uint8); out[m] = np.clip(col, 0, 255).astype(np.uint8)
    A = np.array([[k, 0, -lo[0] * k], [0, k, -lo[1] * k]], np.float32)
    art = cv2.warpAffine(v.img, A, (W, H), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255))
    return art, out

if __name__ == '__main__':
    name = sys.argv[1]; dst = sys.argv[2] if len(sys.argv) > 2 else '.'; os.makedirs(dst, exist_ok=True); M = build(name); match = colour_match(M); tiles = []
    for v in M['views']:
        if v.key.endswith('~'): continue
        art, out = through(M, v, match)
        y, p, r = np.round(np.rad2deg(v.cam.p[:3]), 1)
        cv2.putText(art, f'{v.key} drawing', (4, 16), 0, 0.5, (0, 0, 0), 1)
        cv2.putText(out, f'mesh, yaw {y} pitch {p}', (4, 16), 0, 0.5, (255, 255, 255), 1)
        tiles += [art, out, np.full((480, 12, 3), 255, np.uint8)]
    top = np.hstack(tiles[:-1])
    # the face close: eyes to mouth, through the front, three-quarter and side drawings
    tiles = []
    for v in M['views']:
        if v.key not in ('front', 'q34', 'side'): continue
        lm = lmk.ART[name][v.key]['lm']; P = np.array([lm[k] for k in lm if k.startswith(('eye', 'nose', 'mouth', 'lips', 'chin', 'brow'))], float)
        c = P.mean(0); r = 0.8 * max(np.ptp(P[:, 0]), np.ptp(P[:, 1]))
        art, out = through(M, v, match, H=360, box=(c[0] - r, c[1] - r, c[0] + r, c[1] + r))
        tiles += [art, out, np.full((360, 12, 3), 255, np.uint8)]
    low = np.hstack(tiles[:-1]); w = max(top.shape[1], low.shape[1])
    pad = lambda im: np.hstack([im, np.full((im.shape[0], w - im.shape[1], 3), 255, np.uint8)])
    cv2.imwrite(os.path.join(dst, f'qc_{name}.jpg'), np.vstack([pad(top), np.full((12, w, 3), 255, np.uint8), pad(low)]), [cv2.IMWRITE_JPEG_QUALITY, 90])
