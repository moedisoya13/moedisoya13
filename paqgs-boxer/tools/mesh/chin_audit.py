"""How far the lower face leaves the head as the head turns on the body (an audit: numbers to read, no thresholds).

  python3 -I tools/mesh/chin_audit.py <name> <clip.json> <out> [try]

The head should carry the whole face. Here the head's lower edge (model.jawline) starts from the level `chin` of
model.levels; where that level is over the chin's real tip, the jaw under it is weighted to the neck, and when the head
turns against the neck the jaw stays behind with the neck: the chin slides sideways under the nose.

Printed: the model's chin level and the chin's tip found on the profile; the lower face's area and its weight on the
head; the head's turn against the neck and the chest; in the worst frame, how far the lower face is from where the head
alone would carry it (mm), and the neck's skin stretched over 1.3 / squeezed under 0.8 (% of area).
With `try`: the same with the weights made again from a jaw line that starts at the chin's tip (nothing shipped is
changed; the weights are kept in <out>), and a sheet <out>/chin_<name>.jpg: as shipped | chin level at the tip, the arms
left out, seen from the head's front and from 55 degrees to either side."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
import model
from deform_qc import qmat
from figure import Cam, raster, surface, texcol

def tip_of(M):
    """The chin's tip: the lowest height where the middle of the face stands 1.5 cm out of the neck's front; and that front."""
    V, J, L = M['V'], M['J'], M['L']; k = V[:, 2].max() / 1.8; zs = np.arange(L['neck'], L['head'] + 0.02 * k, 0.0025)
    prof = np.array([V[(np.abs(V[:, 2] - z) < 0.003) & (np.abs(V[:, 0] - J['head'][0]) < 0.03 * k), 1].min() for z in zs])
    front = float(np.median(prof[zs < L['neckmin'] - 0.02 * k])); return float(zs[np.argmax(prof < front - 0.015)]), front

def strain(V3, P, F, fa):
    """Each triangle's principal stretches (rest to posed): % of area stretched over 1.3, squeezed under 0.8."""
    A0, A1 = V3[F], P[F]; e0 = np.stack([A0[:, 1] - A0[:, 0], A0[:, 2] - A0[:, 0]], 1); e1 = np.stack([A1[:, 1] - A1[:, 0], A1[:, 2] - A1[:, 0]], 1)
    C = np.linalg.solve(np.einsum('nij,nkj->nik', e0, e0), np.einsum('nij,nkj->nik', e1, e1)); ev = np.sort(np.sqrt(np.clip(np.linalg.eigvals(C).real, 1e-12, None)), 1)
    return 100 * fa[ev[:, 1] > 1.3].sum() / fa.sum(), 100 * fa[ev[:, 0] < 0.8].sum() / fa.sum()

