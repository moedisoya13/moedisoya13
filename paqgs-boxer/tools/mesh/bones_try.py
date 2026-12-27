"""A trial, not shipped: what the holes (holes_qc.py) would be if a splat carried more bones than the four it has now.
The weights are read off the skin where the disc's centre and the ends of its axes lie, for the K bones that weigh most
there, and rounded as the file rounds them; no motion is looked at. (Four bones are too few where many meet: there the
disc moves a little otherwise than the skin under it, and the skin opens.) A splat would take 20 + 4 K bytes: 36 -> 52.
  python3 -I tools/mesh/bones_try.py <name> <clip.json> <out> <K>
      -> the share of holes over holes_qc's 30 pictures, in <out>/bones_<name>_<K>.json
  python3 -I tools/mesh/bones_try.py <name> <clip.json> <out> <K> film <first> <last> <metres across>
      -> <out>/films/tears.mp4, .jpg, .json: the largest tear of the shipped splats close up, frame by frame, as shipped
         and with K bones; and tears-marked.*, the same with the holes painted (films of catalog/open/open.json)"""
import os, sys, json, gzip, shutil, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
from multiprocessing import Pool
from scipy.spatial import cKDTree
import splats, holes_qc as H
from figure import Cam, raster
from deform_qc import frames_of

SIZE, SS, GROUND, MARK = (480, 540), 2, 138, (255, 0, 255)

def weights_at(B, Q, N, near=16):
    """The skin's weights (every bone's) at the surface point nearest to each of Q that faces as N does."""
    V, F, Wv = B['V'], B['F'], B['Wv']; tri = V[F]; n = splats.unit(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])); _, k = cKDTree(tri.mean(1)).query(Q, near)
    best = np.full(len(Q), np.inf); out = np.zeros((len(Q), Wv.shape[1]))
    for f in k.T:
        a, b, c = tri[f, 0], tri[f, 1], tri[f, 2]; v0, v1, v2 = b - a, c - a, Q - a; dot = lambda p, q: (p * q).sum(1)
        d00, d01, d11, d20, d21 = dot(v0, v0), dot(v0, v1), dot(v1, v1), dot(v2, v0), dot(v2, v1); den = np.maximum(d00 * d11 - d01 * d01, 1e-18)
        w1, w2 = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den; u = np.clip(np.stack([1 - w1 - w2, w1, w2], 1), 0, 1); u /= u.sum(1, keepdims=True)
        e = np.linalg.norm((tri[f] * u[..., None]).sum(1) - Q, axis=1) + np.where(dot(n[f], N) > 0.3, 0, 1); m = e < best       # (a metre off if it faces another way)
        best[m] = e[m]; out[m] = (Wv[F[f]] * u[..., None]).sum(1)[m]
    return out

def with_bones(B, S, K):
    """The splats with K bones each."""
    R = S['R'][:, None]; N = np.cross(S['U'], S['W']); at = lambda P: weights_at(B, P, N)
    C = at(S['X']); E = [at(S['X'] + s * S[a] * R) for a in 'UW' for s in (1, -1)]; top = np.argsort(-(2 * C + sum(E)), 1)[:, :K]
    own = lambda A: (lambda w: w / np.maximum(w.sum(1, keepdims=True), 1e-9))(np.take_along_axis(A, top, 1)); byte = lambda g: np.clip(np.round(g * 127), -127, 127) / 127
    e = [own(x) for x in E]
    return dict(S, bone=top, w=np.round(own(C) * 255) / 255, gU=byte((e[0] - e[1]) / 2), gV=byte((e[2] - e[3]) / 2))

def look(SS_, V, X, U, W, cam):
    """A picture of the moved splats and its holes: colour, covered, bare, torn, specks, the mesh's triangles, its pixels."""
    zb, tid, _ = raster(V, B['F'], cam); im, on, z = splats.render(SS_, atlas, cam, X, U, W, depth=True)
    return (im, on, *H.holes(np.where(tid >= 0, zb, np.inf), z), tid)

def qc_cam(V, yaw, pitch): return Cam(np.deg2rad(yaw), np.deg2rad(pitch), [np.median(V[:, 0]), np.median(V[:, 1]), V[:, 2].max() - 0.42], 1000, 640, 640)

def count(p):
    """One pose of holes_qc, with K bones: bare, torn, specks and the mesh's pixels."""
    lab, rots, mv = p; P = splats.posed(B, SK, rots, mv); n = np.zeros(4, int)
    for view in H.VIEWS:
        *_, bare, torn, specks, tid = look(SK, *P, qc_cam(P[0], *view)); n += [bare.sum(), torn.sum(), specks.sum(), (tid >= 0).sum()]
    return n

