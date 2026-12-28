"""The runtime against the Python QC: the shipped splat files drawn in the browser (src/splat.ts, src/rig.ts through
bench/mesh.ts) and by splats.py's render, at the same cameras and poses, pixel for pixel; and the runtime's centre of
mass (Rig.centreOfMass) against the same sum taken here from the meta.
  npm run bench                                        (in another shell: the page server)
  python3 -I tools/mesh/runtime_qc.py <dir> <out>      <dir>: splats_<name>.json · .bin.gz · _atlas.webp (public/splats)
                                                       ->  <out>/runtime_<name>.jpg (browser | Python | difference x4),
                                                           <out>/runtime_qc.json; the browser's pictures in <out>/browser
The views are written to <out>/views.json and bench/mesh.mjs draws them."""
import os, sys, json, gzip, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
from figure import Cam
import rig, model
from splats import unpack_splats, render

ROOT = os.path.dirname(os.path.dirname(HERE))
th = lambda P: np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1); fig = lambda Q: np.stack([Q[..., 0], -Q[..., 2], Q[..., 1]], -1)
# (pose, yaws, pixels a metre, size; `head`: the image's middle on the head)
VIEWS = [('statue', (0, 45, 90, 180), 500, (560, 1040)), ('statue', (0, 90), 2000, (520, 600), 'head'), ('rest', (0, 90), 500, (560, 1040)),
         ('guard', (0, 45, 315), 500, (640, 1040)), ('straight', (0, 45, 90), 500, (760, 1040)), ('twist', (45,), 500, (560, 1040)),
         ('tiptoe', (90,), 500, (560, 1040))]

def frames(meta, pose):
    """The bones' world rotations and places (three.js coordinates) in a pose: the statue's, or one of rig.py's."""
    ref = {k: np.array(v) for k, v in meta['ref'].items()}
    if pose == 'statue': return rig.world(ref, {k: np.array(v) for k, v in meta['bind'].items()}, -meta['lift'])
    return rig.world(ref, rig.POSES[pose])

def deformed(meta, statue, rots):
    """A model's fighter (meta['deform']): every bone's world rotation and place, the deform bones set from the meta by
    their rules as src/rig.ts refresh sets them (twist: the limb's turn past its bind split into swing and a twist about
    its length, t of the twist; curl: the finger's fist turn, none in the statue; girdle: its clavicle's), in the order
    the splats count them."""
    ref = {k: np.array(v) for k, v in meta['ref'].items()}; bind = {k: np.array(v) for k, v in meta['bind'].items()}
    ref.update({d['name']: np.array(d['ref']) for d in meta['deform']})
    R, P = rig.world(ref, bind, -meta['lift']) if statue else rig.world(ref, rots)
    for d in meta['deform']:
        nm, p, o = d['name'], d['parent'], d['of']
        if d['rule'] == 'twist':
            Qb = rig.from_euler(bind[o]); S_, a = model.swing_twist(Qb.T @ R[p].T @ R[o])
            R[nm] = R[p] @ Qb @ S_ @ model.rotm([0, 1, 0], d['t'] * a); P[nm] = P[o]
        else:
            x, y, z, w = d['curl'] if d['rule'] == 'curl' else (0, 0, 0, 1); C = np.eye(3) if statue else model.qmat([w, x, y, z])   # (girdle: none of its own)
            R[nm] = R[p] @ C; P[nm] = P[p] + R[p] @ (ref[nm] - ref[p])
    return R, P, meta['bones'] + [d['name'] for d in meta['deform']]

def posed(meta, S, pose):
    """The splats' centres and axes (figure coordinates) moved as the runtime moves them. A model's fighter: by all its
    bones (deform bones included), each end of a splat's axes by its weights there (formats 2, 3: plus their change along
    the axis), over their sum."""
    if pose == 'statue': return S['X'], S['U'], S['W']
    if 'deform' in meta:
        (Rb, Pb, names), (Rp, Pp, _) = deformed(meta, True, None), deformed(meta, False, rig.POSES[pose])
        A = np.stack([Rp[b] @ Rb[b].T for b in names]); t = np.stack([Pp[b] - A[i] @ Pb[b] for i, b in enumerate(names)])
        def mv(P, w):
            M = (w[..., None, None] * A[S['bone']]).sum(1); T = (w[..., None] * t[S['bone']]).sum(1)
            return fig((np.einsum('nij,nj->ni', M, th(P)) + T) / w.sum(1, keepdims=True))
        w = S['w'].astype(float); wu, wv = (w + S['gU'], w + S['gV']) if 'gU' in S else (w, w); R = S['R'][:, None]
        X = mv(S['X'], w); return X, (mv(S['X'] + S['U'] * R, wu) - X) / R, (mv(S['X'] + S['W'] * R, wv) - X) / R
    ref = {k: np.array(v) for k, v in meta['ref'].items()}; bind = {k: np.array(v) for k, v in meta['bind'].items()}
    mv = lambda P: fig(rig.pose(th(P), S['bone'], S['w'], ref, bind, meta['lift'], rig.POSES[pose])); R = S['R'][:, None]
    X = mv(S['X']); return X, (mv(S['X'] + S['U'] * R) - X) / R, (mv(S['X'] + S['W'] * R) - X) / R

def com(meta, pose):
    R, P = frames(meta, pose); m = meta['mass']['bones']
    return sum(b['kg'] * (R[k] @ np.array(b['com']) + P[k]) for k, b in m.items()) / sum(b['kg'] for b in m.values())

