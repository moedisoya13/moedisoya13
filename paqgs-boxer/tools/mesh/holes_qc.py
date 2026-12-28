"""Holes in the skin, the shoulders close up (1 mm a pixel), in the guard, the clip's blows as they land and the hook's
wind-up (12 and 9 frames before it lands), five ways each (30 pictures). The splats are moved as the runtime moves them
(the axes' ends by their own weights: formats 2 and 3), and again as rigid discs (the axes moved by the centre's weights,
as in format 1) to show what the stretching buys. A hole is, of the pixels the mesh covers,
  bare  one no splat covers, or
  torn  one where the splat shown lies more than BEHIND behind the mesh's own nearest skin (the front skin is open and the
        far side of the body, or an arm behind, shows), in an opening that takes a square of WIDE by WIDE pixels.
Narrower see-through spots are `specks`: written down, not judged. They are as many in the T pose, where nothing has moved
(500 to 900 pixels in five pictures), as in the guard: they come of the discs' spacing and dithered edge, not of the skin.
And `out`: pixels a splat covers more than OUT pixels outside the mesh's outline (a disc that stands off the skin, at a
fold), written down, not judged: no threshold has been set.
  python3 -I tools/mesh/holes_qc.py <name> <clip.json> <out> [splats dir=public/splats] [jobs=4]
      -> <out>/holes_<name>.jpg (rows: as shipped, rigid; holes in magenta, what stands out in cyan), <out>/holes_<name>.json;
         the fighter's skin weights are cached in <out> (model_<name>.npz)
The threshold (2026-12-17): the holes are at most LIMIT of the mesh's pixels, over the 30 pictures, as shipped; the
exit code is 1 if not. (Until 2026-12-27 only the bare ones were counted, so a tear with the body behind it passed; format 3's eight
bones a splat, 2026-12-28, brought all five fighters back under it.)
(The skin's stretch and squeeze, tools/mesh/deform_qc.py, are recorded, not held to a number.)"""
import os, sys, json, gzip
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
from multiprocessing import Pool
import rig, splats
from figure import Cam, raster
from deform_qc import frames_of

LIMIT = 0.01      # per cent of the mesh's pixels
BEHIND = 0.03     # metres
WIDE = 3          # pixels (mm)
OUT = 3           # pixels (mm)
VIEWS = ((0, 0), (60, 0), (-60, 0), (180, 0), (0, -35))   # yaw, pitch (degrees)

def picks(clip):
    """The poses: the guard, each blow as it lands, the hook 12 and 9 frames before it lands (rotations, hips' move)."""
    C = json.load(open(clip)); fr = {k: (r, mv) for k, r, mv in frames_of([clip])}
    out = [('guard', {b: rig.from_euler(v) for b, v in rig.POSES['guard'].items()}, None)]
    out += [(e['name'], *fr[f'{C["name"]}:{e["tick"]}']) for e in C['events']]
    H = [e['tick'] for e in C['events'] if e['name'] == 'hook']
    if H: out += [(f'hook-{k}', *fr[f'{C["name"]}:{H[0] - k}']) for k in (12, 9)]
    return out

def holes(zmesh, zsplat):
    """The two kinds of hole and the specks (masks), from how far the mesh's nearest skin lies (inf: no mesh) and the splat
    shown (inf: none)."""
    mesh = np.isfinite(zmesh); bare = mesh & ~np.isfinite(zsplat); thru = mesh & ~bare & (zsplat > np.where(mesh, zmesh, 0) + BEHIND)
    wide = cv2.morphologyEx((bare | thru).astype(np.uint8), cv2.MORPH_OPEN, np.ones((WIDE, WIDE), np.uint8)) > 0
    return bare, wide & thru, thru & ~wide