def largest(p):
    """The largest tear of the shipped splats in a pose: its size, view and the mesh's corners round it."""
    lab, rots, mv = p; P = splats.posed(B, S, rots, mv); best = (0,)
    for view in H.VIEWS:
        *_, torn, _, tid = look(S, *P, qc_cam(P[0], *view)); n, lb, st, _ = cv2.connectedComponentsWithStats(torn.astype(np.uint8))
        if n > 1 and st[1:, 4].max() > best[0]:
            k = 1 + int(np.argmax(st[1:, 4])); best = (int(st[k, 4]), lab, view, np.unique(B['F'][tid[lb == k]]))
    return best

def frame(job):
    """A film's frame: both kinds of splats, plain and marked."""
    i, rots, mv, (yaw, pitch), near, wide, tmp = job; w, h = SIZE[0] * SS, SIZE[1] * SS; H.WIDE = max(1, round(3 * w / wide / 1000))      # (still 3 mm)
    for k, SS_ in enumerate((S, SK)):
        P = splats.posed(B, SS_, rots, mv); cam = Cam(np.deg2rad(yaw), np.deg2rad(pitch), P[0][near].mean(0), w / wide, w, h); im, on, bare, torn, _, _ = look(SS_, *P, cam)
        im = np.clip(im, 0, 255).astype(np.uint8); im[~on] = GROUND
        for kind in ('tears', 'tears-marked'):
            q = im.copy()
            if kind == 'tears-marked': q[bare | torn] = MARK
            cv2.imwrite(os.path.join(tmp, f'{kind}_{k}_{i:03d}.png'), q)

if __name__ == '__main__':
    name, clip, out, K = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]); os.makedirs(out, exist_ok=True); cv2.setNumThreads(1)
    base = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'public', 'splats', f'splats_{name}'); meta = json.load(open(base + '.json'))
    S, atlas = splats.unpack_splats(meta, gzip.decompress(open(base + '.bin.gz', 'rb').read()), open(base + '_atlas.webp', 'rb').read())
    B = splats.from_model(name, out); SK = with_bones(B, S, K); poses = H.picks(clip)
    with Pool(4) as pool:                                          # (forked: the splats are shared)
        if len(sys.argv) <= 5:
            bare, torn, specks, px = (int(x) for x in sum(pool.imap(count, poses))); judged = 100 * (bare + torn) / px
            print(f'{name}, {K} bones a splat: holes {judged:.4f} % (bare {100 * bare / px:.4f}, torn {100 * torn / px:.4f}; specks {100 * specks / px:.4f} not judged) of {px} mesh pixels; at most {H.LIMIT} %: {"held" if judged <= H.LIMIT else "NOT held"}')
            json.dump(dict(name=name, bones=K, bare=bare, torn=torn, specks=specks, mesh_px=px, judged=judged), open(os.path.join(out, f'bones_{name}_{K}.json'), 'w'), indent=1); sys.exit(0)
        a, z, wide = int(sys.argv[6]), int(sys.argv[7]), float(sys.argv[8]); n, lab, view, near = max(pool.imap(largest, poses), key=lambda b: b[0]); print(f'{name}: the largest tear: {n} mm2, {lab}, seen from {view}')
        tmp = os.path.join(out, 'frames', 'tears'); shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp); os.makedirs(os.path.join(out, 'films'), exist_ok=True)
        fr = {k: (r, mv) for k, r, mv in frames_of([clip])}; C = json.load(open(clip))['name']
        pool.map(frame, [(i, *fr[f'{C}:{t}'], view, near, wide, tmp) for i, t in enumerate(range(a, z + 1))], chunksize=1)
    for kind in ('tears', 'tears-marked'):                         # (as tools/catalog/film.mjs puts a film together)
        w, h = SIZE; to = os.path.join(out, 'films', kind); src = [x for k in (0, 1) for x in ('-framerate', '30', '-i', os.path.join(tmp, f'{kind}_{k}_%03d.png'))]
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *src, '-filter_complex', f'[0:v]scale={w}:{h}:flags=area[a];[1:v]scale={w}:{h}:flags=area[b];[a][b]hstack=inputs=2,format=yuv420p[v]', '-map', '[v]',
                        '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-g', '15', '-movflags', '+faststart', '-an', to + '.mp4'], check=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', to + '.mp4', '-frames:v', '1', '-q:v', '4', to + '.jpg'], check=True)
        json.dump(dict(w=w, h=h, n=z - a + 1, first=a, still=False, panes=[dict(label='지금 (뼈 4개)', wide=wide), dict(label=f'시험 (뼈 {K}개)', wide=wide)]), open(to + '.json', 'w'), ensure_ascii=False)
    shutil.rmtree(tmp); print('  written:', os.path.join(out, 'films', 'tears.mp4'), 'and tears-marked.mp4')