if __name__ == '__main__':
    name, clip, out = sys.argv[1:4]; trying = 'try' in sys.argv[4:]; os.makedirs(out, exist_ok=True)
    M = model.build(name, out); V, F, J, L = M['V'], M['F'], M['J'], M['L']; k = V[:, 2].max() / 1.8; V3 = model.three(V); skel = M['skel']
    hi = model.ALL.index('head'); idx, w = M['idx'], M['w']; hw = (w * (idx == hi)).sum(1); tip, front = tip_of(M)
    T = V[F]; fa = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2; area = np.zeros(len(V)); np.add.at(area, F.ravel(), np.repeat(fa / 3, 3))
    face = (V[:, 1] < front - 0.01) & (np.abs(V[:, 0] - J['head'][0]) < 0.10 * k) & (V[:, 2] >= tip - 0.005) & (V[:, 2] < L['head'] + 0.03 * k)
    low = face & (V[:, 2] < model.jawline(V, J) + 0.01)                 # (to where the head holds all of the weight)
    dom = np.array(model.ALL)[idx[np.arange(len(V)), np.argmax(w, 1)]]; kf = np.isin(dom, ['head', 'neck', 'chest', 'spine2', 'abd', 'hips', 'clavL', 'clavR'])[F].all(1)
    nk = kf & (T[:, :, 2].min(1) > L['neck'] - 0.03) & (T[:, :, 2].max(1) < L['head'] + 0.10 * k)
    sets = {'shipped': (idx, w)}
    if trying:
        at = os.path.join(out, f'chin_weights_{name}.npz'); J2 = dict(J); m = (np.abs(V[:, 2] - (tip + 0.008)) < 0.006) & (np.abs(V[:, 0]) < 0.03 * k)
        J2['chin'] = np.array([J['chin'][0], V[m, 1].min(), tip + 0.003])
        if os.path.exists(at) and float(np.load(at)['tip']) == tip: Z = np.load(at); sets['tried'] = (Z['idx'], Z['w'])
        else: i2, w2, _ = model.weights(V, F, J2); np.savez(at, idx=i2, w=w2, tip=tip); sets['tried'] = (i2, w2)
    C = json.load(open(clip)); yaw = lambda R: np.degrees(np.arctan2(R[0, 2], R[2, 2])); wrap = lambda a: (a + 180) % 360 - 180
    turn = lambda a, b: np.degrees(np.arccos(np.clip((np.trace(a.T @ b) - 1) / 2, -1, 1))); rows = []; kept = {}
    for i, f in enumerate(C['frames']):
        rots = {b: qmat(q) for b, q in zip(C['bones'], f['q'])}; A, t = model.skin_mats(skel, rots, f['move'], 1.0, True); Rw, Pw = model.world(skel[0], rots, skel[1], f['move'], 0.0, 1.0)
        Ph = V3 @ A[hi].T + t[hi]; r = [wrap(yaw(Rw['head']) - yaw(Rw['chest'])), turn(Rw['head'], Rw['neck'])]; kept[i] = (rots, f['move'], Rw['head'], Pw['head'])
        for key, (ix, ww) in sets.items():
            d = np.linalg.norm(model.pose(V3, ix, ww, skel, rots, f['move'], 1.0) - Ph, axis=1)[low] * 1000; r += [np.average(d, weights=area[low]), d.max()]
        rows.append(r)
    R = np.array(rows); worst = int(np.argmax(R[:, 3]))
    print(f'{name}: chin level {L["chin"]:.3f} m, the chin\'s tip {tip:.3f} m ({100 * (L["chin"] - tip):.1f} cm under it); lower face {area[low].sum() * 1e4:.0f} cm2, its weight on the head {np.average(hw[low], weights=area[low]):.2f}')
    print(f'  head against chest (yaw) at most {np.abs(R[:, 0]).max():.0f} deg; head against neck at most {R[:, 1].max():.0f} deg')
    for n, key in enumerate(sets):
        rots, move, Rh, ph = kept[worst]; P = model.pose(V3, *sets[key], skel, rots, move, 1.0); s = strain(V3, P, F[nk], fa[nk])
        print(f'  {key}: lower face off the head, worst frame {worst}: mean {R[worst, 2 + 2 * n]:.1f} mm, most {R[worst, 3 + 2 * n]:.1f} mm; over the clip mean {R[:, 2 + 2 * n].mean():.1f} mm; neck skin stretched {s[0]:.1f} %, squeezed {s[1]:.1f} %')
    if trying:
        rots, move, Rh, ph = kept[worst]; fw = Rh @ np.array([0, 0, 1.0]); Fk = F[kf]; UVk = M['UV'][kf] if M['UV'].ndim == 3 else M['UV']; tiles = []
        for key in sets:
            P = model.pose(V3, *sets[key], skel, rots, move, 1.0); Vp = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
            for dy in (0, 55, -55):
                cam = Cam(np.arctan2(fw[0], fw[2]) + np.deg2rad(dy), 0.0, [ph[0], -ph[2], ph[1] - 0.05 * k], 300 / (0.36 * k), 300, 300); zb, tid, bc = raster(Vp, Fk, cam); m = tid >= 0
                img = np.full((300, 300, 3), 70, np.uint8); img[m] = texcol(surface(V, Fk, tid, bc, UVk), M['tex'])[m]; cv2.putText(img, f'{name} f{worst}: {key}', (4, 14), 0, 0.42, (255, 255, 255), 1); tiles.append(img)
        cv2.imwrite(os.path.join(out, f'chin_{name}.jpg'), np.hstack(tiles), [cv2.IMWRITE_JPEG_QUALITY, 88])