def pose(job):
    """One pose, as shipped and rigid: the counts and the pictures."""
    name, src, out, lab, rots, mv = job; cv2.setNumThreads(1); base = os.path.join(src, f'splats_{name}'); meta = json.load(open(base + '.json'))
    S, atlas = splats.unpack_splats(meta, gzip.decompress(open(base + '.bin.gz', 'rb').read()), open(base + '_atlas.webp', 'rb').read())
    B = splats.from_model(name, out); S1 = {k: v for k, v in S.items() if k not in ('gU', 'gV')}; n, area, rows, front = {}, 0, [], []
    for key, SS in (('shipped', S), ('rigid', S1)):
        V, X, U, W = splats.posed(B, SS, rots, mv); top = V[:, 2].max(); c = n[key] = dict(bare=0, torn=0, specks=0, out=0); tiles = []
        for i, (yaw, pitch) in enumerate(VIEWS):
            cam = Cam(np.deg2rad(yaw), np.deg2rad(pitch), [np.median(V[:, 0]), np.median(V[:, 1]), top - 0.42], 1000, 640, 640)
            if key == 'shipped': zb, tid, _ = raster(V, B['F'], cam); front.append(np.where(tid >= 0, zb, np.inf)); area += int((tid >= 0).sum())
            s, on, z = splats.render(SS, atlas, cam, X, U, W, depth=True); bare, torn, specks = holes(front[i], z)
            out_ = on & (cv2.dilate(np.isfinite(front[i]).astype(np.uint8), np.ones((2 * OUT + 1, 2 * OUT + 1), np.uint8)) == 0)
            for k, m in (('bare', bare), ('torn', torn), ('specks', specks), ('out', out_)): c[k] += int(m.sum())
            im = np.clip(s, 0, 255).astype(np.uint8); im[bare | torn] = (255, 0, 255); im[out_] = (255, 255, 0)
            cv2.putText(im, f'{key} {lab} {yaw}/{pitch} bare {bare.sum()} torn {torn.sum()}', (6, 18), 0, 0.5, (255, 255, 255), 1); tiles.append(im)
        rows.append(np.hstack(tiles))
    return lab, n, area, rows

def main():
    name, clip, out = sys.argv[1:4]; src = sys.argv[4] if len(sys.argv) > 4 else os.path.join(os.path.dirname(os.path.dirname(HERE)), 'public', 'splats')
    jobs = int(sys.argv[5]) if len(sys.argv) > 5 else 4; os.makedirs(out, exist_ok=True); splats.from_model(name, out)      # (the weights cached before the poses share them)
    rows, tot, area, per = [], {k: dict(bare=0, torn=0, specks=0, out=0) for k in ('shipped', 'rigid')}, 0, {}
    with Pool(jobs) as P:
        for lab, n, a, r in P.imap(pose, [(name, src, out, *p) for p in picks(clip)]):
            per[lab] = n; area += a; rows += r
            for k in tot:
                for h in tot[k]: tot[k][h] += n[k][h]
            print(f'  {lab:8s} as shipped: bare {n["shipped"]["bare"]}, torn {n["shipped"]["torn"]} (specks {n["shipped"]["specks"]}); rigid: bare {n["rigid"]["bare"]}, torn {n["rigid"]["torn"]} px', flush=True)
    share = {k: {h: 100 * v / area for h, v in t.items()} for k, t in tot.items()}; judged = {k: share[k]['bare'] + share[k]['torn'] for k in tot}; ok = judged['shipped'] <= LIMIT
    print(f'{name}: holes over {len(per) * len(VIEWS)} pictures: as shipped {judged["shipped"]:.4f} % (bare {share["shipped"]["bare"]:.4f}, torn {share["shipped"]["torn"]:.4f}; specks {share["shipped"]["specks"]:.4f} not judged; outside the outline {tot["shipped"]["out"]} px), '
          f'rigid {judged["rigid"]:.4f} % (bare {share["rigid"]["bare"]:.4f}, torn {share["rigid"]["torn"]:.4f}) of {area} mesh pixels; at most {LIMIT} %: {"held" if ok else "NOT held"}')
    cv2.imwrite(os.path.join(out, f'holes_{name}.jpg'), np.vstack(rows)[::2, ::2], [cv2.IMWRITE_JPEG_QUALITY, 85])
    json.dump(dict(name=name, clip=os.path.basename(clip), limit=LIMIT, behind_m=BEHIND, wide_px=WIDE, mesh_px=area, holes=tot, share=share, judged=judged, held=bool(ok), per=per),
              open(os.path.join(out, f'holes_{name}.json'), 'w'), indent=1)
    sys.exit(0 if ok else 1)

if __name__ == '__main__':
    main()
