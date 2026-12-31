"""The jaw line, checked over every frame of a clip: it stops (exit 1) where the jaw is not what the head alone would show.

  python3 -I tools/mesh/chin_qc.py <name> <clip.json> <out> [tag]

  off      the lower face (the chin and the jaw up to the mouth, without the jaw's floor behind the chin) from where the head alone would carry it: its mean and its most (mm)
  outline  the jaw's outline seen from the head's front, from 45 degrees to either side and from the sides, the head and the neck
           drawn alone: how far its edge is from the same drawn with the head alone (mm; the 98th of 100 of the edge's points)
  buried   how deep the lower face is in his own shoulders, arms and gloves (mm): a chin is tucked behind the shoulder, not into it
  loose    the lower face's area drawn out over 1.15 or pressed under 0.87 (% of it)
Every frame for off, buried and loose; the outline in the frames where the head is turned most on the neck, one in every 6 and
the blows'. Written: <out>/chin_<name>_<tag>.json, and a sheet of the worst frame, chin_<name>_<tag>.jpg (the arms left out)."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import model
from deform_qc import qmat
from figure import Cam, raster, surface, texcol, vnormals

LIMIT = dict(off=5.0, most=12.0, outline=4.0, buried=5.0, loose=2.0)   # (mm, mm, mm, mm, %)
VIEWS, PX = (0, 45, -45, 85, -85), 1000                                # the outline's views (degrees from the head's front), pixels a metre

def edge_apart(a, b):
    """How far the outline of picture a is from picture b's (pixels, both ways: the 98th of 100)."""
    line = lambda m: m & ~cv2.erode(m.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
    A, B = line(a), line(b)
    if not A.any() or not B.any(): return 0.0
    to = lambda m: cv2.distanceTransform((~m).astype(np.uint8), cv2.DIST_L2, 5)
    return max(np.percentile(to(B)[A], 98), np.percentile(to(A)[B], 98))

if __name__ == '__main__':
    name, clip, out = sys.argv[1:4]; tag = sys.argv[4] if len(sys.argv) > 4 else 'new'; os.makedirs(out, exist_ok=True)
    M = model.build(name, out); V, F, J, L = M['V'], M['F'], M['J'], M['L']; k = V[:, 2].max() / 1.8; V3 = model.three(V); skel = M['skel']; hi = model.ALL.index('head'); idx, w = M['idx'], M['w']
    tip, mid = L['chin'], J['head'][0]; zs = np.arange(tip - 0.06 * k, tip - 0.025 * k, 0.0025)
    front = float(np.median([V[(np.abs(V[:, 2] - z) < 0.003) & (np.abs(V[:, 0] - mid) < 0.03 * k), 1].min() for z in zs]))   # (the neck's front)
    face = (V[:, 1] < front - 0.01) & (np.abs(V[:, 0] - mid) < 0.10 * k) & (V[:, 2] >= tip - 0.005); low = face & (V[:, 2] < L['mouth'] + 0.01 * k)
    # (the jaw's floor, facing down more than 2 cm behind the chin, and the throat it runs into are the neck's: there the turn melts)
    behind, up, down = V[:, 1] - J['chin'][1], V[:, 2] - tip, vnormals(V, F)[:, 2] < -0.5; low &= ~(down & (behind > 0.02 * k)) & (up > 0.5 * behind - 0.005 * k)
    f = F[low[F].all(1)]; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]]]); _, piece = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(V), len(V))), directed=False)
    low &= piece == np.argmax(np.bincount(piece[low]))                  # (in one piece with the chin: hair hanging by the face is not the jaw)
    at = np.nonzero(low)[0]
    T = V[F]; fa = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2; area = np.zeros(len(V)); np.add.at(area, F.ravel(), np.repeat(fa / 3, 3)); lf = low[F].all(1)
    dom = np.array(model.ALL)[idx[np.arange(len(V)), np.argmax(w, 1)]]; arms = np.nonzero(np.array([d[:-1] in ('clav', 'upper', 'fore', 'hand') or d.startswith(('clav', 'upper', 'fore', 'hand')) for d in dom]))[0]
    A0 = V3[F[lf]]; E0 = np.stack([A0[:, 1] - A0[:, 0], A0[:, 2] - A0[:, 0]], 1); G0 = np.linalg.inv(np.einsum('nij,nkj->nik', E0, E0))
    hf = np.isin(dom, ['head', 'neck'])[F].all(1) & (T[:, :, 2].max(1) < L['mouth'] + 0.05 * k) & (T[:, :, 2].min(1) > tip - 0.03 * k); Fh = F[hf]     # (the jaw and the neck's top)
    C = json.load(open(clip)); N = len(C['frames']); lands = {e['tick'] for e in C.get('events', [])}; turn = lambda a, b: np.degrees(np.arccos(np.clip((np.trace(a.T @ b) - 1) / 2, -1, 1))); R = []; poses = {}; into = []
    for t, f in enumerate(C['frames']):
        rots = {b: qmat(q) for b, q in zip(C['bones'], f['q'])}; A, tr = model.skin_mats(skel, rots, f['move'], 1.0, True); Rw, Pw = model.world(skel[0], rots, skel[1], f['move'], 0.0, 1.0)
        P = model.pose(V3, idx, w, skel, rots, f['move'], 1.0); H = V3 @ A[hi].T + tr[hi]; d = np.linalg.norm(P - H, axis=1)[at] * 1000
        n = vnormals(P, F); q = P[at]; dist, near = cKDTree(P[arms]).query(q, k=4); s = np.einsum('nkj,nkj->nk', q[:, None] - P[arms][near], n[arms][near]); inside = (s < 0).all(1); deep = np.where(inside, np.abs(s).min(1), 0) * 1000
        E1 = np.stack([P[F[lf]][:, 1] - P[F[lf]][:, 0], P[F[lf]][:, 2] - P[F[lf]][:, 0]], 1); ev = np.sqrt(np.clip(np.linalg.eigvals(np.einsum('nij,njk->nik', G0, np.einsum('nij,nkj->nik', E1, E1))).real, 1e-12, None))
        loose = 100 * fa[lf][(ev.max(1) > 1.15) | (ev.min(1) < 0.87)].sum() / fa[lf].sum()
        R.append([np.average(d, weights=area[at]), d.max(), 0.0, deep.max(), loose, turn(Rw['head'], Rw['neck'])]); poses[t] = (P, H, Rw['head'], Pw['head']); into.append(dom[arms][near[int(np.argmax(deep)), 0]])
    R = np.array(R); look = sorted(set(range(0, N, 6)) | {t for t in lands if t < N} | set(np.argsort(-R[:, 5])[:10].tolist()) | {int(np.argmax(R[:, 1]))})
    def view(Q, FF, Rh, ph, dy, size=360, scale=PX):
        fw = Rh @ np.array([0, 0, 1.0]); cam = Cam(np.arctan2(fw[0], fw[2]) + np.deg2rad(dy), 0.0, [ph[0], -ph[2], ph[1] - 0.03 * k], scale, size, size); return raster(np.stack([Q[:, 0], -Q[:, 2], Q[:, 1]], 1), FF, cam)
    # (the outline: only as low as the chin: what is under it is the neck's, which does turn against the head)
    for t in look:
        P, H, Rh, ph = poses[t]; chin = V3[at][np.argmin(V[at, 2])] @ Rh.T; worst = 0
        for dy in VIEWS:
            a, b = (view(Q, F[lf], Rh, ph, dy)[1] >= 0 for Q in (P, H)); worst = max(worst, edge_apart(a, b) * 1000 / PX)
        R[t, 2] = worst
    worst = {q: [round(float(R[:, i].max()), 2), int(np.argmax(R[:, i]))] for i, q in enumerate(('off', 'most', 'outline', 'buried', 'loose'))}; wrong = [f'{q} {v[0]} (frame {v[1]}; at most {LIMIT[q]})' for q, v in worst.items() if v[0] > LIMIT[q]]
    json.dump(dict(name=name, clip=os.path.basename(clip), limit=LIMIT, worst=worst, turned=round(float(R[:, 5].max()), 1), frames=R[:, :5].round(2).tolist()), open(os.path.join(out, f'chin_{name}_{tag}.json'), 'w'))
    t = worst['buried'][1] if worst['buried'][0] > LIMIT['buried'] else worst['outline'][1]; P, H, Rh, ph = poses[t]; body = np.isin(dom, ['head', 'neck', 'chest', 'spine2', 'clavL', 'clavR'] + ([d for d in set(dom) if d.startswith('upper')] if worst['buried'][0] > LIMIT['buried'] else []))[F].all(1); tiles = []
    for dy in VIEWS:
        zb, tid, bc = view(P, F[body], Rh, ph, dy); m = tid >= 0; im = np.full((360, 360, 3), 70, np.uint8); im[m] = texcol(surface(V, F[body], tid, bc, M['UV'][body]), M['tex'])[m]
        e = view(H, F[lf], Rh, ph, dy)[1] >= 0; im[e & ~cv2.erode(e.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)] = (0, 255, 255); tiles.append(im)
    cv2.putText(tiles[0], f'{name} {tag} f{t}', (4, 14), 0, 0.45, (255, 255, 255), 1); cv2.imwrite(os.path.join(out, f'chin_{name}_{tag}.jpg'), np.hstack(tiles), [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(f'{name} {tag}: the head turned at most {R[:, 5].max():.0f} deg on the neck; the lower face ({area[at].sum() * 1e4:.0f} cm2) off the head mean {worst["off"][0]} mm, most {worst["most"][0]} mm; outline {worst["outline"][0]} mm ({len(look)} frames x {len(VIEWS)} views); buried {worst["buried"][0]} mm (frame {worst["buried"][1]}, in {into[worst["buried"][1]]}; {int((R[:, 3] > 1).sum())} frames over 1 mm); loose {worst["loose"][0]} %')
    print(f'{name} {tag}: ' + ('the jaw line held' if not wrong else 'NOT held: ' + '; '.join(wrong))); sys.exit(1 if wrong else 0)
