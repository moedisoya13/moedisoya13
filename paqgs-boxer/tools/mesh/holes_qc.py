"""Holes in the skin: pixels the mesh covers and no splat does, the shoulders close up (1 mm a pixel), in the guard, the
clip's blows as they land and the hook's wind-up (12 and 9 frames before it lands), five ways each (30 pictures). The
splats are moved as the runtime moves them (format 2: the axes' ends by their own weights), and again as rigid discs
(format 1: the axes moved by the centre's weights) to show what the stretching buys.
  python3 -I tools/mesh/holes_qc.py <name> <clip.json> <out> [splats dir=public/splats]
      -> <out>/holes_<name>.jpg (rows: format 2, format 1; holes in magenta), <out>/holes_<name>.json;
         the fighter's skin weights are cached in <out> (model_<name>.npz)
The threshold (2026-12-17): the holes are at most LIMIT of the mesh's pixels, over the 30 pictures, in format 2; the
exit code is 1 if not. (The skin's stretch and squeeze, tools/mesh/deform_qc.py, are recorded, not held to a number.)"""
import os, sys, json, gzip
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, cv2
import rig, splats
from figure import Cam
from deform_qc import frames_of

LIMIT = 0.01      # per cent of the mesh's pixels
VIEWS = ((0, 0), (60, 0), (-60, 0), (180, 0), (0, -35))   # yaw, pitch (degrees)

def picks(clip):
    """The poses: the guard, each blow as it lands, the hook 12 and 9 frames before it lands (rotations, hips' move)."""
    C = json.load(open(clip)); fr = {k: (r, mv) for k, r, mv in frames_of([clip])}
    out = [('guard', {b: rig.from_euler(v) for b, v in rig.POSES['guard'].items()}, None)]
    out += [(e['name'], *fr[f'{C["name"]}:{e["tick"]}']) for e in C['events']]
    H = [e['tick'] for e in C['events'] if e['name'] == 'hook']
    if H: out += [(f'hook-{k}', *fr[f'{C["name"]}:{H[0] - k}']) for k in (12, 9)]
    return out

def main():
    name, clip, out = sys.argv[1:4]; src = sys.argv[4] if len(sys.argv) > 4 else os.path.join(os.path.dirname(os.path.dirname(HERE)), 'public', 'splats')
    os.makedirs(out, exist_ok=True); base = os.path.join(src, f'splats_{name}'); meta = json.load(open(base + '.json'))
    S, atlas = splats.unpack_splats(meta, gzip.decompress(open(base + '.bin.gz', 'rb').read()), open(base + '_atlas.webp', 'rb').read())
    B = splats.from_model(name, out); S1 = {k: v for k, v in S.items() if k not in ('gU', 'gV')}
    rows, tot, area, per = [], {'v2': 0, 'v1': 0}, 0, {}
    for lab, rots, mv in picks(clip):
        tiles = {'v2': [], 'v1': []}; per[lab] = {'v2': 0, 'v1': 0}
        for key, SS in (('v2', S), ('v1', S1)):
            V, X, U, W = splats.posed(B, SS, rots, mv); top = V[:, 2].max()
            for yaw, pitch in VIEWS:
                cam = Cam(np.deg2rad(yaw), np.deg2rad(pitch), [np.median(V[:, 0]), np.median(V[:, 1]), top - 0.42], 1000, 640, 640)
                s, ms = splats.render(SS, atlas, cam, X, U, W); m, mm = splats.mesh_render(B, cam, V); hole = mm & ~ms
                n = int(hole.sum()); tot[key] += n; per[lab][key] += n; area += int(mm.sum()) if key == 'v2' else 0
                im = np.clip(s, 0, 255).astype(np.uint8); im[hole] = (255, 0, 255)
                cv2.putText(im, f'{key} {lab} {yaw}/{pitch} holes {n}', (6, 18), 0, 0.5, (255, 255, 255), 1); tiles[key].append(im)
        print(f'  {lab:8s} holes: format 2 {per[lab]["v2"]} px, format 1 {per[lab]["v1"]} px', flush=True)
        rows += [np.hstack(tiles['v2']), np.hstack(tiles['v1'])]
    share = {k: 100 * v / area for k, v in tot.items()}; ok = share['v2'] <= LIMIT
    print(f'{name}: holes over {len(per) * len(VIEWS)} pictures: format 2 {tot["v2"]} px ({share["v2"]:.4f} %), format 1 {tot["v1"]} px ({share["v1"]:.4f} %) '
          f'of {area} mesh pixels; at most {LIMIT} %: {"held" if ok else "NOT held"}')
    cv2.imwrite(os.path.join(out, f'holes_{name}.jpg'), np.vstack(rows)[::2, ::2], [cv2.IMWRITE_JPEG_QUALITY, 85])
    json.dump(dict(name=name, clip=os.path.basename(clip), limit=LIMIT, mesh_px=area, holes=tot, share=share, held=ok, per=per),
              open(os.path.join(out, f'holes_{name}.json'), 'w'), indent=1)
    sys.exit(0 if ok else 1)

if __name__ == '__main__':
    main()
