"""The light prototype's files for a fighter (stage 3: the paint's own colours, shade from the light).

Made for the shipped splats (public/splats), which are drawn with them as they are:
  light_<name>_paint.webp   the paint without its painter's shade (flat.py's `dark`), in the shipped atlas's places
  light_<name>.bin.gz       per splat, in the splats' order, 7 bytes: the surface's bend under the disc, int8 x6, and
                            the splat's part, uint8 (flat.TAGS' places)

The bend: a disc is flat and one normal would shade it as one facet, so the shadow's edge would run in steps from disc to
disc. Under the disc the surface's own normal (the mesh's smooth one, turned by the model's normal texture) leans from
the disc's by p along the disc's first axis and q along its second: n ~ N + p U + q W. Over the disc (x, y in -1..1)
p = p0 + px x + py y and q = q0 + qx x + qy y fit it (least squares over 13 points of the disc, read from the normals
drawn into the atlas's places); the six are stored as int8 over BEND / 127. The shader leans the moved disc's normal the
same way (src/splat.ts, LIGHT), so the shade's edge is smooth within a disc and all but meets from disc to disc.
A normal atlas instead would be 3.9 MB lossless (boss), or about 1 MB with its normals turned 30 degrees at the patches'
edges (WebP 92: the atlas is two thousand small patches with nothing between them).

    python3 -I tools/mesh/light.py <name> <out> [cache]

The splats are built again as tools/mesh/splats.py builds them and must come out as the shipped ones, byte for byte (the
atlas places are theirs): if they do not, nothing is written.
"""
import os, sys, gzip
import numpy as np, cv2

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import splats, flat, model
from figure import sample_at

SHIPPED = os.path.join(HERE, '../../public/splats')
SOURCE = 'normals'   # the bend is fitted to these: 'normals' (with the model's normal texture) or 'smooth' (the mesh's alone)
BEND = 2.0      # the bend's six numbers are stored over this (the lean of a normal 63 degrees off the disc's)
RING = np.array([(0.0, 0.0)] + [(r * np.cos(a), r * np.sin(a)) for r, n, o in ((0.45, 6, 0.0), (0.85, 6, 0.5)) for a in (np.arange(n) + o) * 2 * np.pi / n])

def bend(S, normals):
    """The six numbers of each splat's bend, from the normals drawn into the atlas (BGR holding z, y, x of three.js axes)."""
    U, W = splats.three(S['U']), splats.three(S['W']); N = np.cross(U, W); P, Q = [], []
    N = N * np.sign(((sample_at(normals, S['uv'][:, 0], S['uv'][:, 1])[:, ::-1] / 127.5 - 1) * N).sum(1, keepdims=True))   # (outward: the shader takes the side that faces the eye)
    for x, y in RING:
        uv = S['uv'] + S['J'] @ np.array([x, y]); n = sample_at(normals, uv[:, 0], uv[:, 1])[:, ::-1] / 127.5 - 1
        along = np.maximum((n * N).sum(1), 0.3); P.append((n * U).sum(1) / along); Q.append((n * W).sum(1) / along)
    A = np.column_stack([np.ones(len(RING)), RING]); F = np.linalg.pinv(A)                 # (3 x 13)
    return np.concatenate([np.array(P).T @ F.T, np.array(Q).T @ F.T], 1)                    # p0 px py q0 qx qy

if __name__ == '__main__':
    name, out = sys.argv[1], sys.argv[2]; cache = sys.argv[3] if len(sys.argv) > 3 else out; os.makedirs(out, exist_ok=True)
    keep = {}
    def layers(B):
        L, P = flat.paints(B); keep['L'], keep['P'] = L, P; return dict(paint=L['dark'], normals=flat.normals(B), smooth=flat.normals(B, False))
    B, S, atlas = splats.build(name, cache, layers)
    mt, _ = model.meta(B['M']); sk = {k: mt[k] for k in ('bones', 'parent', 'ref', 'bind', 'lift', 'deform')}
    meta, data, webp = splats.pack_splats(S, B, atlas, mt['mass'], mt['shape'], sk)
    base = os.path.join(SHIPPED, f'splats_{name}')
    same = gzip.compress(data, 9, mtime=0) == open(base + '.bin.gz', 'rb').read() and webp == open(base + '_atlas.webp', 'rb').read()
    if not same: print(f'{name}: the splats built here are not the shipped ones: nothing written'); sys.exit(1)
    A = B['atlases']; at = os.path.join(out, f'light_{name}')
    ok, pw = cv2.imencode('.webp', A['paint'], [cv2.IMWRITE_WEBP_QUALITY, splats.WEBP]); open(at + '_paint.webp', 'wb').write(pw.tobytes())
    Su, _ = splats.unpack_splats(meta, data, webp)                                          # (the discs as the runtime has them)
    bd = bend(Su, A[SOURCE]); q = np.clip(np.round(bd / BEND * 127), -127, 127).astype(np.int8)
    ids = np.concatenate([keep['L']['ids'](S['t'][s:s + 200000], S['b'][s:s + 200000]) for s in range(0, len(S['t']), 200000)]).astype(np.uint8)
    raw = np.concatenate([q.view(np.uint8), ids[:, None]], 1).tobytes(); gz = gzip.compress(raw, 9, mtime=0); open(at + '.bin.gz', 'wb').write(gz)
    print(f'{name}: as shipped ({meta["n"]} splats); paint {len(pw) / 1024:.0f} KB (the shipped one {len(webp) / 1024:.0f}), bend and parts {len(gz) / 1024:.0f} KB (gzip of {len(raw) / 1024:.0f}); '
          + 'splats: ' + ', '.join(f'{t} {int((ids == k).sum())}' for k, t in enumerate(flat.TAGS)))
    # how well the six numbers give the surface's normal back: at the discs' 13 points, against the normals drawn
    U, W = splats.three(Su['U']), splats.three(Su['W']); N = np.cross(U, W); b = q / 127.0 * BEND
    N = N * np.sign(((sample_at(A[SOURCE], Su['uv'][:, 0], Su['uv'][:, 1])[:, ::-1] / 127.5 - 1) * N).sum(1, keepdims=True))
    print(f'  discs whose own normal points into the body: {np.mean((np.cross(U, W) * N).sum(1) < 0):.1%}')
    for k in ('normals', 'smooth'):
        err, flatd = [], []
        for x, y in RING:
            uv = Su['uv'] + Su['J'] @ np.array([x, y]); n = splats.unit(sample_at(A[k], uv[:, 0], uv[:, 1])[:, ::-1] / 127.5 - 1)
            m = splats.unit(N + (b[:, 0] + b[:, 1] * x + b[:, 2] * y)[:, None] * U + (b[:, 3] + b[:, 4] * x + b[:, 5] * y)[:, None] * W)
            err.append(np.degrees(np.arccos(np.clip((n * m).sum(1), -1, 1)))); flatd.append(np.degrees(np.arccos(np.clip((n * N).sum(1), -1, 1))))
        err, flatd = np.array(err), np.array(flatd)
        print(f'  off the surface\'s normal ({k}; deg), mean / 95th / 99th hundredth: the disc\'s own {flatd.mean():.1f} / {np.percentile(flatd, 95):.1f} / {np.percentile(flatd, 99):.1f}; with the bend {err.mean():.1f} / {np.percentile(err, 95):.1f} / {np.percentile(err, 99):.1f}')
    print(f'  bends past what is stored: {np.mean(np.abs(bd) > BEND):.2%}')