if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]; os.makedirs(os.path.join(out, 'browser'), exist_ok=True)
    names = sorted(f[len('splats_'):-len('.json')] for f in os.listdir(src) if f.startswith('splats_') and f.endswith('.json'))   # (every fighter in <dir>)
    models = {}
    views = []
    for name in names:
        meta = json.load(open(os.path.join(src, f'splats_{name}.json')))
        data = gzip.decompress(open(os.path.join(src, f'splats_{name}.bin.gz'), 'rb').read()); webp = open(os.path.join(src, f'splats_{name}_atlas.webp'), 'rb').read()
        S, atlas = unpack_splats(meta, data, webp); models[name] = (meta, S, atlas)
        for v in VIEWS:
            pose, yaws, ppm, (w, h) = v[:4]; X, _, _ = posed(meta, S, pose)
            if len(v) > 4: R, P = frames(meta, pose); c = fig(P['head']) + [0, 0, 0.06]                     # (the head: from its joint)
            else: c = np.array([np.median(X[:, 0]), np.median(X[:, 1]), (X[:, 2].min() + X[:, 2].max()) / 2])
            for yaw in yaws:
                views.append(dict(name=name, pose=pose, rots=None if pose == 'statue' else {k: list(map(float, r)) for k, r in rig.POSES[pose].items()},
                                  yaw=yaw, ppm=ppm, w=w, h=h, centre=c.tolist(), centre3=th(c).tolist(), file=f'{name}_{pose}{"_head" if len(v) > 4 else ""}_{yaw}.png'))
    poses = {'statue': None, **{k: {b: list(map(float, r)) for b, r in v.items()} for k, v in rig.POSES.items()}}
    json.dump(dict(views=views, poses=poses), open(os.path.join(out, 'views.json'), 'w'), indent=1)
    subprocess.run(['node', os.path.join(ROOT, 'bench', 'mesh.mjs'), out], check=True, cwd=ROOT)
    got = json.load(open(os.path.join(out, 'browser', 'com.json')))
    report = dict(views=[], com={})
    for name in names:
        meta, S, atlas = models[name]; rows = []
        for v in [v for v in views if v['name'] == name]:
            X, U, W = posed(meta, S, v['pose']); cam = Cam(np.deg2rad(v['yaw']), 0.0, v['centre'], v['ppm'], v['w'], v['h'])
            py, mp = render(S, atlas, cam, X, U, W); py = np.clip(np.round(py), 0, 255)
            b = cv2.imread(os.path.join(out, 'browser', v['file']), cv2.IMREAD_UNCHANGED); mb = b[..., 3] > 0; br = b[..., :3].astype(np.float32)
            both = mp & mb; d = np.abs(br[both] - py[both]).max(1); mse = ((br[both] - py[both]) ** 2).mean()
            q = dict(file=v['file'], iou=round(float(both.sum() / max((mp | mb).sum(), 1)), 5), only_browser=int((mb & ~mp).sum()), only_python=int((mp & ~mb).sum()),
                     same=round(float((d == 0).mean()), 4), within2=round(float((d <= 2).mean()), 4), over8=int((d > 8).sum()), psnr=round(float(10 * np.log10(255 ** 2 / max(mse, 1e-9))), 1))
            report['views'].append(q); print(f'  {v["file"]:28s} IoU {q["iou"]:.4f} (only browser {q["only_browser"]}, only Python {q["only_python"]} px); colour the same {q["same"]:.1%}, within 2 levels {q["within2"]:.1%}, over 8: {q["over8"]} px; PSNR {q["psnr"]} dB')
            diff = np.clip(4 * np.abs(br - py), 0, 255); diff[~both] = 70; diff[mb & ~mp] = (255, 0, 255); diff[mp & ~mb] = (0, 255, 255)
            bg = lambda im, m: np.where(m[..., None], im, 70).astype(np.uint8)
            tiles = [bg(br, mb), bg(py, mp), diff.astype(np.uint8)]
            for k, t in enumerate(tiles): cv2.putText(t, f'{("browser", "python", "diff x4")[k]} {v["pose"]} {v["yaw"]}', (6, 18), 0, 0.5, (255, 255, 255), 1)
            rows.append(np.hstack(tiles))
        Wd = max(r.shape[1] for r in rows); rows = [cv2.copyMakeBorder(r, 0, 0, 0, Wd - r.shape[1], cv2.BORDER_CONSTANT, value=(70, 70, 70)) for r in rows]
        sheet = np.vstack(rows); sc = min(1.0, 2400 / sheet.shape[1]); sheet = cv2.resize(sheet, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA) if sc < 1 else sheet
        cv2.imwrite(os.path.join(out, f'runtime_{name}.jpg'), sheet, [cv2.IMWRITE_JPEG_QUALITY, 88])
        for pose in ['statue'] + list(rig.POSES):
            mine = com(meta, pose); theirs = np.array(got[name][pose]); report['com'][f'{name} {pose}'] = dict(python=np.round(mine, 5).tolist(), browser=np.round(theirs, 5).tolist(), apart_mm=round(float(np.linalg.norm(mine - theirs) * 1000), 4))
            print(f'  {name} {pose:8s} centre of mass (three.js) Python {np.round(mine, 4)}  browser {np.round(theirs, 4)}  apart {np.linalg.norm(mine - theirs) * 1000:.4f} mm')
    json.dump(report, open(os.path.join(out, 'runtime_qc.json'), 'w'), indent=1)
